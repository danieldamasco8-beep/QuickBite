/* =========================================================
   QuickBite — supabase.js
   Supabase JS v2 client (ES module CDN), Google-only OAuth,
   and RLS-protected helpers for profiles, orders, favorites,
   and admin dashboard operations.
   ========================================================= */

import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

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

const ORDER_SELECT_COLUMNS =
  'id, user_id, items, item_count, subtotal, delivery_fee, total, free_gift, delivery_address, order_notes, payment_method, status, created_at';

/**
 * Starts Google OAuth sign-in and redirects back to the current origin
 * (works on both localhost and the deployed Netlify domain).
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
 * Subscribes to Supabase auth state changes (INITIAL_SESSION, SIGNED_IN, SIGNED_OUT, TOKEN_REFRESHED).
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

/**
 * Reads the signed-in user's row (including role) from public.profiles (protected by RLS).
 */
export async function fetchUserProfile(userId) {
  if (!supabase || !userId) {
    return { data: null, error: null };
  }
  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, full_name, avatar_url, role, updated_at')
    .eq('id', userId)
    .maybeSingle();

  return { data, error };
}

/**
 * Fetches all favorited restaurant names for the signed-in user from public.favorites.
 */
export async function fetchUserFavorites(userId) {
  if (!supabase || !userId) {
    return { data: [], error: null };
  }
  const { data, error } = await supabase
    .from('favorites')
    .select('restaurant_name, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  return { data: data ?? [], error };
}

/**
 * Adds a restaurant to public.favorites for the signed-in user.
 */
export async function addUserFavorite(userId, restaurantName) {
  if (!supabase || !userId || !restaurantName) {
    return { error: new Error('Missing user or restaurant name.') };
  }
  const { error } = await supabase
    .from('favorites')
    .upsert(
      { user_id: userId, restaurant_name: restaurantName },
      { onConflict: 'user_id,restaurant_name' }
    );
  return { error };
}

/**
 * Removes a restaurant from public.favorites for the signed-in user.
 */
export async function removeUserFavorite(userId, restaurantName) {
  if (!supabase || !userId || !restaurantName) {
    return { error: new Error('Missing user or restaurant name.') };
  }
  const { error } = await supabase
    .from('favorites')
    .delete()
    .eq('user_id', userId)
    .eq('restaurant_name', restaurantName);
  return { error };
}

/**
 * Inserts a placed order (with realistic delivery & payment details) into public.orders.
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

  const { data, error } = await supabase
    .from('orders')
    .insert({
      user_id: userId,
      items,
      item_count: itemCount,
      subtotal: Number(subtotal.toFixed(2)),
      delivery_fee: Number(deliveryFee.toFixed(2)),
      total: Number(total.toFixed(2)),
      free_gift: Boolean(freeGift),
      delivery_address: (deliveryAddress || '').trim(),
      order_notes: (orderNotes || '').trim(),
      payment_method: paymentMethod || 'Cash on Delivery',
      status: 'confirmed',
    })
    .select(ORDER_SELECT_COLUMNS)
    .single();

  return { data, error };
}

/**
 * Fetches the signed-in user's past orders from public.orders (newest first).
 */
export async function fetchUserOrders(userId) {
  if (!supabase || !userId) {
    return { data: [], error: null };
  }

  const { data, error } = await supabase
    .from('orders')
    .select(ORDER_SELECT_COLUMNS)
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  return { data: data ?? [], error };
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
    .select(ORDER_SELECT_COLUMNS)
    .single();

  return { data, error };
}

/**
 * Permanently deletes the signed-in user's own order ONLY if its status is 'cancelled'.
 * Verifies at least one row was actually removed in Postgres (PostgREST returns 0 rows without error when RLS blocks).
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
 * Fetches all orders across all customers (admin only).
 */
export async function fetchAllOrdersAdmin() {
  if (!supabase) {
    return { data: [], error: new Error('Supabase is not configured.') };
  }

  const { data, error } = await supabase
    .from('orders')
    .select(ORDER_SELECT_COLUMNS)
    .order('created_at', { ascending: false });

  return { data: data ?? [], error };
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
    .select(ORDER_SELECT_COLUMNS)
    .single();

  return { data, error };
}

/**
 * Permanently deletes a cancelled order in public.orders (admin only).
 * Verifies the row was actually deleted in Postgres.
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
 * Fetches all customer profiles (admin only).
 */
export async function fetchAllProfilesAdmin() {
  if (!supabase) {
    return { data: [], error: new Error('Supabase is not configured.') };
  }

  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, full_name, avatar_url, role, updated_at')
    .order('updated_at', { ascending: false });

  return { data: data ?? [], error };
}

/**
 * Fetches all saved favorites across users (admin only).
 */
export async function fetchAllFavoritesAdmin() {
  if (!supabase) {
    return { data: [], error: new Error('Supabase is not configured.') };
  }

  const { data, error } = await supabase
    .from('favorites')
    .select('user_id, restaurant_name, created_at')
    .order('created_at', { ascending: false });

  return { data: data ?? [], error };
}
