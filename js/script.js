/* =========================================================
   QuickBite — script.js
   Intro cutscene, Google-only Supabase Auth, all 25 food
   assets showcased across restaurants & Explore the Menu,
   synced search/category filters, favorites & order bag.
   ========================================================= */

import {
  isSupabaseConfigured,
  signInWithGoogle,
  signOut,
  getSession,
  onAuthStateChange,
  fetchUserProfile,
  fetchUserFavorites,
  addUserFavorite,
  removeUserFavorite,
  createUserOrder,
  fetchUserOrders,
  cancelUserOrder,
  deleteUserCancelledOrder,
} from './supabase.js';

const CATEGORY_LABELS = {
  pizza: '🍕 Pizza',
  burgers: '🍔 Burgers',
  sushi: '🍣 Sushi',
  salads: '🥗 Salads',
  dessert: '🍰 Dessert',
};

/* ---------- Restaurant & 25-Dish Catalog (Everyday Philippine GrabFood/Foodpanda PHP pricing) ---------- */
const RESTAURANTS = {
  'nonnas-pizzeria': {
    name: "Nonna's Pizzeria",
    category: 'pizza',
    image: 'assets/pizza/pizza-5.jpg',
    cuisine: 'Pizza · Italian · 20–30 min',
    deliveryFee: 59,
    items: [
      {
        id: 'np-1',
        name: 'Pepperoni & Burrata Pesto Pie',
        desc: 'Wood-fired crust, creamy burrata, basil pesto & crisp pepperoni',
        price: 745,
        image: 'assets/pizza/pizza-5.jpg',
      },
      {
        id: 'np-2',
        name: 'Artisan Margherita Pie',
        desc: 'San Marzano tomato, melted mozzarella & fresh basil leaves',
        price: 580,
        image: 'assets/pizza/pizza-3.jpg',
      },
      {
        id: 'np-3',
        name: 'Cheesy BBQ Chicken Pizza',
        desc: 'Smoky glazed chicken, red onion & three-cheese blend',
        price: 695,
        image: 'assets/pizza/pizza-2.jpg',
      },
    ],
  },
  'burger-society': {
    name: 'Burger Society',
    category: 'burgers',
    image: 'assets/burger/burger-5.jpg',
    cuisine: 'Burgers · American · 15–25 min',
    deliveryFee: 49,
    items: [
      {
        id: 'bs-1',
        name: 'Classic Cheeseburger',
        desc: 'Flame-seared beef patty, aged cheddar, crisp lettuce & house sauce',
        price: 310,
        image: 'assets/burger/burger-5.jpg',
      },
      {
        id: 'bs-2',
        name: 'Crispy Chicken Burger',
        desc: 'Golden buttermilk chicken breast, slaw & tangy mayo on brioche',
        price: 285,
        image: 'assets/burger/burger-1.jpg',
      },
      {
        id: 'bs-3',
        name: 'Double Bacon Queso Stack',
        desc: 'Double smash beef, smoky bacon strips & melted queso drizzle',
        price: 415,
        image: 'assets/burger/burger-2.jpg',
      },
      {
        id: 'bs-4',
        name: 'Caramelized Onion Cheese Melt',
        desc: 'Smashed patty drenched in warm cheddar sauce & sweet onions',
        price: 355,
        image: 'assets/burger/burger-3.jpg',
      },
      {
        id: 'bs-5',
        name: 'Loaded Smokehouse Burger',
        desc: 'Stacked double beef, cheddar, charred red onion & smoky BBQ glaze',
        price: 385,
        image: 'assets/burger/burger-4.jpg',
      },
    ],
  },
  'sakura-sushi-bar': {
    name: 'Sakura Sushi Bar',
    category: 'sushi',
    image: 'assets/sushi/sushi-5.jpg',
    cuisine: 'Sushi · Japanese · 25–35 min',
    deliveryFee: 69,
    items: [
      {
        id: 'ss-1',
        name: 'Spicy Dragon Roll',
        desc: 'Shrimp tempura, avocado, spicy mayo drizzle & crisp tobiko',
        price: 420,
        image: 'assets/sushi/sushi-1.jpg',
      },
      {
        id: 'ss-2',
        name: 'Crispy Ebi Tempura Roll',
        desc: 'Golden prawn tempura roll with toasted sesame & soy glaze',
        price: 380,
        image: 'assets/sushi/sushi-2.jpg',
      },
      {
        id: 'ss-3',
        name: "Chef's Glazed Maki Boat",
        desc: 'Twelve-piece signature rolls with sweet unagi glaze & ginger',
        price: 850,
        image: 'assets/sushi/sushi-3.jpg',
      },
      {
        id: 'ss-4',
        name: 'Elegant Salmon Platter',
        desc: 'Fresh Atlantic salmon nigiri, sashimi & hand-rolled maki box',
        price: 740,
        image: 'assets/sushi/sushi-4.jpg',
      },
      {
        id: 'ss-5',
        name: 'Salmon Nigiri & Maki Duo',
        desc: 'Glossy hand-pressed salmon nigiri paired with avocado maki',
        price: 520,
        image: 'assets/sushi/sushi-5.jpg',
      },
    ],
  },
  'green-bowl-co': {
    name: 'Green Bowl Co.',
    category: 'salads',
    image: 'assets/salad/salad-3.jpg',
    cuisine: 'Salads · Healthy · 15–20 min',
    deliveryFee: 49,
    items: [
      {
        id: 'gb-1',
        name: 'Bacon & Egg Keto Bowl',
        desc: 'Smoky bacon, soft-boiled eggs, greens & creamy herb dressing',
        price: 395,
        image: 'assets/salad/salad-1.jpg',
      },
      {
        id: 'gb-2',
        name: 'Classic Chicken Caesar',
        desc: 'Baby romaine, shaved parmesan, herb croutons & Caesar dressing',
        price: 355,
        image: 'assets/salad/salad-2.jpg',
      },
      {
        id: 'gb-3',
        name: 'Protein Harvest Bowl',
        desc: 'Grilled chicken, jammy egg, sweet corn, tomatoes & crisp greens',
        price: 445,
        image: 'assets/salad/salad-3.jpg',
      },
      {
        id: 'gb-4',
        name: 'Rainbow Garden Crunch',
        desc: 'Bell peppers, cucumber, cherry tomatoes & lemon vinaigrette',
        price: 320,
        image: 'assets/salad/salad-4.jpg',
      },
    ],
  },
  'sweet-tooth-bakery': {
    name: 'Sweet Tooth Bakery',
    category: 'dessert',
    image: 'assets/sweets/sweets-3.jpg',
    cuisine: 'Dessert · Bakery · 20–30 min',
    deliveryFee: 59,
    items: [
      {
        id: 'st-1',
        name: 'Triple Chocolate Mousse Cup',
        desc: 'Layered Belgian chocolate mousse, sponge & cocoa shavings',
        price: 225,
        image: 'assets/sweets/sweets-1.jpg',
      },
      {
        id: 'st-2',
        name: 'Double Fudge Brownie Plate',
        desc: 'Warm dark fudge brownies with whipped cream & fresh strawberries',
        price: 245,
        image: 'assets/sweets/sweets-2.jpg',
      },
      {
        id: 'st-3',
        name: 'Fudge Brownie Sundae',
        desc: 'Warm chocolate brownie topped with vanilla ice cream & berries',
        price: 295,
        image: 'assets/sweets/sweets-3.jpg',
      },
      {
        id: 'st-4',
        name: 'Molten Berry Lava Cake',
        desc: 'Warm dark chocolate cake with liquid ganache & fresh berries',
        price: 335,
        image: 'assets/sweets/sweets-4.jpg',
      },
      {
        id: 'st-5',
        name: 'Caramel Flan de Queso',
        desc: 'Silky baked cream-cheese custard glazed in golden caramel',
        price: 195,
        image: 'assets/sweets/sweets-5.jpg',
      },
    ],
  },
  'slice-corner': {
    name: 'Slice Corner',
    category: 'pizza',
    image: 'assets/pizza/pizza-4.jpg',
    cuisine: 'Pizza · By the slice · 10–20 min',
    deliveryFee: 0,
    items: [
      {
        id: 'sc-1',
        name: 'Golden Classic Cheese Slice',
        desc: 'Bubbly oven-baked mozzarella over tangy marinara',
        price: 135,
        image: 'assets/pizza/pizza-1.jpg',
      },
      {
        id: 'sc-2',
        name: 'NY Pepperoni Slice',
        desc: 'Crisp foldable crust with charred cup pepperoni & mozzarella',
        price: 160,
        image: 'assets/pizza/pizza-4.jpg',
      },
      {
        id: 'sc-3',
        name: 'Supreme Cheese-Pull Slice',
        desc: 'Loaded artisan slice with melted provolone, herbs & veggies',
        price: 185,
        image: 'assets/pizza/pizza-6.jpg',
      },
    ],
  },
};

