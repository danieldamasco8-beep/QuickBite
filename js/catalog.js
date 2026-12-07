/* =========================================================
   QuickBite — catalog.js
   Shared fallback restaurant & 25-dish catalog plus helpers
   to merge live Supabase public.restaurants & public.menu_items.
   ========================================================= */

export const CATEGORY_LABELS = {
  pizza: '🍕 Pizza',
  burgers: '🍔 Burgers',
  sushi: '🍣 Sushi',
  salads: '🥗 Salads',
  dessert: '🍰 Dessert',
  other: '🍽️ Other',
};

export const DEFAULT_RESTAURANTS = {
  'nonnas-pizzeria': {
    id: 'nonnas-pizzeria',
    name: "Nonna's Pizzeria",
    category: 'pizza',
    image: 'assets/pizza/pizza-5.jpg',
    cuisine: 'Pizza · Italian',
    rating: 4.8,
    deliveryTime: '20–30 min',
    deliveryFee: 59,
    isActive: true,
    sortOrder: 1,
    items: [
      {
        id: 'np-1',
        name: 'Pepperoni & Burrata Pesto Pie',
        desc: 'Wood-fired crust, creamy burrata, basil pesto & crisp pepperoni',
        price: 745,
        defaultPrice: 745,
        image: 'assets/pizza/pizza-5.jpg',
        isAvailable: true,
        sortOrder: 1,
      },
      {
        id: 'np-2',
        name: 'Artisan Margherita Pie',
        desc: 'San Marzano tomato, melted mozzarella & fresh basil leaves',
        price: 580,
        defaultPrice: 580,
        image: 'assets/pizza/pizza-3.jpg',
        isAvailable: true,
        sortOrder: 2,
      },
      {
        id: 'np-3',
        name: 'Cheesy BBQ Chicken Pizza',
        desc: 'Smoky glazed chicken, red onion & three-cheese blend',
        price: 695,
        defaultPrice: 695,
        image: 'assets/pizza/pizza-2.jpg',
        isAvailable: true,
        sortOrder: 3,
      },
    ],
  },
  'burger-society': {
    id: 'burger-society',
    name: 'Burger Society',
    category: 'burgers',
    image: 'assets/burger/burger-5.jpg',
    cuisine: 'Burgers · American',
    rating: 4.6,
    deliveryTime: '15–25 min',
    deliveryFee: 49,
    isActive: true,
    sortOrder: 2,
    items: [
      {
        id: 'bs-1',
        name: 'Classic Cheeseburger',
        desc: 'Flame-seared beef patty, aged cheddar, crisp lettuce & house sauce',
        price: 310,
        defaultPrice: 310,
        image: 'assets/burger/burger-5.jpg',
        isAvailable: true,
        sortOrder: 4,
      },
      {
        id: 'bs-2',
        name: 'Crispy Chicken Burger',
        desc: 'Golden buttermilk chicken breast, slaw & tangy mayo on brioche',
        price: 285,
        defaultPrice: 285,
        image: 'assets/burger/burger-1.jpg',
        isAvailable: true,
        sortOrder: 5,
      },
      {
        id: 'bs-3',
        name: 'Double Bacon Queso Stack',
        desc: 'Double smash beef, smoky bacon strips & melted queso drizzle',
        price: 415,
        defaultPrice: 415,
        image: 'assets/burger/burger-2.jpg',
        isAvailable: true,
        sortOrder: 6,
      },
      {
        id: 'bs-4',
        name: 'Caramelized Onion Cheese Melt',
        desc: 'Smashed patty drenched in warm cheddar sauce & sweet onions',
        price: 355,
        defaultPrice: 355,
        image: 'assets/burger/burger-3.jpg',
        isAvailable: true,
        sortOrder: 7,
      },
      {
        id: 'bs-5',
        name: 'Loaded Smokehouse Burger',
        desc: 'Stacked double beef, cheddar, charred red onion & smoky BBQ glaze',
        price: 385,
        defaultPrice: 385,
        image: 'assets/burger/burger-4.jpg',
        isAvailable: true,
        sortOrder: 8,
      },
    ],
  },
  'sakura-sushi-bar': {
    id: 'sakura-sushi-bar',
    name: 'Sakura Sushi Bar',
    category: 'sushi',
    image: 'assets/sushi/sushi-5.jpg',
    cuisine: 'Sushi · Japanese',
    rating: 4.9,
    deliveryTime: '25–35 min',
    deliveryFee: 69,
    isActive: true,
    sortOrder: 3,
    items: [
      {
        id: 'ss-1',
        name: 'Spicy Dragon Roll',
        desc: 'Shrimp tempura, avocado, spicy mayo drizzle & crisp tobiko',
        price: 420,
        defaultPrice: 420,
        image: 'assets/sushi/sushi-1.jpg',
        isAvailable: true,
        sortOrder: 9,
      },
      {
        id: 'ss-2',
        name: 'Crispy Ebi Tempura Roll',
        desc: 'Golden prawn tempura roll with toasted sesame & soy glaze',
        price: 380,
        defaultPrice: 380,
        image: 'assets/sushi/sushi-2.jpg',
        isAvailable: true,
        sortOrder: 10,
      },
      {
        id: 'ss-3',
        name: "Chef's Glazed Maki Boat",
        desc: 'Twelve-piece signature rolls with sweet unagi glaze & ginger',
        price: 850,
        defaultPrice: 850,
        image: 'assets/sushi/sushi-3.jpg',
        isAvailable: true,
        sortOrder: 11,
      },
      {
        id: 'ss-4',
        name: 'Elegant Salmon Platter',
        desc: 'Fresh Atlantic salmon nigiri, sashimi & hand-rolled maki box',
        price: 740,
        defaultPrice: 740,
        image: 'assets/sushi/sushi-4.jpg',
        isAvailable: true,
        sortOrder: 12,
      },
      {
        id: 'ss-5',
        name: 'Salmon Nigiri & Maki Duo',
        desc: 'Glossy hand-pressed salmon nigiri paired with avocado maki',
        price: 520,
        defaultPrice: 520,
        image: 'assets/sushi/sushi-5.jpg',
        isAvailable: true,
        sortOrder: 13,
      },
    ],
  },
  'green-bowl-co': {
    id: 'green-bowl-co',
    name: 'Green Bowl Co.',
    category: 'salads',
    image: 'assets/salad/salad-3.jpg',
    cuisine: 'Salads · Healthy',
    rating: 4.5,
    deliveryTime: '15–20 min',
    deliveryFee: 49,
    isActive: true,
    sortOrder: 4,
    items: [
      {
        id: 'gb-1',
        name: 'Bacon & Egg Keto Bowl',
        desc: 'Smoky bacon, soft-boiled eggs, greens & creamy herb dressing',
        price: 395,
        defaultPrice: 395,
        image: 'assets/salad/salad-1.jpg',
        isAvailable: true,
        sortOrder: 14,
      },
      {
        id: 'gb-2',
        name: 'Classic Chicken Caesar',
        desc: 'Baby romaine, shaved parmesan, herb croutons & Caesar dressing',
        price: 355,
        defaultPrice: 355,
        image: 'assets/salad/salad-2.jpg',
        isAvailable: true,
        sortOrder: 15,
      },
      {
        id: 'gb-3',
        name: 'Protein Harvest Bowl',
        desc: 'Grilled chicken, jammy egg, sweet corn, tomatoes & crisp greens',
        price: 445,
        defaultPrice: 445,
        image: 'assets/salad/salad-3.jpg',
        isAvailable: true,
        sortOrder: 16,
      },
      {
        id: 'gb-4',
        name: 'Rainbow Garden Crunch',
        desc: 'Bell peppers, cucumber, cherry tomatoes & lemon vinaigrette',
        price: 320,
        defaultPrice: 320,
        image: 'assets/salad/salad-4.jpg',
        isAvailable: true,
        sortOrder: 17,
      },
    ],
  },
  'sweet-tooth-bakery': {
    id: 'sweet-tooth-bakery',
    name: 'Sweet Tooth Bakery',
    category: 'dessert',
    image: 'assets/sweets/sweets-3.jpg',
    cuisine: 'Dessert · Bakery',
    rating: 4.7,
    deliveryTime: '20–30 min',
    deliveryFee: 59,
    isActive: true,
    sortOrder: 5,
    items: [
      {
        id: 'st-1',
        name: 'Triple Chocolate Mousse Cup',
        desc: 'Layered Belgian chocolate mousse, sponge & cocoa shavings',
        price: 225,
        defaultPrice: 225,
        image: 'assets/sweets/sweets-1.jpg',
        isAvailable: true,
        sortOrder: 18,
      },
      {
        id: 'st-2',
        name: 'Double Fudge Brownie Plate',
        desc: 'Warm dark fudge brownies with whipped cream & fresh strawberries',
        price: 245,
        defaultPrice: 245,
        image: 'assets/sweets/sweets-2.jpg',
        isAvailable: true,
        sortOrder: 19,
      },
      {
        id: 'st-3',
        name: 'Fudge Brownie Sundae',
        desc: 'Warm chocolate brownie topped with vanilla ice cream & berries',
        price: 295,
        defaultPrice: 295,
        image: 'assets/sweets/sweets-3.jpg',
        isAvailable: true,
        sortOrder: 20,
      },
      {
        id: 'st-4',
        name: 'Molten Berry Lava Cake',
        desc: 'Warm dark chocolate cake with liquid ganache & fresh berries',
        price: 335,
        defaultPrice: 335,
        image: 'assets/sweets/sweets-4.jpg',
        isAvailable: true,
        sortOrder: 21,
      },
      {
        id: 'st-5',
        name: 'Caramel Flan de Queso',
        desc: 'Silky baked cream-cheese custard glazed in golden caramel',
        price: 195,
        defaultPrice: 195,
        image: 'assets/sweets/sweets-5.jpg',
        isAvailable: true,
        sortOrder: 22,
      },
    ],
  },
  'slice-corner': {
    id: 'slice-corner',
    name: 'Slice Corner',
    category: 'pizza',
    image: 'assets/pizza/pizza-4.jpg',
    cuisine: 'Pizza · By the slice',
    rating: 4.4,
    deliveryTime: '10–20 min',
    deliveryFee: 0,
    isActive: true,
    sortOrder: 6,
    items: [
      {
        id: 'sc-1',
        name: 'Golden Classic Cheese Slice',
        desc: 'Bubbly oven-baked mozzarella over tangy marinara',
        price: 135,
        defaultPrice: 135,
        image: 'assets/pizza/pizza-1.jpg',
        isAvailable: true,
        sortOrder: 23,
      },
      {
        id: 'sc-2',
        name: 'NY Pepperoni Slice',
        desc: 'Crisp foldable crust with charred cup pepperoni & mozzarella',
        price: 160,
        defaultPrice: 160,
        image: 'assets/pizza/pizza-4.jpg',
        isAvailable: true,
        sortOrder: 24,
      },
      {
        id: 'sc-3',
        name: 'Supreme Cheese-Pull Slice',
        desc: 'Loaded artisan slice with melted provolone, herbs & veggies',
        price: 185,
        defaultPrice: 185,
        image: 'assets/pizza/pizza-6.jpg',
        isAvailable: true,
        sortOrder: 25,
      },
    ],
  },
};

