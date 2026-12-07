/* =========================================================
   QuickBite — admin.js
   Role-guarded Operations Dashboard:
   - KPIs & Live Order Status Management
   - Menu & Live IRL Price / Delivery Fee / Availability Editor
   - Sales Analytics
   - Customer Directory (with always-saved delivery address)
   ========================================================= */

import {
  isSupabaseConfigured,
  signInWithGoogle,
  signOut,
  getSession,
  onAuthStateChange,
  fetchUserProfile,
  fetchLiveCatalog,
  fetchAllOrdersAdmin,
  updateOrderStatusAdmin,
  deleteCancelledOrderAdmin,
  fetchAllProfilesAdmin,
  fetchAllFavoritesAdmin,
  updateMenuItemAdmin,
  updateRestaurantDeliveryFeeAdmin,
} from './supabase.js';
import {
  CATEGORY_LABELS,
  buildCatalogFromRows,
  cloneDefaultRestaurants,
  flattenDishes,
} from './catalog.js';

const ORDER_STATUSES = [
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'preparing', label: 'Preparing' },
  { value: 'out_for_delivery', label: 'Out for Delivery' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
];

const ACTIVE_STATUSES = new Set(['confirmed', 'preparing', 'out_for_delivery']);

const RESTAURANT_TO_CATEGORY = {
  "Nonna's Pizzeria": 'pizza',
  'Slice Corner': 'pizza',
  'Burger Society': 'burgers',
  'Sakura Sushi Bar': 'sushi',
  'Green Bowl Co.': 'salads',
  'Sweet Tooth Bakery': 'dessert',
};

/* ---------- State ---------- */
let allOrders = [];
let allProfiles = [];
let allFavorites = [];
let profileById = new Map();
let activeStatusFilter = 'all';

let catalogMap = cloneDefaultRestaurants();
let catalogFromDatabase = false;
let activeMenuRestaurant = 'all';
let pendingPriceEdits = new Map(); // itemId -> numeric draft price

/* ---------- DOM Elements ---------- */
const loadingSection = document.getElementById('admin-loading');
const deniedSection = document.getElementById('admin-denied');
const deniedReasonEl = document.getElementById('denied-reason');
const deniedGoogleBtn = document.getElementById('denied-google-btn');
const dashboardSection = document.getElementById('admin-dashboard');

const navUserEl = document.getElementById('admin-nav-user');
const avatarImgEl = document.getElementById('admin-avatar-img');
const avatarFallbackEl = document.getElementById('admin-avatar-fallback');
const displayNameEl = document.getElementById('admin-display-name');
const logoutBtn = document.getElementById('admin-logout-btn');
const refreshBtn = document.getElementById('admin-refresh-btn');

const kpiRevenueEl = document.getElementById('kpi-revenue');
const kpiOrdersEl = document.getElementById('kpi-orders');
const kpiActiveEl = document.getElementById('kpi-active');
const kpiCustomersEl = document.getElementById('kpi-customers');
const kpiGiftsEl = document.getElementById('kpi-gifts');

const tabButtons = document.querySelectorAll('.admin-tab');
const panels = {
  orders: document.getElementById('panel-orders'),
  menu: document.getElementById('panel-menu'),
  analytics: document.getElementById('panel-analytics'),
  customers: document.getElementById('panel-customers'),
};

const statusChips = document.querySelectorAll('#admin-status-filters .chip');
const orderSearchInput = document.getElementById('admin-order-search');
const ordersTbody = document.getElementById('admin-orders-tbody');
const ordersEmptyEl = document.getElementById('admin-orders-empty');

const menuDbNoticeEl = document.getElementById('menu-db-notice');
const deliveryFeesGridEl = document.getElementById('admin-delivery-fees-grid');
const menuRestoFiltersEl = document.getElementById('admin-menu-resto-filters');
const menuSearchInput = document.getElementById('admin-menu-search');
const menuTbody = document.getElementById('admin-menu-tbody');
const menuEmptyEl = document.getElementById('admin-menu-empty');
const resetPricesBtn = document.getElementById('admin-reset-prices-btn');
const saveAllPricesBtn = document.getElementById('admin-save-all-prices-btn');
const saveAllLabelEl = document.getElementById('admin-save-all-label');
const bulkQuickButtons = document.querySelectorAll('.bulk-chip');
const bulkCustomValueInput = document.getElementById('bulk-custom-value');
const bulkCustomModeSelect = document.getElementById('bulk-custom-mode');
const bulkApplyBtn = document.getElementById('bulk-apply-btn');

const topDishesEl = document.getElementById('analytics-top-dishes');
const categoriesEl = document.getElementById('analytics-categories');

const customerSearchInput = document.getElementById('admin-customer-search');
const customersTbody = document.getElementById('admin-customers-tbody');
const customersEmptyEl = document.getElementById('admin-customers-empty');