// Flatten all 25 dishes in balanced display order across categories
const ALL_DISHES = Object.entries(RESTAURANTS).flatMap(([restaurantId, restaurant]) =>
  restaurant.items.map(item => ({
    ...item,
    restaurantId,
    restaurantName: restaurant.name,
    category: restaurant.category,
  }))
);

/* ---------- Application State ---------- */
let currentUser = null;
let activeCategory = 'all';
let activeRestaurantId = null;
let lastFocusedElement = null;
let cart = []; // [{ itemId, restaurantId, restaurantName, name, price, image, deliveryFee, qty }]
let favorites = new Set();

/* ---------- DOM References ---------- */
const cutsceneEl = document.getElementById('intro-cutscene');
const cutsceneSkipBtn = document.getElementById('cutscene-skip');
const brandLogoBtn = document.getElementById('brand-logo-btn');

const authLoggedOutEl = document.getElementById('auth-logged-out');
const authLoggedInEl = document.getElementById('auth-logged-in');
const googleSigninBtn = document.getElementById('google-signin-btn');
const modalGoogleBtn = document.getElementById('modal-google-btn');
const logoutBtn = document.getElementById('logout-btn');
const greetingNameEl = document.getElementById('greeting-name');
const userAvatarImg = document.getElementById('user-avatar-img');
const userAvatarFallback = document.getElementById('user-avatar-fallback');
const userDisplayNameEl = document.getElementById('user-display-name');

const searchInput = document.getElementById('search-input');
const chips = document.querySelectorAll('.chip');
const cards = document.querySelectorAll('.resto-card');
const favButtons = document.querySelectorAll('.fav-btn');
const resultCountEl = document.getElementById('result-count');
const emptyStateEl = document.getElementById('empty-state');

const dishGridEl = document.getElementById('dish-grid');
const dishCountEl = document.getElementById('dish-count');
const dishEmptyStateEl = document.getElementById('dish-empty-state');

const cartBtn = document.getElementById('cart-btn');
const cartCountEl = document.getElementById('cart-count');
const adminNavLink = document.getElementById('admin-nav-link');
const ordersBtn = document.getElementById('orders-btn');
const promoCtaBtn = document.getElementById('promo-cta');

const authModal = document.getElementById('auth-modal');
const authModalTitle = document.getElementById('auth-modal-title');
const authModalDesc = document.getElementById('auth-modal-desc');

const menuModal = document.getElementById('menu-modal');
const menuModalThumb = document.getElementById('menu-modal-thumb');
const menuModalTitle = document.getElementById('menu-modal-title');
const menuModalMeta = document.getElementById('menu-modal-meta');
const menuItemsList = document.getElementById('menu-items-list');
const menuGiftHint = document.getElementById('menu-gift-hint');
const menuViewBagBtn = document.getElementById('menu-view-bag-btn');

const cartModal = document.getElementById('cart-modal');
const cartItemsList = document.getElementById('cart-items-list');
const cartGiftBanner = document.getElementById('cart-gift-banner');
const checkoutDetailsEl = document.getElementById('checkout-details');
const deliveryAddressInput = document.getElementById('delivery-address');
const deliveryAddressError = document.getElementById('delivery-address-error');
const orderNotesInput = document.getElementById('order-notes');
const cartSummaryEl = document.getElementById('cart-summary');
const cartSubtotalEl = document.getElementById('cart-subtotal');
const cartDeliveryEl = document.getElementById('cart-delivery');
const cartTotalEl = document.getElementById('cart-total');
const checkoutBtn = document.getElementById('checkout-btn');
const cancelOrderBtn = document.getElementById('cancel-order-btn');

const ordersModal = document.getElementById('orders-modal');
const ordersListEl = document.getElementById('orders-list');
const ordersRefreshBtn = document.getElementById('orders-refresh-btn');

/* ---------- Intro Cutscene (~2.8s) ---------- */
let cutsceneFadeTimer = null;
let cutsceneHideTimer = null;

function isOAuthRedirectUrl() {
  const query = new URLSearchParams(window.location.search);
  const hash = window.location.hash || '';
  return (
    query.has('code') ||
    query.has('error') ||
    hash.includes('access_token=') ||
    hash.includes('error=')
  );
}

function clearCutsceneTimers() {
  if (cutsceneFadeTimer) {
    clearTimeout(cutsceneFadeTimer);
    cutsceneFadeTimer = null;
  }
  if (cutsceneHideTimer) {
    clearTimeout(cutsceneHideTimer);
    cutsceneHideTimer = null;
  }
}

function dismissCutscene({ immediate = false } = {}) {
  clearCutsceneTimers();
  if (!cutsceneEl || cutsceneEl.classList.contains('hidden')) return;

  if (immediate) {
    cutsceneEl.classList.add('hidden');
    cutsceneEl.classList.remove('playing', 'fade-out');
    document.body.classList.remove('cutscene-lock');
    return;
  }

  cutsceneEl.classList.add('fade-out');
  cutsceneHideTimer = setTimeout(() => {
    cutsceneEl.classList.add('hidden');
    cutsceneEl.classList.remove('playing', 'fade-out');
    document.body.classList.remove('cutscene-lock');
  }, 420);
}