export function cloneDefaultRestaurants() {
  const copy = {};
  for (const [id, resto] of Object.entries(DEFAULT_RESTAURANTS)) {
    copy[id] = {
      ...resto,
      items: resto.items.map(item => ({ ...item })),
    };
  }
  return copy;
}

/**
 * Maps Supabase public.restaurants & public.menu_items rows into the storefront dictionary shape.
 */
export function buildCatalogFromRows(restaurantRows = [], menuItemRows = []) {
  if (!Array.isArray(restaurantRows) || restaurantRows.length === 0) {
    return cloneDefaultRestaurants();
  }

  const restaurants = {};
  const sortedRestos = [...restaurantRows].sort(
    (a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0)
  );

  for (const row of sortedRestos) {
    const fallback = DEFAULT_RESTAURANTS[row.id];
    restaurants[row.id] = {
      id: row.id,
      name: row.name,
      category: row.category || fallback?.category || 'pizza',
      image: row.cover_image || fallback?.image || '',
      cuisine: row.cuisine || fallback?.cuisine || '',
      rating: Number(row.rating ?? fallback?.rating ?? 4.5),
      deliveryTime: row.delivery_time || fallback?.deliveryTime || '20–30 min',
      deliveryFee: Number(row.delivery_fee ?? fallback?.deliveryFee ?? 0),
      isActive: row.is_active !== false,
      sortOrder: Number(row.sort_order ?? fallback?.sortOrder ?? 0),
      items: [],
    };
  }

  const sortedItems = [...menuItemRows].sort(
    (a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0)
  );

  for (const row of sortedItems) {
    const parent = restaurants[row.restaurant_id];
    if (!parent) continue;
    parent.items.push({
      id: row.id,
      restaurantId: row.restaurant_id,
      name: row.name,
      desc: row.description ?? '',
      price: Number(row.price ?? 0),
      defaultPrice: Number(row.default_price ?? row.price ?? 0),
      image: row.image_url || parent.image,
      isAvailable: row.is_available !== false,
      sortOrder: Number(row.sort_order ?? 0),
      updatedAt: row.updated_at || null,
    });
  }

  return restaurants;
}

export function flattenDishes(restaurantsMap) {
  return Object.entries(restaurantsMap).flatMap(([restaurantId, restaurant]) =>
    (restaurant.items || []).map(item => ({
      ...item,
      restaurantId,
      restaurantName: restaurant.name,
      category: restaurant.category,
      deliveryFee: restaurant.deliveryFee,
    }))
  );
}

export function restaurantNameToId(name) {
  const target = String(name || '').trim().toLowerCase();
  for (const [id, resto] of Object.entries(DEFAULT_RESTAURANTS)) {
    if (resto.name.toLowerCase() === target) return id;
  }
  return '';
}
