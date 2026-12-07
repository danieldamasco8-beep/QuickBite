/* =========================================================
   QuickBite — supabase.js
   Supabase JS v2 client (ES module CDN), Google-only OAuth,
   live menu/pricing catalog, always-saved profile address,
   normalized orders + order_items, favorites, and admin helpers.
   ========================================================= */

import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';
import { DEFAULT_RESTAURANTS, restaurantNameToId } from './catalog.js';

function isValidSupabaseConfig(url, anonKey) {
  if (!url || !anonKey) return false;
  if (url.includes('YOUR_PROJECT_REF') || anonKey.includes('YOUR_SUPABASE_ANON_KEY')) {
    return false;
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const isSupabaseConfigured = isValidSupabaseConfig(SUPABASE_URL, SUPABASE_ANON_KEY);

export const supabase = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

const ORDER_WITH_ITEMS_SELECT = `
  id, user_id, item_count, subtotal, delivery_fee, total, free_gift,
  delivery_address, order_notes, payment_method, status, created_at, updated_at,
  order_items (
    id, menu_item_id, restaurant_id, item_name, restaurant_name, category,
    unit_price, quantity, line_total, image_url
  )
`;

const LEGACY_ORDER_SELECT =
  'id, user_id, items, item_count, subtotal, delivery_fee, total, free_gift, delivery_address, order_notes, payment_method, status, created_at';

function isMissingSchemaObjectError(error) {
  const code = String(error?.code || '');
  const msg = String(error?.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === '42703' ||
    code === 'PGRST200' ||
    code === 'PGRST204' ||
    code === 'PGRST205' ||
    msg.includes('could not find a relationship') ||
    msg.includes('does not exist') ||
    msg.includes('schema cache')
  );
}

/**
 * Normalizes an order row (whether from normalized order_items or legacy jsonb items)
 * into a unified UI shape where order.items = [{ item_id, restaurant_id, restaurant_name, category, name, price, qty, image }].
 */
function normalizeOrderRow(row) {
  if (!row) return row;

  let items = [];
  if (Array.isArray(row.order_items)) {
    items = row.order_items.map(oi => ({
      id: oi.id,
      item_id: oi.menu_item_id || '',
      restaurant_id: oi.restaurant_id || '',
      restaurant_name: oi.restaurant_name || '',
      category: oi.category || 'other',
      name: oi.item_name || 'Item',
      price: Number(oi.unit_price ?? 0),
      qty: Number(oi.quantity ?? 1),
      line_total: Number(oi.line_total ?? Number(oi.unit_price ?? 0) * Number(oi.quantity ?? 1)),
      image: oi.image_url || '',
    }));
  } else if (Array.isArray(row.items)) {
    items = row.items.map(item => ({
      item_id: item.item_id || '',
      restaurant_id: item.restaurant_id || '',
      restaurant_name: item.restaurant_name || '',
      category: item.category || 'other',
      name: item.name || 'Item',
      price: Number(item.price ?? 0),
      qty: Number(item.qty ?? 1),
      line_total: Number(item.price ?? 0) * Number(item.qty ?? 1),
      image: item.image || '',
    }));
  }

  return {
    ...row,
    items,
  };
}

/**
 * Starts Google OAuth sign-in and redirects back to the current origin.
 */
export async function signInWithGoogle() {
  if (!supabase) {
    return {
      data: null,
      error: new Error(
        'Supabase is not configured yet. Add SUPABASE_URL and SUPABASE_ANON_KEY to js/config.js.'
      ),
    };
  }

  return supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin,
    },
  });
}

/**
 * Signs out the current user and clears the persisted session.
 */
export async function signOut() {
  if (!supabase) {
    return { error: null };
  }
  return supabase.auth.signOut();
}

/**
 * Returns the currently persisted session, if any.
 */
export async function getSession() {
  if (!supabase) {
    return { session: null, error: null };
  }
  const { data, error } = await supabase.auth.getSession();
  return { session: data?.session ?? null, error };
}