function playCutscene() {
  if (!cutsceneEl) return;
  clearCutsceneTimers();

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fadeStartMs = prefersReduced ? 900 : 2420;

  cutsceneEl.classList.remove('hidden', 'fade-out', 'playing');
  document.body.classList.add('cutscene-lock');

  // Force reflow so replaying restarts every CSS keyframe cleanly from 0ms
  void cutsceneEl.offsetWidth;
  cutsceneEl.classList.add('playing');

  cutsceneFadeTimer = setTimeout(() => {
    dismissCutscene({ immediate: false });
  }, fadeStartMs);
}

cutsceneSkipBtn.addEventListener('click', () => dismissCutscene({ immediate: false }));

brandLogoBtn.addEventListener('click', e => {
  e.preventDefault();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  playCutscene();
});

/* ---------- Helpers ---------- */
function formatMoney(amount) {
  return `₱${Number(amount || 0).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function getInitials(name) {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return parts.slice(0, 2).map(part => part[0].toUpperCase()).join('');
}

function nameFromEmail(email) {
  const raw = (email || '').split('@')[0].split(/[._\-\d]+/)[0] || 'Foodie';
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

// Toast notification: type = '' (success) | 'info' | 'error'
function showToast(message, type = '') {
  document.querySelectorAll('.toast').forEach(el => el.remove());

  const toast = document.createElement('div');
  toast.className = `toast ${type}`.trim();
  toast.setAttribute('role', 'status');

  const icon = document.createElement('i');
  if (type === 'error') {
    icon.className = 'fa fa-exclamation-circle';
  } else if (type === 'info') {
    icon.className = 'fa fa-info-circle';
  } else {
    icon.className = 'fa fa-check-circle';
  }

  const text = document.createElement('span');
  text.textContent = message;

  toast.append(icon, text);
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3400);
}

/* ---------- Modal Management ---------- */
function openModal(modalEl) {
  lastFocusedElement = document.activeElement;
  modalEl.classList.remove('hidden');
  const firstFocusable = modalEl.querySelector('button, [href], input');
  if (firstFocusable) firstFocusable.focus();
}

function closeModal(modalEl) {
  if (!modalEl || modalEl.classList.contains('hidden')) return;
  modalEl.classList.add('hidden');
  if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
    lastFocusedElement.focus();
  }
}

function closeAllModals() {
  [authModal, menuModal, cartModal, ordersModal].forEach(m => m.classList.add('hidden'));
}

document.querySelectorAll('[data-close-modal]').forEach(btn => {
  btn.addEventListener('click', () => {
    const targetId = btn.getAttribute('data-close-modal');
    closeModal(document.getElementById(targetId));
  });
});

[authModal, menuModal, cartModal, ordersModal].forEach(modalEl => {
  modalEl.addEventListener('click', e => {
    if (e.target === modalEl) closeModal(modalEl);
  });
});

document.addEventListener('keydown', e => {
  if (!cutsceneEl.classList.contains('hidden') && e.key === 'Escape') {
    dismissCutscene({ immediate: false });
    return;
  }

  // Check topmost modal first (authModal sits above menuModal/cartModal/ordersModal)
  const openDialog = [authModal, ordersModal, cartModal, menuModal].find(
    m => !m.classList.contains('hidden')
  );
  if (!openDialog) return;

  if (e.key === 'Escape') {
    closeModal(openDialog);
  } else if (e.key === 'Tab') {
    const focusable = openDialog.querySelectorAll('button:not(:disabled), [href], input');
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
});

/* ---------- Auth UI & Gate ---------- */
function buildUserViewModel(authUser, profileRow = null) {
  const meta = authUser.user_metadata || {};
  const fullName =
    profileRow?.full_name?.trim() ||
    meta.full_name?.trim() ||
    meta.name?.trim() ||
    nameFromEmail(authUser.email);

  const firstName = fullName.split(/\s+/)[0] || 'there';
  const avatarUrl =
    profileRow?.avatar_url?.trim() ||
    meta.avatar_url?.trim() ||
    meta.picture?.trim() ||
    '';

  return {
    id: authUser.id,
    email: profileRow?.email || authUser.email || '',
    fullName,
    firstName,
    avatarUrl,
    role: profileRow?.role || 'customer',
  };
}

function renderAuthUI(userModel) {
  currentUser = userModel;

  if (!userModel) {
    authLoggedOutEl.classList.remove('hidden');
    authLoggedInEl.classList.add('hidden');
    adminNavLink.classList.add('hidden');
    greetingNameEl.textContent = 'there';
    userDisplayNameEl.textContent = '';
    userAvatarImg.src = '';
    userAvatarImg.classList.add('hidden');
    userAvatarFallback.textContent = '?';
    userAvatarFallback.classList.remove('hidden');
    favorites = new Set();
    renderFavoritesUI();
    renderDishGrid();
    return;
  }

  authLoggedOutEl.classList.add('hidden');
  authLoggedInEl.classList.remove('hidden');
  adminNavLink.classList.toggle('hidden', userModel.role !== 'admin');
  greetingNameEl.textContent = userModel.firstName;
  userDisplayNameEl.textContent = userModel.fullName;
  userAvatarFallback.textContent = getInitials(userModel.fullName);

  if (userModel.avatarUrl) {
    userAvatarImg.src = userModel.avatarUrl;
    userAvatarImg.alt = `${userModel.fullName}'s avatar`;
    userAvatarImg.classList.remove('hidden');
    userAvatarFallback.classList.add('hidden');
  } else {
    userAvatarImg.classList.add('hidden');
    userAvatarFallback.classList.remove('hidden');
  }

  loadFavoritesCache(userModel.id);
  renderFavoritesUI();
  renderDishGrid();
}

userAvatarImg.addEventListener('error', () => {
  userAvatarImg.classList.add('hidden');
  userAvatarFallback.classList.remove('hidden');
});

function promptGoogleSignIn(title, description) {
  authModalTitle.textContent = title;
  authModalDesc.textContent = description;
  openModal(authModal);
}

/**
 * Protects order/account actions behind Google authentication
 * while allowing logged-out visitors to browse freely.
 */
function requireAuth(title, description, onAuthorized) {
  if (currentUser) {
    onAuthorized();
    return;
  }
  promptGoogleSignIn(title, description);
}

async function handleGoogleSignIn(triggerButton) {
  if (!isSupabaseConfigured) {
    showToast(
      'Configure SUPABASE_URL and SUPABASE_ANON_KEY in js/config.js (or Netlify env vars) to enable Google sign-in.',
      'info'
    );
    return;
  }

  if (triggerButton) triggerButton.disabled = true;

  try {
    const { error } = await signInWithGoogle();
    if (error) {
      showToast(error.message || 'Could not start Google sign-in.', 'error');
      if (triggerButton) triggerButton.disabled = false;
    }
    // On success, the browser redirects to Google OAuth and returns to window.location.origin.
  } catch (err) {
    showToast(err?.message || 'Unexpected error starting Google sign-in.', 'error');
    if (triggerButton) triggerButton.disabled = false;
  }
}