/* ---------- Helpers ---------- */
function formatMoney(amount) {
  return `₱${Number(amount || 0).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function roundPrice(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.round(num * 100) / 100);
}

function getInitials(name) {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return parts.slice(0, 2).map(p => p[0].toUpperCase()).join('');
}

function formatTimestamp(isoString) {
  if (!isoString) return '—';
  try {
    return new Date(isoString).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return isoString;
  }
}

function inferCategory(item) {
  if (item.category && CATEGORY_LABELS[item.category]) return item.category;
  if (item.restaurant_name && RESTAURANT_TO_CATEGORY[item.restaurant_name]) {
    return RESTAURANT_TO_CATEGORY[item.restaurant_name];
  }
  const img = String(item.image || '').toLowerCase();
  if (img.includes('/pizza/')) return 'pizza';
  if (img.includes('/burger/')) return 'burgers';
  if (img.includes('/sushi/')) return 'sushi';
  if (img.includes('/salad/')) return 'salads';
  if (img.includes('/sweets/')) return 'dessert';
  return 'other';
}

function showToast(message, type = '') {
  document.querySelectorAll('.toast').forEach(el => el.remove());

  const toast = document.createElement('div');
  toast.className = `toast ${type}`.trim();
  toast.setAttribute('role', 'status');

  const icon = document.createElement('i');
  icon.className =
    type === 'error'
      ? 'fa fa-exclamation-circle'
      : type === 'info'
        ? 'fa fa-info-circle'
        : 'fa fa-check-circle';

  const text = document.createElement('span');
  text.textContent = message;

  toast.append(icon, text);
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3400);
}

/* ---------- Guard & Navbar UI ---------- */
function showLoading() {
  loadingSection.classList.remove('hidden');
  deniedSection.classList.add('hidden');
  dashboardSection.classList.add('hidden');
}

function showDenied(message, { showGoogleLogin = false } = {}) {
  loadingSection.classList.add('hidden');
  dashboardSection.classList.add('hidden');
  deniedSection.classList.remove('hidden');
  deniedReasonEl.textContent = message;
  deniedGoogleBtn.classList.toggle('hidden', !showGoogleLogin);
}

function renderNavUser(user, profile) {
  if (!user) {
    navUserEl.classList.add('hidden');
    return;
  }

  const name =
    profile?.full_name?.trim() ||
    user.user_metadata?.full_name?.trim() ||
    user.user_metadata?.name?.trim() ||
    user.email ||
    'Admin';

  const avatar =
    profile?.avatar_url?.trim() ||
    user.user_metadata?.avatar_url?.trim() ||
    user.user_metadata?.picture?.trim() ||
    '';

  navUserEl.classList.remove('hidden');
  displayNameEl.textContent = name;
  avatarFallbackEl.textContent = getInitials(name);

  if (avatar) {
    avatarImgEl.src = avatar;
    avatarImgEl.alt = `${name}'s avatar`;
    avatarImgEl.classList.remove('hidden');
    avatarFallbackEl.classList.add('hidden');
  } else {
    avatarImgEl.classList.add('hidden');
    avatarFallbackEl.classList.remove('hidden');
  }
}

avatarImgEl.addEventListener('error', () => {
  avatarImgEl.classList.add('hidden');
  avatarFallbackEl.classList.remove('hidden');
});

deniedGoogleBtn.addEventListener('click', async () => {
  deniedGoogleBtn.disabled = true;
  const { error } = await signInWithGoogle();
  if (error) {
    showToast(error.message || 'Could not start Google sign-in.', 'error');
    deniedGoogleBtn.disabled = false;
  }
});

logoutBtn.addEventListener('click', async () => {
  logoutBtn.disabled = true;
  await signOut();
  navUserEl.classList.add('hidden');
  showDenied('You have signed out. Sign in with an admin account to access the dashboard.', {
    showGoogleLogin: true,
  });
  logoutBtn.disabled = false;
});

/* ---------- Tabs ---------- */
tabButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.tab;
    tabButtons.forEach(b => {
      const isSelected = b === btn;
      b.classList.toggle('active', isSelected);
      b.setAttribute('aria-selected', String(isSelected));
    });
    Object.entries(panels).forEach(([key, panel]) => {
      panel.classList.toggle('hidden', key !== target);
    });
  });
});

/* ---------- KPI Calculations ---------- */
function renderKPIs() {
  const nonCancelled = allOrders.filter(o => o.status !== 'cancelled');
  const totalRevenue = nonCancelled.reduce((sum, o) => sum + Number(o.total || 0), 0);
  const activeOrders = allOrders.filter(o => ACTIVE_STATUSES.has(o.status)).length;
  const freeGifts = nonCancelled.filter(o => Boolean(o.free_gift)).length;

  kpiRevenueEl.textContent = formatMoney(totalRevenue);
  kpiOrdersEl.textContent = String(allOrders.length);
  kpiActiveEl.textContent = String(activeOrders);
  kpiCustomersEl.textContent = String(allProfiles.length);
  kpiGiftsEl.textContent = String(freeGifts);
}