/**
 * Subscribes to Supabase auth state changes.
 */
export function onAuthStateChange(callback) {
  if (!supabase) {
    return { unsubscribe: () => {} };
  }
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    callback(event, session);
  });
  return data.subscription;
}

/* =========================================================
   LIVE CATALOG (public.restaurants + public.menu_items)
   ========================================================= */

/**
 * Fetches live restaurants and menu items (including admin-updated IRL prices).
 */
export async function fetchLiveCatalog() {
  if (!supabase) {
    return { restaurants: [], menuItems: [], fromDatabase: false, error: null };
  }

  const [restosRes, itemsRes] = await Promise.all([
    supabase
      .from('restaurants')
      .select('id, name, category, cuisine, rating, delivery_time, delivery_fee, cover_image, is_active, sort_order, updated_at')
      .order('sort_order', { ascending: true }),
    supabase
      .from('menu_items')
      .select('id, restaurant_id, name, description, price, default_price, image_url, is_available, sort_order, updated_at')
      .order('sort_order', { ascending: true }),
  ]);

  if (restosRes.error || itemsRes.error) {
    return {
      restaurants: [],
      menuItems: [],
      fromDatabase: false,
      error: restosRes.error || itemsRes.error,
    };
  }

  return {
    restaurants: restosRes.data ?? [],
    menuItems: itemsRes.data ?? [],
    fromDatabase: (restosRes.data?.length ?? 0) > 0 && (itemsRes.data?.length ?? 0) > 0,
    error: null,
  };
}

/**
 * Subscribes to real-time IRL price/availability/delivery-fee changes from Supabase.
 */
export function subscribeToCatalogChanges(onCatalogChange) {
  if (!supabase || typeof onCatalogChange !== 'function') {
    return { unsubscribe: () => {} };
  }

  const channel = supabase
    .channel('quickbite-live-catalog')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'menu_items' }, () => {
      onCatalogChange('menu_items');
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'restaurants' }, () => {
      onCatalogChange('restaurants');
    })
    .subscribe();

  return {
    unsubscribe: () => {
      supabase.removeChannel(channel);
    },
  };
}

/* =========================================================
   USER PROFILE & ALWAYS-SAVED DELIVERY ADDRESS
   ========================================================= */

/**
 * Reads the signed-in user's row (including role & default_address) from public.profiles.
 */
export async function fetchUserProfile(userId) {
  if (!supabase || !userId) {
    return { data: null, error: null };
  }

  const primary = await supabase
    .from('profiles')
    .select('id, email, full_name, avatar_url, role, default_address, created_at, updated_at')
    .eq('id', userId)
    .maybeSingle();

  if (primary.error && isMissingSchemaObjectError(primary.error)) {
    const fallback = await supabase
      .from('profiles')
      .select('id, email, full_name, avatar_url, role, updated_at')
      .eq('id', userId)
      .maybeSingle();
    return {
      data: fallback.data ? { ...fallback.data, default_address: '' } : null,
      error: fallback.error,
    };
  }

  return { data: primary.data, error: primary.error };
}

/**
 * Persists the user's delivery address to public.profiles.default_address
 * so it automatically pre-fills on every future food order across sessions/devices.
 */
export async function updateUserSavedAddress(userId, address) {
  if (!supabase || !userId) {
    return { data: null, error: new Error('You must be signed in to save an address.') };
  }

  const cleaned = String(address || '').trim();
  const { data, error } = await supabase
    .from('profiles')
    .update({ default_address: cleaned })
    .eq('id', userId)
    .select('id, default_address, updated_at')
    .maybeSingle();

  return { data, error };
}

/* =========================================================
   FAVORITES (Normalized restaurant_id with legacy fallback)
   ========================================================= */

/**
 * Fetches all favorited restaurant IDs for the signed-in user from public.favorites.
 */