googleSigninBtn.addEventListener('click', () => handleGoogleSignIn(googleSigninBtn));
modalGoogleBtn.addEventListener('click', () => handleGoogleSignIn(modalGoogleBtn));

logoutBtn.addEventListener('click', async () => {
  logoutBtn.disabled = true;
  try {
    const { error } = await signOut();
    if (error) {
      showToast(error.message || 'Failed to sign out.', 'error');
      return;
    }
    cart = [];
    updateCartBadge();
    closeAllModals();
    renderAuthUI(null);
    showToast('You have been signed out.', 'info');
  } finally {
    logoutBtn.disabled = false;
  }
});

/* ---------- Favorites (Auth-gated & persisted in Supabase public.favorites) ---------- */
function favoritesKey(userId) {
  return `quickbite:favorites:${userId}`;
}

function loadFavoritesCache(userId) {
  try {
    const stored = JSON.parse(localStorage.getItem(favoritesKey(userId)) || '[]');
    favorites = new Set(Array.isArray(stored) ? stored : []);
  } catch {
    favorites = new Set();
  }
}

function saveFavoritesCache(userId) {
  try {
    localStorage.setItem(favoritesKey(userId), JSON.stringify([...favorites]));
  } catch {
    // Ignore storage quota issues in private browsing
  }
}

async function hydrateFavoritesFromSupabase(userId) {
  loadFavoritesCache(userId);
  renderFavoritesUI();

  const { data, error } = await fetchUserFavorites(userId);
  if (!error && Array.isArray(data) && currentUser?.id === userId) {
    favorites = new Set(data.map(row => row.restaurant_name));
    saveFavoritesCache(userId);
    renderFavoritesUI();
  }
}

function renderFavoritesUI() {
  favButtons.forEach(btn => {
    const name = btn.dataset.fav;
    const isFav = favorites.has(name);
    btn.classList.toggle('active', isFav);
    btn.setAttribute('aria-pressed', String(isFav));
    const icon = btn.querySelector('i');
    icon.className = isFav ? 'fa fa-heart' : 'fa fa-heart-o';
  });
}

favButtons.forEach(btn => {
  btn.addEventListener('click', e => {
    e.stopPropagation();
    const restaurantName = btn.dataset.fav;
    requireAuth(
      'Sign in to save favorites',
      `Sign in with Google to save ${restaurantName} to your favorites list.`,
      async () => {
        const userId = currentUser.id;
        const wasFav = favorites.has(restaurantName);

        // Optimistic UI update
        if (wasFav) {
          favorites.delete(restaurantName);
        } else {
          favorites.add(restaurantName);
        }
        renderFavoritesUI();

        const { error } = wasFav
          ? await removeUserFavorite(userId, restaurantName)
          : await addUserFavorite(userId, restaurantName);

        if (error) {
          // Revert UI on DB error
          if (wasFav) {
            favorites.add(restaurantName);
          } else {
            favorites.delete(restaurantName);
          }
          renderFavoritesUI();
          showToast(error.message || 'Could not update favorites.', 'error');
          return;
        }

        saveFavoritesCache(userId);
        showToast(
          wasFav
            ? `Removed ${restaurantName} from favorites.`
            : `Saved ${restaurantName} to favorites.`,
          wasFav ? 'info' : ''
        );
      }
    );
  });
});

/* ---------- Restaurant Card Mini Preview Hover Swap ---------- */
cards.forEach(card => {
  const coverImg = card.querySelector('.resto-cover > img');
  const thumbs = card.querySelectorAll('.resto-preview-strip img');
  if (!coverImg || thumbs.length === 0) return;

  const defaultSrc = coverImg.getAttribute('src');
  const defaultAlt = coverImg.getAttribute('alt');

  thumbs.forEach(thumb => {
    thumb.addEventListener('mouseenter', () => {
      coverImg.src = thumb.getAttribute('src');
      coverImg.alt = thumb.getAttribute('alt') || defaultAlt;
    });
  });

  card.addEventListener('mouseleave', () => {
    coverImg.src = defaultSrc;
    coverImg.alt = defaultAlt;
  });
});

/* ---------- Explore the Menu: All 25 Featured Dishes ---------- */
function buildQtyControls(restaurantId, item) {
  const controls = document.createElement('div');
  controls.className = 'qty-controls';
  const qty = currentUser ? getItemQty(item.id) : 0;

  if (qty === 0) {
    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'qty-btn add-btn';
    addBtn.textContent = '+ Add';
    addBtn.setAttribute('aria-label', `Add ${item.name} to bag`);
    addBtn.addEventListener('click', e => {
      e.stopPropagation();
      requireAuth(
        'Sign in to add to your bag',
        `Sign in with Google to add ${item.name} to your QuickBite bag.`,
        () => {
          adjustCartItem(restaurantId, item, 1);
          showToast(`Added ${item.name} to your bag.`);
        }
      );
    });
    controls.append(addBtn);
  } else {
    const decBtn = document.createElement('button');
    decBtn.type = 'button';
    decBtn.className = 'qty-btn';
    decBtn.setAttribute('aria-label', `Decrease quantity of ${item.name}`);
    decBtn.textContent = '−';
    decBtn.addEventListener('click', e => {
      e.stopPropagation();
      adjustCartItem(restaurantId, item, -1);
    });

    const qtyText = document.createElement('span');
    qtyText.className = 'qty-value';
    qtyText.textContent = String(qty);

    const incBtn = document.createElement('button');
    incBtn.type = 'button';
    incBtn.className = 'qty-btn';
    incBtn.setAttribute('aria-label', `Increase quantity of ${item.name}`);
    incBtn.textContent = '+';
    incBtn.addEventListener('click', e => {
      e.stopPropagation();
      adjustCartItem(restaurantId, item, 1);
    });

    controls.append(decBtn, qtyText, incBtn);
  }

  return controls;
}