/* ---------- Orders Table ---------- */
function renderOrdersTable() {
  const query = orderSearchInput.value.trim().toLowerCase();

  const filtered = allOrders.filter(order => {
    const matchesStatus = activeStatusFilter === 'all' || order.status === activeStatusFilter;
    if (!matchesStatus) return false;
    if (!query) return true;

    const prof = profileById.get(order.user_id);
    const idStr = String(order.id || '').toLowerCase();
    const custName = String(prof?.full_name || '').toLowerCase();
    const custEmail = String(prof?.email || '').toLowerCase();
    const addr = String(order.delivery_address || '').toLowerCase();
    const itemsText = (Array.isArray(order.items) ? order.items : [])
      .map(i => `${i.name || ''} ${i.restaurant_name || ''}`)
      .join(' ')
      .toLowerCase();

    return (
      idStr.includes(query) ||
      custName.includes(query) ||
      custEmail.includes(query) ||
      addr.includes(query) ||
      itemsText.includes(query)
    );
  });

  ordersTbody.innerHTML = '';
  ordersEmptyEl.classList.toggle('hidden', filtered.length > 0);

  filtered.forEach(order => {
    const prof = profileById.get(order.user_id);
    const tr = document.createElement('tr');

    // Col 1: Order ID + Timestamp
    const tdOrder = document.createElement('td');
    const idSpan = document.createElement('strong');
    idSpan.className = 'order-id-tag';
    idSpan.textContent = `#${String(order.id || '').slice(0, 8).toUpperCase()}`;
    const timeDiv = document.createElement('div');
    timeDiv.className = 'table-sub';
    timeDiv.textContent = formatTimestamp(order.created_at);
    tdOrder.append(idSpan, timeDiv);

    // Col 2: Customer Name + Email
    const tdCustomer = document.createElement('td');
    const cName = document.createElement('div');
    cName.className = 'table-strong';
    cName.textContent = prof?.full_name?.trim() || 'QuickBite Customer';
    const cEmail = document.createElement('div');
    cEmail.className = 'table-sub';
    cEmail.textContent = prof?.email || String(order.user_id || '').slice(0, 12);
    tdCustomer.append(cName, cEmail);

    // Col 3: Items + Free Gift badge
    const tdItems = document.createElement('td');
    const itemsList = document.createElement('ul');
    itemsList.className = 'admin-items-ul';
    const orderItems = Array.isArray(order.items) ? order.items : [];
    orderItems.forEach(item => {
      const li = document.createElement('li');
      li.textContent = `${item.qty || 1}× ${item.name || 'Item'} (${formatMoney(item.price)})`;
      itemsList.append(li);
    });
    tdItems.append(itemsList);
    if (order.free_gift) {
      const gift = document.createElement('span');
      gift.className = 'mini-gift-badge';
      gift.textContent = '🎁 Free Gift';
      tdItems.append(gift);
    }

    // Col 4: Delivery Address, Notes & Payment Method
    const tdDelivery = document.createElement('td');
    const addrDiv = document.createElement('div');
    addrDiv.className = 'table-address';
    addrDiv.textContent = order.delivery_address || 'No address provided';
    tdDelivery.append(addrDiv);
    if (order.order_notes) {
      const noteDiv = document.createElement('div');
      noteDiv.className = 'table-sub';
      noteDiv.textContent = `Note: ${order.order_notes}`;
      tdDelivery.append(noteDiv);
    }
    const payPill = document.createElement('span');
    payPill.className = 'order-payment-pill';
    payPill.textContent = order.payment_method || 'Cash on Delivery';
    tdDelivery.append(payPill);

    // Col 5: Total
    const tdTotal = document.createElement('td');
    const totalStrong = document.createElement('strong');
    totalStrong.className = 'table-money';
    totalStrong.textContent = formatMoney(order.total);
    const countSub = document.createElement('div');
    countSub.className = 'table-sub';
    countSub.textContent = `${order.item_count || orderItems.length} item${
      Number(order.item_count || orderItems.length) === 1 ? '' : 's'
    }`;
    tdTotal.append(totalStrong, countSub);

    // Col 6: Live Status Dropdown
    const tdStatus = document.createElement('td');
    const select = document.createElement('select');
    select.className = `status-select select-${order.status || 'confirmed'}`;
    select.setAttribute('aria-label', `Status for order ${String(order.id).slice(0, 8)}`);

    ORDER_STATUSES.forEach(opt => {
      const option = document.createElement('option');
      option.value = opt.value;
      option.textContent = opt.label;
      option.selected = opt.value === order.status;
      select.append(option);
    });

    select.addEventListener('change', async () => {
      const prevStatus = order.status;
      const nextStatus = select.value;
      select.disabled = true;

      const { data, error } = await updateOrderStatusAdmin(order.id, nextStatus);
      select.disabled = false;

      if (error) {
        select.value = prevStatus;
        showToast(error.message || 'Could not update order status.', 'error');
        return;
      }

      order.status = data?.status || nextStatus;
      select.className = `status-select select-${order.status}`;
      renderKPIs();
      renderAnalytics();
      renderOrdersTable();
      const label = ORDER_STATUSES.find(s => s.value === order.status)?.label || order.status;
      showToast(`Order #${String(order.id).slice(0, 8).toUpperCase()} updated to ${label}.`);
    });

    const statusStack = document.createElement('div');
    statusStack.className = 'admin-status-stack';
    statusStack.append(select);

    if (order.status === 'cancelled') {
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn-danger-outline btn-xs';
      delBtn.innerHTML = '<i class="fa fa-trash-o" aria-hidden="true"></i> Delete';
      delBtn.addEventListener('click', async () => {
        delBtn.disabled = true;
        delBtn.textContent = 'Deleting…';
        const { deleted, error } = await deleteCancelledOrderAdmin(order.id);
        if (error || !deleted) {
          showToast(error?.message || 'Could not delete cancelled order.', 'error');
          delBtn.disabled = false;
          delBtn.innerHTML = '<i class="fa fa-trash-o" aria-hidden="true"></i> Delete';
          return;
        }
        allOrders = allOrders.filter(o => o.id !== order.id);
        renderKPIs();
        renderOrdersTable();
        renderAnalytics();
        renderCustomersTable();
        showToast(`Order #${String(order.id).slice(0, 8).toUpperCase()} permanently deleted.`, 'info');
      });
      statusStack.append(delBtn);
    }

    tdStatus.append(statusStack);
    tr.append(tdOrder, tdCustomer, tdItems, tdDelivery, tdTotal, tdStatus);
    ordersTbody.append(tr);
  });
}

statusChips.forEach(chip => {
  chip.addEventListener('click', () => {
    activeStatusFilter = chip.dataset.status;
    statusChips.forEach(c => c.classList.toggle('active', c === chip));
    renderOrdersTable();
  });
});