export async function fetchUserFavorites(userId) {
  if (!supabase || !userId) {
    return { data: [], error: null };
  }

  const primary = await supabase
    .from('favorites')
    .select('restaurant_id, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (primary.error && isMissingSchemaObjectError(primary.error)) {
    const legacy = await supabase
      .from('favorites')
      .select('restaurant_name, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    const mapped = (legacy.data ?? [])
      .map(row => ({
        restaurant_id: restaurantNameToId(row.restaurant_name),
        created_at: row.created_at,
      }))
      .filter(row => row.restaurant_id);
    return { data: mapped, error: legacy.error };
  }

  return { data: primary.data ?? [], error: primary.error };
}

/**
 * Adds a restaurant (by slug restaurant_id) to public.favorites.
 */
export async function addUserFavorite(userId, restaurantId) {
  if (!supabase || !userId || !restaurantId) {
    return { error: new Error('Missing user or restaurant ID.') };
  }

  const primary = await supabase
    .from('favorites')
    .upsert(
      { user_id: userId, restaurant_id: restaurantId },
      { onConflict: 'user_id,restaurant_id' }
    );

  if (primary.error && isMissingSchemaObjectError(primary.error)) {
    const legacyName = DEFAULT_RESTAURANTS[restaurantId]?.name || restaurantId;
    const legacy = await supabase
      .from('favorites')
      .upsert(
        { user_id: userId, restaurant_name: legacyName },
        { onConflict: 'user_id,restaurant_name' }
      );
    return { error: legacy.error };
  }

  return { error: primary.error };
}

/**
 * Removes a restaurant (by slug restaurant_id) from public.favorites.
 */
export async function removeUserFavorite(userId, restaurantId) {
  if (!supabase || !userId || !restaurantId) {
    return { error: new Error('Missing user or restaurant ID.') };
  }

  const primary = await supabase
    .from('favorites')
    .delete()
    .eq('user_id', userId)
    .eq('restaurant_id', restaurantId);

  if (primary.error && isMissingSchemaObjectError(primary.error)) {
    const legacyName = DEFAULT_RESTAURANTS[restaurantId]?.name || restaurantId;
    const legacy = await supabase
      .from('favorites')
      .delete()
      .eq('user_id', userId)
      .eq('restaurant_name', legacyName);
    return { error: legacy.error };
  }

  return { error: primary.error };
}

/* =========================================================
   ORDERS & NORMALIZED ORDER ITEMS
   ========================================================= */

/**
 * Inserts a placed order into public.orders + normalized rows into public.order_items
 * (falls back gracefully to legacy orders.items jsonb if the schema migration hasn't run yet).
 */
export async function createUserOrder({
  userId,
  items,
  itemCount,
  subtotal,
  deliveryFee,
  total,
  freeGift,
  deliveryAddress,
  orderNotes,
  paymentMethod,
}) {
  if (!supabase || !userId) {
    return { data: null, error: new Error('You must be signed in to place an order.') };
  }

  const baseOrderPayload = {
    user_id: userId,
    item_count: itemCount,
    subtotal: Number(subtotal.toFixed(2)),
    delivery_fee: Number(deliveryFee.toFixed(2)),
    total: Number(total.toFixed(2)),
    free_gift: Boolean(freeGift),
    delivery_address: (deliveryAddress || '').trim(),
    order_notes: (orderNotes || '').trim(),
    payment_method: paymentMethod || 'Cash on Delivery',
    status: 'confirmed',
  };

  // Insert normalized order header first
  const { data: orderRow, error: orderError } = await supabase
    .from('orders')
    .insert(baseOrderPayload)
    .select(
      'id, user_id, item_count, subtotal, delivery_fee, total, free_gift, delivery_address, order_notes, payment_method, status, created_at'
    )
    .single();

  if (orderError) {
    return { data: null, error: orderError };
  }

  // Insert normalized line items into public.order_items
  const lineItems = (items || []).map(item => ({
    order_id: orderRow.id,
    menu_item_id: item.item_id || null,
    restaurant_id: item.restaurant_id || null,
    item_name: item.name || 'Item',
    restaurant_name: item.restaurant_name || '',
    category: item.category || 'other',
    unit_price: Number(Number(item.price || 0).toFixed(2)),
    quantity: Math.max(1, Number(item.qty || 1)),
    image_url: item.image || '',
  }));

  if (lineItems.length > 0) {
    const { error: itemsError } = await supabase.from('order_items').insert(lineItems);

    if (itemsError) {
      // If order_items table does not exist yet (pre-migration DB), backfill legacy jsonb column
      if (isMissingSchemaObjectError(itemsError)) {
        await supabase
          .from('orders')
          .update({ items })
          .eq('id', orderRow.id)
          .eq('user_id', userId);
      } else {
        return { data: null, error: itemsError };
      }
    }
  }

  return {
    data: normalizeOrderRow({ ...orderRow, items }),
    error: null,
  };
}

/**
 * Fetches the signed-in user's past orders with normalized order_items (newest first).
 */
export async function fetchUserOrders(userId) {
  if (!supabase || !userId) {
    return { data: [], error: null };
  }

  const primary = await supabase
    .from('orders')
    .select(ORDER_WITH_ITEMS_SELECT)
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (primary.error && isMissingSchemaObjectError(primary.error)) {
    const legacy = await supabase
      .from('orders')
      .select(LEGACY_ORDER_SELECT)
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    return {
      data: (legacy.data ?? []).map(normalizeOrderRow),
      error: legacy.error,
    };
  }

  return {
    data: (primary.data ?? []).map(normalizeOrderRow),
    error: primary.error,
  };
}

/**
 * Cancels the signed-in user's own order while its status is still 'confirmed'.
 */
export async function cancelUserOrder(orderId, userId) {
  if (!supabase || !orderId || !userId) {
    return { data: null, error: new Error('Missing order or user ID.') };
  }

  const { data, error } = await supabase
    .from('orders')
    .update({ status: 'cancelled' })
    .eq('id', orderId)
    .eq('user_id', userId)
    .eq('status', 'confirmed')
    .select('id, status')
    .single();

  return { data, error };
}

/**
 * Permanently deletes the signed-in user's own order ONLY if its status is 'cancelled'.
 */
export async function deleteUserCancelledOrder(orderId, userId) {
  if (!supabase || !orderId || !userId) {
    return { deleted: false, error: new Error('Missing order or user ID.') };
  }

  const { data, error } = await supabase
    .from('orders')
    .delete()
    .eq('id', orderId)
    .eq('user_id', userId)
    .eq('status', 'cancelled')
    .select('id');

  if (error) {
    return { deleted: false, error };
  }

  if (!data || data.length === 0) {
    return {
      deleted: false,
      error: new Error(
        'Order was not deleted in the database. Make sure the DELETE RLS policy on public.orders has been run in Supabase SQL Editor.'
      ),
    };
  }

  return { deleted: true, error: null };
}

/* =========================================================
   ADMIN HELPERS (Protected by public.is_admin() RLS)
   ========================================================= */

/**
 * Fetches all orders across all customers with line items (admin only).
 */
export async function fetchAllOrdersAdmin() {
  if (!supabase) {
    return { data: [], error: new Error('Supabase is not configured.') };
  }

  const primary = await supabase
    .from('orders')
    .select(ORDER_WITH_ITEMS_SELECT)
    .order('created_at', { ascending: false });

  if (primary.error && isMissingSchemaObjectError(primary.error)) {
    const legacy = await supabase
      .from('orders')
      .select(LEGACY_ORDER_SELECT)
      .order('created_at', { ascending: false });
    return {
      data: (legacy.data ?? []).map(normalizeOrderRow),
      error: legacy.error,
    };
  }

  return {
    data: (primary.data ?? []).map(normalizeOrderRow),
    error: primary.error,
  };
}

/**
 * Updates an order's status in public.orders (admin only).
 */
export async function updateOrderStatusAdmin(orderId, status) {
  if (!supabase || !orderId) {
    return { data: null, error: new Error('Missing order ID.') };
  }

  const { data, error } = await supabase
    .from('orders')
    .update({ status })
    .eq('id', orderId)
    .select('id, status')
    .single();

  return { data, error };
}

/**
 * Permanently deletes a cancelled order in public.orders (admin only).
 */
export async function deleteCancelledOrderAdmin(orderId) {
  if (!supabase || !orderId) {
    return { deleted: false, error: new Error('Missing order ID.') };
  }

  const { data, error } = await supabase
    .from('orders')
    .delete()
    .eq('id', orderId)
    .eq('status', 'cancelled')
    .select('id');

  if (error) {
    return { deleted: false, error };
  }

  if (!data || data.length === 0) {
    return {
      deleted: false,
      error: new Error(
        'Order was not deleted in the database. Make sure the admin DELETE RLS policy on public.orders has been run in Supabase SQL Editor.'
      ),
    };
  }

  return { deleted: true, error: null };
}

/**
 * Fetches all customer profiles including their saved default_address (admin only).
 */
export async function fetchAllProfilesAdmin() {
  if (!supabase) {
    return { data: [], error: new Error('Supabase is not configured.') };
  }

  const primary = await supabase
    .from('profiles')
    .select('id, email, full_name, avatar_url, role, default_address, created_at, updated_at')
    .order('updated_at', { ascending: false });

  if (primary.error && isMissingSchemaObjectError(primary.error)) {
    const legacy = await supabase
      .from('profiles')
      .select('id, email, full_name, avatar_url, role, updated_at')
      .order('updated_at', { ascending: false });
    return {
      data: (legacy.data ?? []).map(row => ({ ...row, default_address: '' })),
      error: legacy.error,
    };
  }

  return { data: primary.data ?? [], error: primary.error };
}

/**
 * Fetches all saved favorites across users (admin only).
 */
export async function fetchAllFavoritesAdmin() {
  if (!supabase) {
    return { data: [], error: new Error('Supabase is not configured.') };
  }

  const primary = await supabase
    .from('favorites')
    .select('user_id, restaurant_id, created_at')
    .order('created_at', { ascending: false });

  if (primary.error && isMissingSchemaObjectError(primary.error)) {
    const legacy = await supabase
      .from('favorites')
      .select('user_id, restaurant_name, created_at')
      .order('created_at', { ascending: false });
    return { data: legacy.data ?? [], error: legacy.error };
  }

  return { data: primary.data ?? [], error: primary.error };
}

/**
 * Updates a single menu item's IRL price and/or availability in public.menu_items (admin only).
 */
export async function updateMenuItemAdmin(itemId, { price, isAvailable } = {}) {
  if (!supabase || !itemId) {
    return { data: null, error: new Error('Missing menu item ID.') };
  }

  const payload = {};
  if (typeof price === 'number' && Number.isFinite(price) && price >= 0) {
    payload.price = Number(price.toFixed(2));
  }
  if (typeof isAvailable === 'boolean') {
    payload.is_available = isAvailable;
  }

  const { data, error } = await supabase
    .from('menu_items')
    .update(payload)
    .eq('id', itemId)
    .select('id, restaurant_id, name, description, price, default_price, image_url, is_available, sort_order, updated_at')
    .single();

  return { data, error };
}

/**
 * Updates a restaurant's IRL delivery fee in public.restaurants (admin only).
 */
export async function updateRestaurantDeliveryFeeAdmin(restaurantId, deliveryFee) {
  if (!supabase || !restaurantId) {
    return { data: null, error: new Error('Missing restaurant ID.') };
  }

  const fee = Number(deliveryFee);
  if (!Number.isFinite(fee) || fee < 0) {
    return { data: null, error: new Error('Delivery fee must be 0 or greater.') };
  }

  const { data, error } = await supabase
    .from('restaurants')
    .update({ delivery_fee: Number(fee.toFixed(2)) })
    .eq('id', restaurantId)
    .select('id, name, delivery_fee, updated_at')
    .single();

  return { data, error };
}