function renderDishGrid() {
  const query = searchInput.value.trim().toLowerCase();
  dishGridEl.innerHTML = '';
  let visibleDishes = 0;

  ALL_DISHES.forEach(dish => {
    const matchesCategory = activeCategory === 'all' || dish.category === activeCategory;
    const matchesSearch =
      !query ||
      dish.name.toLowerCase().includes(query) ||
      dish.desc.toLowerCase().includes(query) ||
      dish.restaurantName.toLowerCase().includes(query) ||
      dish.category.toLowerCase().includes(query);

    if (!matchesCategory || !matchesSearch) return;
    visibleDishes++;

    const card = document.createElement('article');
    card.className = 'dish-card';
    card.dataset.category = dish.category;
    card.dataset.restaurantId = dish.restaurantId;
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');

    const media = document.createElement('div');
    media.className = 'dish-media';
    const img = document.createElement('img');
    img.src = encodeURI(dish.image);
    img.alt = `${dish.name} from ${dish.restaurantName}`;
    img.loading = 'lazy';

    const badge = document.createElement('span');
    badge.className = 'dish-badge';
    badge.textContent = CATEGORY_LABELS[dish.category] || dish.category;
    media.append(img, badge);

    const body = document.createElement('div');
    body.className = 'dish-body';

    const title = document.createElement('h3');
    title.className = 'dish-title';
    title.textContent = dish.name;

    const resto = document.createElement('p');
    resto.className = 'dish-resto';
    resto.textContent = dish.restaurantName;

    const desc = document.createElement('p');
    desc.className = 'dish-desc';
    desc.textContent = dish.desc;

    const footer = document.createElement('div');
    footer.className = 'dish-footer';

    const price = document.createElement('span');
    price.className = 'dish-price';
    price.textContent = formatMoney(dish.price);

    footer.append(price, buildQtyControls(dish.restaurantId, dish));
    body.append(title, resto, desc, footer);
    card.append(media, body);

    const openDishRestaurant = () => {
      renderMenuModal(dish.restaurantId);
      openModal(menuModal);
    };

    card.addEventListener('click', openDishRestaurant);
    card.addEventListener('keydown', e => {
      if (e.target.closest('button')) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openDishRestaurant();
      }
    });

    dishGridEl.append(card);
  });

  dishCountEl.textContent = `${visibleDishes} dish${visibleDishes === 1 ? '' : 'es'}`;
  dishEmptyStateEl.classList.toggle('hidden', visibleDishes > 0);
}

/* ---------- Synced Search & Category Filters (Public browsing) ---------- */
function applyFilters() {
  const query = searchInput.value.trim().toLowerCase();
  let visibleRestaurants = 0;

  cards.forEach(card => {
    const restaurant = RESTAURANTS[card.dataset.id];
    const matchesCategory = activeCategory === 'all' || card.dataset.category === activeCategory;
    const matchesRestaurantText =
      !query ||
      card.dataset.name.toLowerCase().includes(query) ||
      (restaurant?.cuisine.toLowerCase().includes(query) ?? false) ||
      (restaurant?.items.some(
        item =>
          item.name.toLowerCase().includes(query) ||
          item.desc.toLowerCase().includes(query)
      ) ?? false);

    const show = matchesCategory && matchesRestaurantText;
    card.classList.toggle('hidden', !show);
    if (show) visibleRestaurants++;
  });

  resultCountEl.textContent = `${visibleRestaurants} restaurant${visibleRestaurants === 1 ? '' : 's'}`;
  emptyStateEl.classList.toggle('hidden', visibleRestaurants > 0);

  renderDishGrid();
}

chips.forEach(chip => {
  chip.addEventListener('click', () => {
    activeCategory = chip.dataset.category;
    chips.forEach(c => c.classList.toggle('active', c === chip));
    applyFilters();
  });
});

searchInput.addEventListener('input', applyFilters);

/* ---------- Cart & Menu Modal (Open browsing, auth-gated actions) ---------- */
function getCartItemCount() {
  return cart.reduce((sum, entry) => sum + entry.qty, 0);
}

function getItemQty(itemId) {
  return cart.find(entry => entry.itemId === itemId)?.qty || 0;
}

function updateCartBadge() {
  const totalQty = getCartItemCount();
  cartCountEl.textContent = String(totalQty);
  cartCountEl.classList.toggle('hidden', totalQty === 0);

  if (totalQty >= 4) {
    menuGiftHint.textContent = '🎁 Free treat unlocked on your order!';
  } else {
    const remaining = 4 - totalQty;
    menuGiftHint.textContent = `Add ${remaining} more item${remaining === 1 ? '' : 's'} for a free treat 🎁`;
  }
}

function adjustCartItem(restaurantId, item, delta) {
  const restaurant = RESTAURANTS[restaurantId];
  const existing = cart.find(entry => entry.itemId === item.id);

  if (existing) {
    existing.qty += delta;
    if (existing.qty <= 0) {
      cart = cart.filter(entry => entry.itemId !== item.id);
    }
  } else if (delta > 0) {
    cart.push({
      itemId: item.id,
      restaurantId,
      restaurantName: restaurant.name,
      category: restaurant.category,
      name: item.name,
      price: item.price,
      image: item.image || restaurant.image,
      deliveryFee: restaurant.deliveryFee,
      qty: delta,
    });
  }

  updateCartBadge();
  renderDishGrid();
  if (activeRestaurantId && !menuModal.classList.contains('hidden')) {
    renderMenuModal(activeRestaurantId);
  }
  if (!cartModal.classList.contains('hidden')) {
    renderCartModal();
  }
}

function createThumbEl(imageSrc, altText) {
  const wrap = document.createElement('div');
  wrap.className = 'menu-item-thumb-wrap';
  const img = document.createElement('img');
  img.className = 'menu-item-thumb';
  img.src = encodeURI(imageSrc);
  img.alt = altText;
  img.loading = 'lazy';
  wrap.append(img);
  return wrap;
}

function renderMenuModal(restaurantId) {
  const restaurant = RESTAURANTS[restaurantId];
  if (!restaurant) return;

  activeRestaurantId = restaurantId;
  menuModalThumb.src = encodeURI(restaurant.image);
  menuModalThumb.alt = restaurant.name;
  menuModalTitle.textContent = restaurant.name;
  menuModalMeta.textContent = `${restaurant.cuisine} · ${
    restaurant.deliveryFee === 0 ? 'Free delivery' : `${formatMoney(restaurant.deliveryFee)} delivery`
  }`;

  menuItemsList.innerHTML = '';
  restaurant.items.forEach(item => {
    const row = document.createElement('div');
    row.className = 'menu-item';

    const main = document.createElement('div');
    main.className = 'menu-item-main';
    main.append(createThumbEl(item.image, item.name));

    const info = document.createElement('div');
    info.className = 'menu-item-info';
    const title = document.createElement('h3');
    title.textContent = item.name;
    const desc = document.createElement('p');
    desc.textContent = item.desc;
    const price = document.createElement('span');
    price.className = 'menu-item-price';
    price.textContent = formatMoney(item.price);
    info.append(title, desc, price);
    main.append(info);

    row.append(main, buildQtyControls(restaurantId, item));
    menuItemsList.append(row);
  });

  updateCartBadge();
}