orderSearchInput.addEventListener('input', renderOrdersTable);

/* =========================================================
   MENU & IRL PRICE MANAGEMENT
   ========================================================= */

function getAllMenuDishes() {
  return flattenDishes(catalogMap);
}

function getFilteredMenuDishes() {
  const query = menuSearchInput.value.trim().toLowerCase();
  return getAllMenuDishes().filter(dish => {
    const matchesResto = activeMenuRestaurant === 'all' || dish.restaurantId === activeMenuRestaurant;
    if (!matchesResto) return false;
    if (!query) return true;
    return (
      dish.name.toLowerCase().includes(query) ||
      dish.desc.toLowerCase().includes(query) ||
      dish.restaurantName.toLowerCase().includes(query) ||
      dish.category.toLowerCase().includes(query)
    );
  });
}

function findDishInCatalog(itemId) {
  for (const resto of Object.values(catalogMap)) {
    const found = resto.items.find(i => i.id === itemId);
    if (found) return found;
  }
  return null;
}

function syncSaveAllButton() {
  // Remove any pending entries that match current saved price
  for (const [itemId, draftPrice] of pendingPriceEdits.entries()) {
    const dish = findDishInCatalog(itemId);
    if (!dish || Math.abs(Number(draftPrice) - Number(dish.price)) < 0.005) {
      pendingPriceEdits.delete(itemId);
    }
  }

  const count = pendingPriceEdits.size;
  saveAllPricesBtn.classList.toggle('hidden', count === 0);
  saveAllPricesBtn.disabled = !catalogFromDatabase || count === 0;
  saveAllLabelEl.textContent = `Save All Changes (${count})`;
}

function renderDeliveryFeesGrid() {
  deliveryFeesGridEl.innerHTML = '';

  Object.values(catalogMap).forEach(resto => {
    const card = document.createElement('div');
    card.className = 'delivery-fee-card';

    const info = document.createElement('div');
    info.className = 'delivery-fee-head';

    const thumb = document.createElement('img');
    thumb.className = 'bar-dish-thumb';
    thumb.src = encodeURI(resto.image);
    thumb.alt = resto.name;
    thumb.loading = 'lazy';

    const textWrap = document.createElement('div');
    const nameEl = document.createElement('strong');
    nameEl.textContent = resto.name;
    const catEl = document.createElement('span');
    catEl.className = 'bar-sub';
    catEl.textContent = CATEGORY_LABELS[resto.category] || resto.category;
    textWrap.append(nameEl, catEl);
    info.append(thumb, textWrap);

    const controlRow = document.createElement('div');
    controlRow.className = 'price-control-group';

    const inputWrap = document.createElement('div');
    inputWrap.className = 'peso-input-wrap';
    const peso = document.createElement('span');
    peso.className = 'peso-prefix';
    peso.textContent = '₱';
    const input = document.createElement('input');
    input.type = 'number';
    input.min = '0';
    input.step = '1';
    input.className = 'price-input';
    input.value = String(Number(resto.deliveryFee || 0));
    input.disabled = !catalogFromDatabase;
    input.setAttribute('aria-label', `${resto.name} delivery fee in PHP`);
    inputWrap.append(peso, input);

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'btn-outline btn-xs';
    saveBtn.textContent = 'Save';
    saveBtn.disabled = true;

    const updateBtnState = () => {
      const nextVal = roundPrice(input.value);
      const changed = Math.abs(nextVal - Number(resto.deliveryFee || 0)) >= 0.005;
      saveBtn.disabled = !catalogFromDatabase || !changed;
      saveBtn.classList.toggle('btn-save-dirty', changed && catalogFromDatabase);
    };

    input.addEventListener('input', updateBtnState);

    const handleSaveFee = async () => {
      const nextFee = roundPrice(input.value);
      saveBtn.disabled = true;
      saveBtn.textContent = 'Saving…';

      const { data, error } = await updateRestaurantDeliveryFeeAdmin(resto.id, nextFee);
      if (error) {
        showToast(error.message || `Could not update ${resto.name} delivery fee.`, 'error');
        saveBtn.textContent = 'Save';
        updateBtnState();
        return;
      }

      resto.deliveryFee = Number(data?.delivery_fee ?? nextFee);
      input.value = String(resto.deliveryFee);
      saveBtn.textContent = 'Saved';
      saveBtn.classList.remove('btn-save-dirty');
      setTimeout(() => {
        saveBtn.textContent = 'Save';
        updateBtnState();
      }, 1200);
      showToast(
        `${resto.name} delivery fee updated to ${
          resto.deliveryFee === 0 ? 'Free' : formatMoney(resto.deliveryFee)
        }.`
      );
    };

    saveBtn.addEventListener('click', handleSaveFee);
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !saveBtn.disabled) {
        e.preventDefault();
        handleSaveFee();
      }
    });

    controlRow.append(inputWrap, saveBtn);
    card.append(info, controlRow);
    deliveryFeesGridEl.append(card);
  });
}

function renderMenuRestaurantFilters() {
  menuRestoFiltersEl.innerHTML = '';

  const allBtn = document.createElement('button');
  allBtn.type = 'button';
  allBtn.className = `chip${activeMenuRestaurant === 'all' ? ' active' : ''}`;
  allBtn.textContent = '🍽️ All Kitchens';
  allBtn.addEventListener('click', () => {
    activeMenuRestaurant = 'all';
    renderMenuRestaurantFilters();
    renderMenuTable();
  });
  menuRestoFiltersEl.append(allBtn);

  Object.values(catalogMap).forEach(resto => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `chip${activeMenuRestaurant === resto.id ? ' active' : ''}`;
    btn.textContent = resto.name;
    btn.addEventListener('click', () => {
      activeMenuRestaurant = resto.id;
      renderMenuRestaurantFilters();
      renderMenuTable();
    });
    menuRestoFiltersEl.append(btn);
  });
}

function renderMenuTable() {
  menuDbNoticeEl.classList.toggle('hidden', catalogFromDatabase);

  const dishes = getFilteredMenuDishes();
  menuTbody.innerHTML = '';
  menuEmptyEl.classList.toggle('hidden', dishes.length > 0);

  dishes.forEach(dish => {
    const tr = document.createElement('tr');
    if (!dish.isAvailable) {
      tr.classList.add('row-sold-out');
    }

    // Col 1: Dish thumbnail + name + restaurant
    const tdDish = document.createElement('td');
    const dishCell = document.createElement('div');
    dishCell.className = 'customer-cell';
    const img = document.createElement('img');
    img.className = 'bar-dish-thumb';
    img.src = encodeURI(dish.image);
    img.alt = dish.name;
    img.loading = 'lazy';
    const textWrap = document.createElement('div');
    const nameDiv = document.createElement('div');
    nameDiv.className = 'table-strong';
    nameDiv.textContent = dish.name;
    const restoDiv = document.createElement('div');
    restoDiv.className = 'table-sub';
    restoDiv.textContent = dish.restaurantName;
    textWrap.append(nameDiv, restoDiv);
    dishCell.append(img, textWrap);
    tdDish.append(dishCell);

    // Col 2: Category
    const tdCat = document.createElement('td');
    const catPill = document.createElement('span');
    catPill.className = 'order-payment-pill';
    catPill.textContent = CATEGORY_LABELS[dish.category] || dish.category;
    tdCat.append(catPill);

    // Col 3: Availability toggle
    const tdAvail = document.createElement('td');
    const availBtn = document.createElement('button');
    availBtn.type = 'button';
    availBtn.className = `avail-toggle ${dish.isAvailable ? 'is-available' : 'is-sold-out'}`;
    availBtn.disabled = !catalogFromDatabase;
    availBtn.textContent = dish.isAvailable ? 'Available' : 'Sold Out';
    availBtn.addEventListener('click', async () => {
      const nextAvail = !dish.isAvailable;
      availBtn.disabled = true;
      const { data, error } = await updateMenuItemAdmin(dish.id, { isAvailable: nextAvail });
      availBtn.disabled = !catalogFromDatabase;
      if (error) {
        showToast(error.message || `Could not update ${dish.name} status.`, 'error');
        return;
      }
      const catalogDish = findDishInCatalog(dish.id);
      if (catalogDish) {
        catalogDish.isAvailable = data?.is_available ?? nextAvail;
      }
      renderMenuTable();
      showToast(`${dish.name} marked as ${nextAvail ? 'Available' : 'Sold Out'}.`, nextAvail ? '' : 'info');
    });
    tdAvail.append(availBtn);

    // Col 4: Default baseline price
    const tdDefault = document.createElement('td');
    const defSpan = document.createElement('span');
    defSpan.className = 'table-sub';
    defSpan.textContent = formatMoney(dish.defaultPrice);
    tdDefault.append(defSpan);

    // Col 5: Editable IRL Price input + live delta badge
    const tdPrice = document.createElement('td');
    const draftVal = pendingPriceEdits.has(dish.id) ? pendingPriceEdits.get(dish.id) : dish.price;

    const inputWrap = document.createElement('div');
    inputWrap.className = 'peso-input-wrap';
    const peso = document.createElement('span');
    peso.className = 'peso-prefix';
    peso.textContent = '₱';

    const priceInput = document.createElement('input');
    priceInput.type = 'number';
    priceInput.min = '0';
    priceInput.step = '1';
    priceInput.className = 'price-input';
    priceInput.value = String(Number(draftVal));
    priceInput.disabled = !catalogFromDatabase;
    priceInput.setAttribute('aria-label', `IRL price for ${dish.name} in PHP`);
    inputWrap.append(peso, priceInput);

    const deltaEl = document.createElement('div');
    deltaEl.className = 'price-delta';

    const updateDeltaUI = (currentDraft, saveBtnEl) => {
      const diff = roundPrice(currentDraft) - Number(dish.price);
      const isDirty = Math.abs(diff) >= 0.005;
      priceInput.classList.toggle('input-dirty', isDirty);
      if (saveBtnEl) {
        saveBtnEl.disabled = !catalogFromDatabase || !isDirty;
        saveBtnEl.classList.toggle('btn-save-dirty', isDirty && catalogFromDatabase);
      }
      if (isDirty) {
        const sign = diff > 0 ? '+' : '−';
        deltaEl.textContent = `${sign}${formatMoney(Math.abs(diff))} unsaved`;
        deltaEl.className = `price-delta ${diff > 0 ? 'delta-up' : 'delta-down'}`;
      } else {
        const vsDefault = Number(dish.price) - Number(dish.defaultPrice);
        if (Math.abs(vsDefault) >= 0.005) {
          const sign = vsDefault > 0 ? '+' : '−';
          deltaEl.textContent = `${sign}${formatMoney(Math.abs(vsDefault))} vs default`;
          deltaEl.className = 'price-delta delta-neutral';
        } else {
          deltaEl.textContent = '';
          deltaEl.className = 'price-delta';
        }
      }
    };

    tdPrice.append(inputWrap, deltaEl);

    // Col 6: Save row button
    const tdAction = document.createElement('td');
    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'btn-outline btn-xs';
    saveBtn.textContent = 'Save';

    updateDeltaUI(draftVal, saveBtn);

    priceInput.addEventListener('input', () => {
      const nextPrice = roundPrice(priceInput.value);
      if (Math.abs(nextPrice - Number(dish.price)) >= 0.005) {
        pendingPriceEdits.set(dish.id, nextPrice);
      } else {
        pendingPriceEdits.delete(dish.id);
      }
      updateDeltaUI(nextPrice, saveBtn);
      syncSaveAllButton();
    });

    const handleSaveSingle = async () => {
      const nextPrice = roundPrice(priceInput.value);
      saveBtn.disabled = true;
      saveBtn.textContent = 'Saving…';

      const { data, error } = await updateMenuItemAdmin(dish.id, { price: nextPrice });
      if (error) {
        showToast(error.message || `Could not save price for ${dish.name}.`, 'error');
        saveBtn.textContent = 'Save';
        updateDeltaUI(nextPrice, saveBtn);
        return;
      }

      const savedPrice = Number(data?.price ?? nextPrice);
      const catalogDish = findDishInCatalog(dish.id);
      if (catalogDish) catalogDish.price = savedPrice;
      dish.price = savedPrice;
      pendingPriceEdits.delete(dish.id);
      priceInput.value = String(savedPrice);
      saveBtn.textContent = 'Saved';
      updateDeltaUI(savedPrice, saveBtn);
      syncSaveAllButton();
      setTimeout(() => {
        saveBtn.textContent = 'Save';
        updateDeltaUI(savedPrice, saveBtn);
      }, 1100);
      showToast(`${dish.name} price updated to ${formatMoney(savedPrice)}.`);
    };

    saveBtn.addEventListener('click', handleSaveSingle);
    priceInput.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !saveBtn.disabled) {
        e.preventDefault();
        handleSaveSingle();
      }
    });

    tdAction.append(saveBtn);
    tr.append(tdDish, tdCat, tdAvail, tdDefault, tdPrice, tdAction);
    menuTbody.append(tr);
  });

  syncSaveAllButton();
}