function renderCartModal() {
  cartItemsList.innerHTML = '';

  if (cart.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'cart-empty';
    empty.textContent = 'Your bag is empty. Pick a restaurant or dish to start building your order!';
    cartItemsList.append(empty);
    cartGiftBanner.classList.add('hidden');
    checkoutDetailsEl.classList.add('hidden');
    cartSummaryEl.classList.add('hidden');
    cancelOrderBtn.classList.add('hidden');
    checkoutBtn.disabled = true;
    return;
  }

  let subtotal = 0;
  let delivery = 0;
  const seenRestaurants = new Set();

  cart.forEach(entry => {
    subtotal += entry.price * entry.qty;
    if (!seenRestaurants.has(entry.restaurantId)) {
      seenRestaurants.add(entry.restaurantId);
      delivery += entry.deliveryFee;
    }

    const row = document.createElement('div');
    row.className = 'menu-item';

    const main = document.createElement('div');
    main.className = 'menu-item-main';
    main.append(createThumbEl(entry.image, entry.name));

    const info = document.createElement('div');
    info.className = 'menu-item-info';
    const title = document.createElement('h3');
    title.textContent = entry.name;
    const desc = document.createElement('p');
    desc.textContent = entry.restaurantName;
    const price = document.createElement('span');
    price.className = 'menu-item-price';
    price.textContent = formatMoney(entry.price * entry.qty);
    info.append(title, desc, price);
    main.append(info);

    const controls = document.createElement('div');
    controls.className = 'qty-controls';

    const decBtn = document.createElement('button');
    decBtn.type = 'button';
    decBtn.className = 'qty-btn';
    decBtn.setAttribute('aria-label', `Remove one ${entry.name}`);
    decBtn.textContent = '−';
    decBtn.addEventListener('click', () =>
      adjustCartItem(
        entry.restaurantId,
        { id: entry.itemId, name: entry.name, price: entry.price, image: entry.image },
        -1
      )
    );

    const qtyText = document.createElement('span');
    qtyText.className = 'qty-value';
    qtyText.textContent = String(entry.qty);

    const incBtn = document.createElement('button');
    incBtn.type = 'button';
    incBtn.className = 'qty-btn';
    incBtn.setAttribute('aria-label', `Add one ${entry.name}`);
    incBtn.textContent = '+';
    incBtn.addEventListener('click', () =>
      adjustCartItem(
        entry.restaurantId,
        { id: entry.itemId, name: entry.name, price: entry.price, image: entry.image },
        1
      )
    );

    controls.append(decBtn, qtyText, incBtn);
    row.append(main, controls);
    cartItemsList.append(row);
  });

  const totalQty = getCartItemCount();
  cartGiftBanner.classList.toggle('hidden', totalQty < 4);
  checkoutDetailsEl.classList.remove('hidden');
  if (currentUser && !deliveryAddressInput.value.trim()) {
    try {
      const savedAddr = localStorage.getItem(`quickbite:address:${currentUser.id}`);
      if (savedAddr) deliveryAddressInput.value = savedAddr;
    } catch {
      // Ignore storage restrictions
    }
  }
  deliveryAddressError.classList.add('hidden');
  deliveryAddressInput.classList.remove('input-error');
  cartSubtotalEl.textContent = formatMoney(subtotal);
  cartDeliveryEl.textContent = delivery === 0 ? 'Free' : formatMoney(delivery);
  cartTotalEl.textContent = formatMoney(subtotal + delivery);
  cartSummaryEl.classList.remove('hidden');
  cancelOrderBtn.classList.remove('hidden');
  checkoutBtn.disabled = false;
}

// Public browsing: Opening any restaurant menu modal works while logged out too!
cards.forEach(card => {
  const openRestaurant = () => {
    renderMenuModal(card.dataset.id);
    openModal(menuModal);
  };

  card.addEventListener('click', openRestaurant);
  card.addEventListener('keydown', e => {
    if (e.target.closest('.fav-btn')) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openRestaurant();
    }
  });
});

// Protected action: Viewing the bag / checkout
cartBtn.addEventListener('click', () => {
  requireAuth(
    'Sign in to view your bag',
    'Sign in with Google to manage your QuickBite bag and complete checkout.',
    () => {
      renderCartModal();
      openModal(cartModal);
    }
  );
});

menuViewBagBtn.addEventListener('click', () => {
  requireAuth(
    'Sign in to view your bag',
    'Sign in with Google to review your QuickBite bag and complete checkout.',
    () => {
      closeModal(menuModal);
      renderCartModal();
      openModal(cartModal);
    }
  );
});

// Protected action: Promo CTA ("Start an order")
promoCtaBtn.addEventListener('click', () => {
  requireAuth(
    'Sign in to start an order',
    'Sign in with Google to start an order of 4+ items and unlock a free treat.',
    () => {
      renderMenuModal('nonnas-pizzeria');
      openModal(menuModal);
    }
  );
});

// Protected action: Placing an order (persisted to Supabase public.orders)
function calculateCartTotals() {
  let subtotal = 0;
  let deliveryFee = 0;
  const seenRestaurants = new Set();

  cart.forEach(entry => {
    subtotal += entry.price * entry.qty;
    if (!seenRestaurants.has(entry.restaurantId)) {
      seenRestaurants.add(entry.restaurantId);
      deliveryFee += entry.deliveryFee;
    }
  });

  const itemCount = getCartItemCount();
  return {
    itemCount,
    subtotal,
    deliveryFee,
    total: subtotal + deliveryFee,
    freeGift: itemCount >= 4,
  };
}

deliveryAddressInput.addEventListener('input', () => {
  if (deliveryAddressInput.value.trim()) {
    deliveryAddressError.classList.add('hidden');
    deliveryAddressInput.classList.remove('input-error');
  }
});

cancelOrderBtn.addEventListener('click', () => {
  if (cart.length === 0) {
    closeModal(cartModal);
    return;
  }
  cart = [];
  orderNotesInput.value = '';
  deliveryAddressError.classList.add('hidden');
  deliveryAddressInput.classList.remove('input-error');
  updateCartBadge();
  renderDishGrid();
  closeModal(cartModal);
  showToast('Order cancelled and bag cleared.', 'info');
});

checkoutBtn.addEventListener('click', () => {
  requireAuth(
    'Sign in to place your order',
    'Sign in with Google to confirm and track your QuickBite delivery.',
    async () => {
      if (cart.length === 0) return;

      const deliveryAddress = deliveryAddressInput.value.trim();
      if (!deliveryAddress) {
        deliveryAddressError.classList.remove('hidden');
        deliveryAddressInput.classList.add('input-error');
        deliveryAddressInput.focus();
        return;
      }

      const orderNotes = orderNotesInput.value.trim();
      const selectedPayment =
        document.querySelector('input[name="payment-method"]:checked')?.value || 'Cash on Delivery';

      const totals = calculateCartTotals();
      const orderItems = cart.map(entry => ({
        item_id: entry.itemId,
        restaurant_id: entry.restaurantId,
        restaurant_name: entry.restaurantName,
        category: entry.category || RESTAURANTS[entry.restaurantId]?.category || 'other',
        name: entry.name,
        price: entry.price,
        qty: entry.qty,
        image: entry.image,
      }));

      checkoutBtn.disabled = true;
      checkoutBtn.textContent = 'Placing order…';

      try {
        const { error } = await createUserOrder({
          userId: currentUser.id,
          items: orderItems,
          itemCount: totals.itemCount,
          subtotal: totals.subtotal,
          deliveryFee: totals.deliveryFee,
          total: totals.total,
          freeGift: totals.freeGift,
          deliveryAddress,
          orderNotes,
          paymentMethod: selectedPayment,
        });

        if (error) {
          showToast(error.message || 'Could not save your order. Please try again.', 'error');
          checkoutBtn.disabled = false;
          checkoutBtn.textContent = 'Place Order';
          return;
        }

        try {
          localStorage.setItem(`quickbite:address:${currentUser.id}`, deliveryAddress);
        } catch {
          // Ignore storage restrictions
        }

        const giftNote = totals.freeGift ? ' (including your free gift!)' : '';
        cart = [];
        orderNotesInput.value = '';
        updateCartBadge();
        renderDishGrid();
        closeModal(cartModal);
        showToast(
          `Order placed for ${currentUser.firstName}! ${totals.itemCount} item${
            totals.itemCount === 1 ? '' : 's'
          } via ${selectedPayment}${giftNote}`
        );
      } finally {
        checkoutBtn.textContent = 'Place Order';
        checkoutBtn.disabled = cart.length === 0;
      }
    }
  );
});