function stageBulkAdjustment(mode, amount) {
  if (!catalogFromDatabase) {
    showToast('Run supabase/schema.sql in Supabase first to edit live prices.', 'info');
    return;
  }
  const num = Number(amount);
  if (!Number.isFinite(num) || num === 0) {
    showToast('Enter a non-zero adjustment value.', 'info');
    return;
  }

  const visibleDishes = getFilteredMenuDishes();
  if (visibleDishes.length === 0) return;

  visibleDishes.forEach(dish => {
    const base = pendingPriceEdits.has(dish.id) ? pendingPriceEdits.get(dish.id) : Number(dish.price);
    const next =
      mode === 'percent'
        ? Math.max(0, Math.round(base * (1 + num / 100)))
        : roundPrice(base + num);
    pendingPriceEdits.set(dish.id, next);
  });

  renderMenuTable();
  const label = mode === 'percent' ? `${num > 0 ? '+' : ''}${num}%` : `${num > 0 ? '+' : '−'}₱${Math.abs(num)}`;
  showToast(`Staged ${label} across ${visibleDishes.length} dishes. Click "Save All Changes" to publish.`, 'info');
}

bulkQuickButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    stageBulkAdjustment(btn.dataset.bulkType, Number(btn.dataset.bulkVal));
  });
});

bulkApplyBtn.addEventListener('click', () => {
  stageBulkAdjustment(bulkCustomModeSelect.value, Number(bulkCustomValueInput.value));
  bulkCustomValueInput.value = '';
});

resetPricesBtn.addEventListener('click', () => {
  if (!catalogFromDatabase) {
    showToast('Run supabase/schema.sql in Supabase first to edit live prices.', 'info');
    return;
  }
  const visibleDishes = getFilteredMenuDishes();
  let changed = 0;
  visibleDishes.forEach(dish => {
    const def = Number(dish.defaultPrice);
    if (Math.abs(def - Number(dish.price)) >= 0.005) {
      pendingPriceEdits.set(dish.id, def);
      changed++;
    } else {
      pendingPriceEdits.delete(dish.id);
    }
  });
  renderMenuTable();
  showToast(
    changed > 0
      ? `Staged default prices for ${changed} dish${changed === 1 ? '' : 'es'}. Click "Save All Changes" to publish.`
      : 'All visible dishes are already at their default price.',
    'info'
  );
});

saveAllPricesBtn.addEventListener('click', async () => {
  if (!catalogFromDatabase || pendingPriceEdits.size === 0) return;

  const entries = [...pendingPriceEdits.entries()];
  saveAllPricesBtn.disabled = true;
  saveAllLabelEl.textContent = `Saving ${entries.length}…`;

  let savedCount = 0;
  let failedCount = 0;

  await Promise.all(
    entries.map(async ([itemId, nextPrice]) => {
      const { data, error } = await updateMenuItemAdmin(itemId, { price: nextPrice });
      if (error) {
        failedCount++;
        return;
      }
      const catalogDish = findDishInCatalog(itemId);
      if (catalogDish) catalogDish.price = Number(data?.price ?? nextPrice);
      pendingPriceEdits.delete(itemId);
      savedCount++;
    })
  );

  renderMenuTable();

  if (failedCount > 0) {
    showToast(`Saved ${savedCount} prices, but ${failedCount} failed.`, 'error');
  } else {
    showToast(`Published ${savedCount} updated IRL food price${savedCount === 1 ? '' : 's'} to the storefront!`);
  }
});