/* ---------- My Orders Modal (Reads from Supabase public.orders + Live 4-Step Tracker) ---------- */
const ORDER_STEPS = [
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'out_for_delivery', label: 'Out for Delivery' },
  { key: 'delivered', label: 'Delivered' },
];

const STATUS_META = {
  confirmed: { label: 'Confirmed', icon: 'fa-check-circle', cls: 'status-confirmed' },
  preparing: { label: 'Preparing', icon: 'fa-cutlery', cls: 'status-preparing' },
  out_for_delivery: { label: 'Out for Delivery', icon: 'fa-motorcycle', cls: 'status-delivery' },
  delivered: { label: 'Delivered', icon: 'fa-flag-checkered', cls: 'status-delivered' },
  cancelled: { label: 'Cancelled', icon: 'fa-times-circle', cls: 'status-cancelled' },
};

function formatOrderDate(isoString) {
  if (!isoString) return '';
  try {
    return new Date(isoString).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return isoString;
  }
}

function buildOrderTracker(status) {
  if (status === 'cancelled') {
    const cancelled = document.createElement('div');
    cancelled.className = 'order-cancelled-banner';
    cancelled.innerHTML =
      '<i class="fa fa-times-circle" aria-hidden="true"></i><span>This order was cancelled.</span>';
    return cancelled;
  }

  const currentIndex = Math.max(
    0,
    ORDER_STEPS.findIndex(s => s.key === status)
  );

  const tracker = document.createElement('div');
  tracker.className = 'order-tracker';
  tracker.setAttribute('aria-label', `Order status: ${STATUS_META[status]?.label || status}`);

  ORDER_STEPS.forEach((step, idx) => {
    const stepEl = document.createElement('div');
    stepEl.className = 'tracker-step';
    if (idx < currentIndex) stepEl.classList.add('done');
    else if (idx === currentIndex) stepEl.classList.add('active');

    const dot = document.createElement('span');
    dot.className = 'tracker-dot';
    dot.innerHTML =
      idx <= currentIndex
        ? '<i class="fa fa-check" aria-hidden="true"></i>'
        : `<span>${idx + 1}</span>`;

    const label = document.createElement('span');
    label.className = 'tracker-label';
    label.textContent = step.label;

    stepEl.append(dot, label);
    tracker.append(stepEl);
  });

  return tracker;
}

function renderOrdersList(orders, errorMessage = '') {
  ordersListEl.innerHTML = '';

  if (errorMessage) {
    const err = document.createElement('p');
    err.className = 'cart-empty';
    err.textContent = errorMessage;
    ordersListEl.append(err);
    return;
  }

  if (!orders || orders.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'cart-empty';
    empty.textContent = 'No orders yet. Add dishes to your bag to place your first QuickBite order!';
    ordersListEl.append(empty);
    return;
  }

  orders.forEach(order => {
    const statusKey = order.status || 'confirmed';
    const meta = STATUS_META[statusKey] || STATUS_META.confirmed;

    const card = document.createElement('article');
    card.className = 'order-card';

    const head = document.createElement('div');
    head.className = 'order-card-head';

    const leftMeta = document.createElement('div');
    leftMeta.className = 'order-head-meta';
    const idTag = document.createElement('span');
    idTag.className = 'order-id-tag';
    idTag.textContent = `#${String(order.id || '').slice(0, 8).toUpperCase()}`;
    const dateEl = document.createElement('span');
    dateEl.className = 'order-date';
    dateEl.textContent = formatOrderDate(order.created_at);
    leftMeta.append(idTag, dateEl);

    const statusEl = document.createElement('span');
    statusEl.className = `order-status ${meta.cls}`;
    statusEl.innerHTML = `<i class="fa ${meta.icon}" aria-hidden="true"></i> `;
    statusEl.append(document.createTextNode(meta.label));
    head.append(leftMeta, statusEl);

    card.append(head, buildOrderTracker(statusKey));

    // Delivery & payment details
    if (order.delivery_address || order.payment_method || order.order_notes) {
      const details = document.createElement('div');
      details.className = 'order-delivery-meta';

      if (order.delivery_address) {
        const addr = document.createElement('p');
        addr.innerHTML = '<i class="fa fa-map-marker" aria-hidden="true"></i> ';
        addr.append(document.createTextNode(order.delivery_address));
        details.append(addr);
      }

      if (order.payment_method) {
        const pay = document.createElement('span');
        pay.className = 'order-payment-pill';
        pay.textContent = order.payment_method;
        details.append(pay);
      }

      if (order.order_notes) {
        const note = document.createElement('p');
        note.className = 'order-note-line';
        note.innerHTML = '<i class="fa fa-sticky-note-o" aria-hidden="true"></i> ';
        note.append(document.createTextNode(order.order_notes));
        details.append(note);
      }

      card.append(details);
    }

    const itemsWrap = document.createElement('div');
    itemsWrap.className = 'order-items-list';
    const orderItems = Array.isArray(order.items) ? order.items : [];
    orderItems.forEach(item => {
      const row = document.createElement('div');
      row.className = 'order-item-row';

      const left = document.createElement('div');
      left.className = 'order-item-left';
      if (item.image) {
        const thumb = document.createElement('img');
        thumb.className = 'order-item-thumb';
        thumb.src = encodeURI(item.image);
        thumb.alt = item.name || 'Dish';
        thumb.loading = 'lazy';
        left.append(thumb);
      }
      const name = document.createElement('span');
      name.className = 'order-item-name';
      name.textContent = `${item.qty || 1}× ${item.name || 'Item'}`;
      left.append(name);

      const linePrice = document.createElement('span');
      linePrice.className = 'order-item-price';
      linePrice.textContent = formatMoney(Number(item.price || 0) * Number(item.qty || 1));

      row.append(left, linePrice);
      itemsWrap.append(row);
    });

    card.append(itemsWrap);

    if (order.free_gift) {
      const giftTag = document.createElement('div');
      giftTag.className = 'order-gift-tag';
      giftTag.textContent = '🎁 Included free treat (4+ items)';
      card.append(giftTag);
    }

    const foot = document.createElement('div');
    foot.className = 'order-card-foot';
    const countText = document.createElement('span');
    const count = Number(order.item_count || orderItems.reduce((s, i) => s + Number(i.qty || 1), 0));
    countText.textContent = `${count} item${count === 1 ? '' : 's'} · Delivery ${
      Number(order.delivery_fee || 0) === 0 ? 'Free' : formatMoney(Number(order.delivery_fee))
    }`;
    const totalEl = document.createElement('span');
    totalEl.className = 'order-total-val';
    totalEl.textContent = formatMoney(Number(order.total || 0));
    foot.append(countText, totalEl);

    card.append(foot);

    // Allow cancelling while the order is still in 'confirmed' status
    if (statusKey === 'confirmed' && currentUser) {
      const cancelRow = document.createElement('div');
      cancelRow.className = 'order-cancel-row';
      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'btn-danger-outline btn-sm';
      cancelBtn.innerHTML = '<i class="fa fa-times-circle" aria-hidden="true"></i> Cancel Order';
      cancelBtn.addEventListener('click', async () => {
        cancelBtn.disabled = true;
        cancelBtn.textContent = 'Cancelling…';
        const { error } = await cancelUserOrder(order.id, currentUser.id);
        if (error) {
          showToast(
            error.message || 'Could not cancel this order. It may already be preparing.',
            'error'
          );
          cancelBtn.disabled = false;
          cancelBtn.innerHTML = '<i class="fa fa-times-circle" aria-hidden="true"></i> Cancel Order';
          return;
        }
        showToast(`Order #${String(order.id).slice(0, 8).toUpperCase()} cancelled.`, 'info');
        await loadMyOrders();
      });
      cancelRow.append(cancelBtn);
      card.append(cancelRow);
    }

    // Allow permanently deleting an order once it has been cancelled
    if (statusKey === 'cancelled' && currentUser) {
      const deleteRow = document.createElement('div');
      deleteRow.className = 'order-cancel-row';
      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'btn-danger-outline btn-sm';
      deleteBtn.innerHTML = '<i class="fa fa-trash-o" aria-hidden="true"></i> Delete Order';
      deleteBtn.addEventListener('click', async () => {
        deleteBtn.disabled = true;
        deleteBtn.textContent = 'Deleting…';
        const { deleted, error } = await deleteUserCancelledOrder(order.id, currentUser.id);
        if (error || !deleted) {
          showToast(error?.message || 'Could not delete this cancelled order.', 'error');
          deleteBtn.disabled = false;
          deleteBtn.innerHTML = '<i class="fa fa-trash-o" aria-hidden="true"></i> Delete Order';
          return;
        }
        card.remove();
        if (!ordersListEl.querySelector('.order-card')) {
          renderOrdersList([]);
        }
        showToast(`Order #${String(order.id).slice(0, 8).toUpperCase()} permanently deleted.`, 'info');
      });
      deleteRow.append(deleteBtn);
      card.append(deleteRow);
    }

    ordersListEl.append(card);
  });
}