menuSearchInput.addEventListener('input', renderMenuTable);

/* ---------- Sales Analytics ---------- */
function renderAnalytics() {
  const dishStats = new Map();
  const catStats = new Map();

  allOrders
    .filter(o => o.status !== 'cancelled')
    .forEach(order => {
      const items = Array.isArray(order.items) ? order.items : [];
      items.forEach(item => {
        const qty = Number(item.qty || 1);
        const rev = Number(item.price || 0) * qty;
        const dishKey = item.name || 'Unknown Dish';
        const existingDish = dishStats.get(dishKey) || {
          name: dishKey,
          restaurant: item.restaurant_name || '',
          image: item.image || '',
          units: 0,
          revenue: 0,
        };
        existingDish.units += qty;
        existingDish.revenue += rev;
        dishStats.set(dishKey, existingDish);

        const cat = inferCategory(item);
        const existingCat = catStats.get(cat) || { category: cat, units: 0, revenue: 0 };
        existingCat.units += qty;
        existingCat.revenue += rev;
        catStats.set(cat, existingCat);
      });
    });

  // Top-selling dishes
  const sortedDishes = [...dishStats.values()]
    .sort((a, b) => b.units - a.units || b.revenue - a.revenue)
    .slice(0, 8);

  topDishesEl.innerHTML = '';
  if (sortedDishes.length === 0) {
    topDishesEl.innerHTML = '<p class="cart-empty">No completed dish sales yet.</p>';
  } else {
    const maxUnits = sortedDishes[0].units || 1;
    sortedDishes.forEach(dish => {
      const pct = Math.max(8, Math.round((dish.units / maxUnits) * 100));
      const itemEl = document.createElement('div');
      itemEl.className = 'bar-row';

      const head = document.createElement('div');
      head.className = 'bar-row-head';

      const left = document.createElement('div');
      left.className = 'bar-dish-left';
      if (dish.image) {
        const img = document.createElement('img');
        img.className = 'bar-dish-thumb';
        img.src = encodeURI(dish.image);
        img.alt = dish.name;
        img.loading = 'lazy';
        left.append(img);
      }
      const nameWrap = document.createElement('div');
      const title = document.createElement('strong');
      title.textContent = dish.name;
      const resto = document.createElement('span');
      resto.className = 'bar-sub';
      resto.textContent = dish.restaurant;
      nameWrap.append(title, resto);
      left.append(nameWrap);

      const right = document.createElement('span');
      right.className = 'bar-metric';
      right.textContent = `${dish.units} sold · ${formatMoney(dish.revenue)}`;

      head.append(left, right);

      const track = document.createElement('div');
      track.className = 'bar-track';
      const fill = document.createElement('div');
      fill.className = 'bar-fill';
      fill.style.width = `${pct}%`;
      track.append(fill);

      itemEl.append(head, track);
      topDishesEl.append(itemEl);
    });
  }

  // Revenue by Category
  const sortedCats = [...catStats.values()].sort((a, b) => b.revenue - a.revenue);
  const totalCatRev = sortedCats.reduce((sum, c) => sum + c.revenue, 0) || 1;

  categoriesEl.innerHTML = '';
  if (sortedCats.length === 0) {
    categoriesEl.innerHTML = '<p class="cart-empty">No category revenue recorded yet.</p>';
  } else {
    sortedCats.forEach(entry => {
      const share = Math.round((entry.revenue / totalCatRev) * 100);
      const itemEl = document.createElement('div');
      itemEl.className = 'bar-row';

      const head = document.createElement('div');
      head.className = 'bar-row-head';
      const label = document.createElement('strong');
      label.textContent = CATEGORY_LABELS[entry.category] || entry.category;
      const metric = document.createElement('span');
      metric.className = 'bar-metric';
      metric.textContent = `${formatMoney(entry.revenue)} (${share}% · ${entry.units} items)`;
      head.append(label, metric);

      const track = document.createElement('div');
      track.className = 'bar-track';
      const fill = document.createElement('div');
      fill.className = 'bar-fill bar-fill-amber';
      fill.style.width = `${Math.max(6, share)}%`;
      track.append(fill);

      itemEl.append(head, track);
      categoriesEl.append(itemEl);
    });
  }
}