async function loadMyOrders() {
  if (!currentUser) return;
  ordersListEl.innerHTML = '<p class="cart-empty">Loading your orders…</p>';
  const { data, error } = await fetchUserOrders(currentUser.id);
  if (error) {
    renderOrdersList([], error.message || 'Could not load your orders.');
    return;
  }
  renderOrdersList(data);
}

ordersBtn.addEventListener('click', () => {
  requireAuth(
    'Sign in to view your orders',
    'Sign in with Google to see your QuickBite order history.',
    () => {
      openModal(ordersModal);
      loadMyOrders();
    }
  );
});

ordersRefreshBtn.addEventListener('click', async () => {
  ordersRefreshBtn.disabled = true;
  await loadMyOrders();
  ordersRefreshBtn.disabled = false;
  showToast('Order statuses refreshed.', 'info');
});

/* ---------- Supabase Session Bootstrap & Listener ---------- */
function checkOAuthErrorInUrl() {
  const params = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const errorDesc = params.get('error_description') || hashParams.get('error_description');
  const errorCode = params.get('error') || hashParams.get('error');

  if (errorDesc || errorCode) {
    showToast(errorDesc || 'Google sign-in was cancelled or failed.', 'error');
    window.history.replaceState({}, document.title, window.location.pathname);
  }
}

let lastHydratedUserId = null;

async function syncSessionUser(session, { announceSignIn = false } = {}) {
  if (!session?.user) {
    lastHydratedUserId = null;
    renderAuthUI(null);
    return;
  }

  const isSameUser = lastHydratedUserId === session.user.id;

  // Render immediately from Google OAuth metadata so the UI responds without delay
  const initialModel = buildUserViewModel(session.user);
  renderAuthUI(initialModel);
  closeModal(authModal);

  if (announceSignIn) {
    showToast(`Welcome, ${initialModel.firstName}!`);
  }

  if (isSameUser) return;
  lastHydratedUserId = session.user.id;

  // Hydrate profile + favorites from Supabase (protected by RLS)
  const [{ data: profileRow }] = await Promise.all([
    fetchUserProfile(session.user.id),
    hydrateFavoritesFromSupabase(session.user.id),
  ]);
  if (profileRow && currentUser?.id === session.user.id) {
    renderAuthUI(buildUserViewModel(session.user, profileRow));
  }
}

async function initAuth() {
  const oauthReturn = isOAuthRedirectUrl();
  if (!oauthReturn) {
    playCutscene();
  }

  checkOAuthErrorInUrl();
  updateCartBadge();
  applyFilters();

  if (!isSupabaseConfigured) {
    renderAuthUI(null);
    return;
  }

  const isOAuthCallback =
    new URLSearchParams(window.location.search).has('code') ||
    window.location.hash.includes('access_token=');
  let welcomedThisLoad = false;

  onAuthStateChange((event, session) => {
    if (event === 'SIGNED_IN') {
      const shouldAnnounce = !welcomedThisLoad && (isOAuthCallback || !currentUser);
      if (shouldAnnounce) welcomedThisLoad = true;
      syncSessionUser(session, { announceSignIn: shouldAnnounce });
      if (isOAuthCallback) {
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    } else if (event === 'SIGNED_OUT') {
      cart = [];
      updateCartBadge();
      lastHydratedUserId = null;
      renderAuthUI(null);
    } else if (event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
      syncSessionUser(session);
    }
  });

  const { session, error } = await getSession();
  if (error) {
    showToast('Could not restore your session. Please sign in again.', 'error');
  }
  await syncSessionUser(session, {
    announceSignIn: isOAuthCallback && !welcomedThisLoad && Boolean(session?.user),
  });
  if (session?.user && isOAuthCallback) {
    welcomedThisLoad = true;
    window.history.replaceState({}, document.title, window.location.pathname);
  }
}

initAuth();