/* ---------- Customers Table ---------- */
function renderCustomersTable() {
  const query = customerSearchInput.value.trim().toLowerCase();

  const statsByUser = new Map();
  allOrders.forEach(order => {
    const s = statsByUser.get(order.user_id) || { orders: 0, spend: 0 };
    s.orders += 1;
    if (order.status !== 'cancelled') {
      s.spend += Number(order.total || 0);
    }
    statsByUser.set(order.user_id, s);
  });

  const favCountByUser = new Map();
  allFavorites.forEach(fav => {
    favCountByUser.set(fav.user_id, (favCountByUser.get(fav.user_id) || 0) + 1);
  });

  const filtered = allProfiles.filter(prof => {
    if (!query) return true;
    return (
      String(prof.full_name || '').toLowerCase().includes(query) ||
      String(prof.email || '').toLowerCase().includes(query) ||
      String(prof.default_address || '').toLowerCase().includes(query)
    );
  });

  customersTbody.innerHTML = '';
  customersEmptyEl.classList.toggle('hidden', filtered.length > 0);

  filtered.forEach(prof => {
    const stats = statsByUser.get(prof.id) || { orders: 0, spend: 0 };
    const favCount = favCountByUser.get(prof.id) || 0;

    const tr = document.createElement('tr');

    // Col 1: Avatar + Name + Email
    const tdUser = document.createElement('td');
    const wrap = document.createElement('div');
    wrap.className = 'customer-cell';

    if (prof.avatar_url) {
      const img = document.createElement('img');
      img.className = 'avatar-img';
      img.src = prof.avatar_url;
      img.alt = prof.full_name || 'User';
      img.referrerPolicy = 'no-referrer';
      img.addEventListener('error', () => {
        const fb = document.createElement('span');
        fb.className = 'avatar';
        fb.textContent = getInitials(prof.full_name || prof.email);
        img.replaceWith(fb);
      });
      wrap.append(img);
    } else {
      const fb = document.createElement('span');
      fb.className = 'avatar';
      fb.textContent = getInitials(prof.full_name || prof.email);
      wrap.append(fb);
    }

    const textWrap = document.createElement('div');
    const name = document.createElement('div');
    name.className = 'table-strong';
    name.textContent = prof.full_name?.trim() || 'Unnamed User';
    const email = document.createElement('div');
    email.className = 'table-sub';
    email.textContent = prof.email || '—';
    textWrap.append(name, email);
    wrap.append(textWrap);
    tdUser.append(wrap);

    // Col 2: Saved Default Address
    const tdAddress = document.createElement('td');
    const addrText = document.createElement('div');
    addrText.className = prof.default_address ? 'table-address' : 'table-sub';
    addrText.textContent = prof.default_address?.trim() || 'Not saved yet';
    tdAddress.append(addrText);

    // Col 3: Role badge
    const tdRole = document.createElement('td');
    const rolePill = document.createElement('span');
    rolePill.className = prof.role === 'admin' ? 'role-pill role-admin' : 'role-pill role-customer';
    rolePill.textContent = prof.role === 'admin' ? 'Admin' : 'Customer';
    tdRole.append(rolePill);

    // Col 4: Order count
    const tdOrders = document.createElement('td');
    tdOrders.textContent = String(stats.orders);

    // Col 5: Favorites count
    const tdFavs = document.createElement('td');
    tdFavs.textContent = String(favCount);

    // Col 6: Total Spend
    const tdSpend = document.createElement('td');
    const spendStrong = document.createElement('strong');
    spendStrong.className = 'table-money';
    spendStrong.textContent = formatMoney(stats.spend);
    tdSpend.append(spendStrong);

    tr.append(tdUser, tdAddress, tdRole, tdOrders, tdFavs, tdSpend);
    customersTbody.append(tr);
  });
}

customerSearchInput.addEventListener('input', renderCustomersTable);

/* ---------- Data Loading ---------- */
async function loadDashboardData({ announce = false } = {}) {
  refreshBtn.disabled = true;
  try {
    const [ordersRes, profilesRes, favoritesRes, catalogRes] = await Promise.all([
      fetchAllOrdersAdmin(),
      fetchAllProfilesAdmin(),
      fetchAllFavoritesAdmin(),
      fetchLiveCatalog(),
    ]);

    if (ordersRes.error || profilesRes.error) {
      const msg = ordersRes.error?.message || profilesRes.error?.message || 'Failed to load admin data.';
      showToast(msg, 'error');
      return;
    }

    allOrders = ordersRes.data;
    allProfiles = profilesRes.data;
    allFavorites = favoritesRes.data || [];
    profileById = new Map(allProfiles.map(p => [p.id, p]));

    catalogFromDatabase = Boolean(catalogRes.fromDatabase);
    catalogMap = catalogRes.fromDatabase
      ? buildCatalogFromRows(catalogRes.restaurants, catalogRes.menuItems)
      : cloneDefaultRestaurants();
    pendingPriceEdits.clear();

    renderKPIs();
    renderOrdersTable();
    renderDeliveryFeesGrid();
    renderMenuRestaurantFilters();
    renderMenuTable();
    renderAnalytics();
    renderCustomersTable();

    if (announce) {
      showToast('Dashboard data refreshed.', 'info');
    }
  } finally {
    refreshBtn.disabled = false;
  }
}

refreshBtn.addEventListener('click', () => loadDashboardData({ announce: true }));

/* ---------- Bootstrap & Access Guard ---------- */
async function verifyAdminAccess(session) {
  if (!isSupabaseConfigured) {
    renderNavUser(null);
    showDenied('Supabase is not configured yet. Add SUPABASE_URL and SUPABASE_ANON_KEY to js/config.js.');
    return;
  }

  if (!session?.user) {
    renderNavUser(null);
    showDenied('Please sign in with an authorized QuickBite admin Google account to continue.', {
      showGoogleLogin: true,
    });
    return;
  }

  const { data: profile, error } = await fetchUserProfile(session.user.id);
  renderNavUser(session.user, profile);

  if (error) {
    showDenied(`Could not verify your role (${error.message}). Make sure supabase/schema.sql has been applied.`);
    return;
  }

  if (!profile || profile.role !== 'admin') {
    showDenied(
      `Signed in as ${session.user.email}, which does not have admin permissions. Ask a QuickBite owner to promote your account.`
    );
    return;
  }

  loadingSection.classList.add('hidden');
  deniedSection.classList.add('hidden');
  dashboardSection.classList.remove('hidden');
  await loadDashboardData();
}

async function initAdmin() {
  showLoading();
  const { session } = await getSession();
  await verifyAdminAccess(session);

  onAuthStateChange((event, nextSession) => {
    if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
      verifyAdminAccess(nextSession);
    }
  });
}

initAdmin();
