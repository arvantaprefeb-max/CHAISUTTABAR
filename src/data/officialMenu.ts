import type { Category, MenuItem, MusicTrack, Offer, SiteSettings } from '../types/menu';

export const HERO_IMAGE = '/src/assets/images/hero_chai_cafe_1798356297862.jpg';
export const IMG_CHAI = '/src/assets/images/cat_chai_beverages_1798356298260.jpg';
export const IMG_MAGGI = '/src/assets/images/cat_maggi_noodles_1798356299382.jpg';
export const IMG_MOMOS = '/src/assets/images/cat_momos_bites_1798356298876.jpg';
export const IMG_PIZZA = '/src/assets/images/cat_pizza_pasta_1798356299510.jpg';
export const IMG_COFFEE = '/src/assets/images/cat_coffee_shakes_1798356301137.jpg';

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  cafeName: 'CHAI SUTTA BAR',
  tagline: 'GOOD FOOD. GREAT CONVERSATIONS. BEAUTIFUL MOMENTS.',
  welcomeHeading: 'CHAI SUTTA BAR',
  welcomeSubtext: 'Grab a table, unwind with a hot kulhad of chai, and share something delicious with good company.',
  heroImageUrl: HERO_IMAGE,
  todaySpecialTitle: 'CSB Special Butter Cheese Kulhad Maggi',
  todaySpecialDescription: 'Served piping hot in a terracotta kulhad with melted butter, cheese, and house masala.',
  todaySpecialPrice: '₹159',
  todaySpecialItemId: 'maggi-csb-special-butter-cheese-kulhad',
  todaySpecialEnabled: true,
  hideUnavailable: false,
  musicEnabled: false,
  activeTrackId: 'track-rainy-chai',
  cafeHours: 'Open daily · 9:00 AM – 11:00 PM',
  cafeAddress: 'Visit us for fresh kulhad chai & café bites',
  cafePhone: '',
  officialMenuSynced: false,
};

export const OFFICIAL_CATEGORIES: Category[] = [
  // ---- DRINKS (First highlight or separated clearly) ----
  {
    id: 'cat-chai',
    name: 'CHAI',
    group: 'drinks',
    description: 'Signature kulhad chai brewed fresh in Regular and Large pours.',
    imageUrl: IMG_CHAI,
    accentTone: 'butter',
    iconKey: 'cup',
    sortOrder: 1,
    addOns: [],
    isActive: true,
  },
  {
    id: 'cat-hot-coffee',
    name: 'HOT COFFEE / CHOCOLATE',
    group: 'drinks',
    description: 'Rich hot brews and cozy chocolate cups for long conversations.',
    imageUrl: IMG_CHAI,
    accentTone: 'cream',
    iconKey: 'coffee',
    sortOrder: 2,
    addOns: [],
    isActive: true,
  },
  {
    id: 'cat-cold-coffee',
    name: 'COLD COFFEE / BOURNVITA',
    group: 'drinks',
    description: 'Chilled, frothy café classics crafted for sunny afternoons.',
    imageUrl: IMG_COFFEE,
    accentTone: 'sage',
    iconKey: 'glass',
    sortOrder: 3,
    addOns: [
      { name: 'Caramel Flavour', price: 30 },
      { name: 'Irish Flavour', price: 30 },
      { name: 'Ice Cream', price: 20 },
      { name: 'Chocolate', price: 25 },
      { name: 'Strong', price: 30 },
    ],
    isActive: true,
  },
  {
    id: 'cat-milkshake',
    name: 'MILKSHAKE',
    group: 'drinks',
    description: 'Thick, playful shakes from Creamy Cadbury to Premium Biscoff.',
    imageUrl: IMG_COFFEE,
    accentTone: 'white',
    iconKey: 'shake',
    sortOrder: 4,
    addOns: [],
    isActive: true,
  },
  {
    id: 'cat-lassi',
    name: 'LASSI',
    group: 'drinks',
    description: 'Cool, velvety yogurt blends lightly sweetened to order.',
    imageUrl: '',
    accentTone: 'butter',
    iconKey: 'glass',
    sortOrder: 5,
    addOns: [],
    isActive: true,
  },
  {
    id: 'cat-smoothie',
    name: 'SMOOTHIE',
    group: 'drinks',
    description: 'Fruity, vibrant blends made bright and refreshing.',
    imageUrl: '',
    accentTone: 'sage',
    iconKey: 'citrus',
    sortOrder: 6,
    addOns: [],
    isActive: true,
  },
  {
    id: 'cat-mojito',
    name: 'MOJITO / CRUSHER',
    group: 'drinks',
    description: 'Crisp mint, citrus, and fizzy house coolers.',
    imageUrl: IMG_COFFEE,
    accentTone: 'cream',
    iconKey: 'citrus',
    sortOrder: 7,
    addOns: [],
    isActive: true,
  },
  {
    id: 'cat-iced-tea',
    name: 'ICED TEA',
    group: 'drinks',
    description: 'Slow-brewed chilled tea served over ice.',
    imageUrl: '',
    accentTone: 'white',
    iconKey: 'leaf',
    sortOrder: 8,
    addOns: [],
    isActive: true,
  },

  // ---- FOOD ----
  {
    id: 'cat-maggi',
    name: 'MAGGI',
    group: 'food',
    description: 'Everyone’s favorite noodles, elevated with masala, butter, and kulhad warmth.',
    imageUrl: IMG_MAGGI,
    accentTone: 'butter',
    iconKey: 'bowl',
    sortOrder: 9,
    addOns: [],
    isActive: true,
  },
  {
    id: 'cat-momos',
    name: 'MOMOS',
    group: 'food',
    description: 'Hand-folded dumplings served Steam or crispy Fried with spicy chutney.',
    imageUrl: IMG_MOMOS,
    accentTone: 'sage',
    iconKey: 'dumpling',
    sortOrder: 10,
    addOns: [],
    isActive: true,
  },
  {
    id: 'cat-quick-bites',
    name: 'QUICK BITES',
    group: 'food',
    description: 'Mumbai vada pav, maska buns, garlic bread, and nostalgic chai-time snacks.',
    imageUrl: HERO_IMAGE,
    accentTone: 'cream',
    iconKey: 'bun',
    sortOrder: 11,
    addOns: [],
    isActive: true,
  },
  {
    id: 'cat-sandwich',
    name: 'SANDWICH',
    group: 'food',
    description: 'Toasted and grilled café favorites packed with fresh fillings.',
    imageUrl: '',
    accentTone: 'white',
    iconKey: 'sandwich',
    sortOrder: 12,
    addOns: [],
    isActive: true,
  },
  {
    id: 'cat-premium-sandwich',
    name: 'PREMIUM SANDWICH',
    group: 'food',
    description: 'Hearty paninis and signature double-layered sandwiches.',
    imageUrl: '',
    accentTone: 'sage',
    iconKey: 'sandwich',
    sortOrder: 13,
    addOns: [{ name: 'Extra Cheese', price: 25 }],
    isActive: true,
  },
  {
    id: 'cat-pizza',
    name: 'PIZZA',
    group: 'food',
    description: 'Golden crust pizzas baked bubbling hot with generous toppings.',
    imageUrl: IMG_PIZZA,
    accentTone: 'butter',
    iconKey: 'pizza',
    sortOrder: 14,
    addOns: [
      { name: 'Extra Cheese', price: 50 },
      { name: 'Cheese Burst', price: 100 },
    ],
    isActive: true,
  },
  {
    id: 'cat-pasta',
    name: 'PASTA',
    group: 'food',
    description: 'Comforting penne tossed in red, pink, creamy white, or fresh pesto sauce.',
    imageUrl: IMG_PIZZA,
    accentTone: 'cream',
    iconKey: 'bowl',
    sortOrder: 15,
    addOns: [{ name: 'Extra Garlic Bread', price: 30 }],
    isActive: true,
  },
  {
    id: 'cat-burger',
    name: 'BURGER',
    group: 'food',
    description: 'Crisp patties, toasted buns, and house sauces made to share.',
    imageUrl: '',
    accentTone: 'white',
    iconKey: 'burger',
    sortOrder: 16,
    addOns: [],
    isActive: true,
  },
  {
    id: 'cat-wraps',
    name: 'WRAPS',
    group: 'food',
    description: 'Warm rolled flatbreads stuffed with bold desi and tangy flavors.',
    imageUrl: '',
    accentTone: 'sage',
    iconKey: 'wrap',
    sortOrder: 17,
    addOns: [],
    isActive: true,
  },
  {
    id: 'cat-fries',
    name: 'FRENCH FRIES / POTATO WEDGES',
    group: 'food',
    description: 'Crispy golden sides seasoned classic, peri-peri, or loaded with cheese.',
    imageUrl: '',
    accentTone: 'butter',
    iconKey: 'fries',
    sortOrder: 18,
    addOns: [],
    isActive: true,
  },
  {
    id: 'cat-bruschetta',
    name: 'BRUSCHETTA',
    group: 'food',
    description: 'Crisp toasted bread topped with bright basil tomatoes or cheesy corn.',
    imageUrl: '',
    accentTone: 'cream',
    iconKey: 'bun',
    sortOrder: 19,
    addOns: [],
    isActive: true,
  },
  {
    id: 'cat-nachos',
    name: 'NACHOS',
    group: 'food',
    description: 'Crunchy tortilla chips made for table sharing.',
    imageUrl: '',
    accentTone: 'white',
    iconKey: 'spark',
    sortOrder: 20,
    addOns: [],
    isActive: true,
  },
  {
    id: 'cat-healthy-wealthy',
    name: 'HEALTHY WEALTHY',
    group: 'food',
    description: 'Light, fresh, and wholesome plates tossed clean.',
    imageUrl: '',
    accentTone: 'sage',
    iconKey: 'leaf',
    sortOrder: 21,
    addOns: [],
    isActive: true,
  },
  {
    id: 'cat-dessert',
    name: 'DESSERT',
    group: 'food',
    description: 'Something warm and sweet to linger over.',
    imageUrl: '',
    accentTone: 'butter',
    iconKey: 'cake',
    sortOrder: 22,
    addOns: [],
    isActive: true,
  },
];

function item(
  id: string,
  categoryId: string,
  name: string,
  price: number,
  sortOrder: number,
  extras?: Partial<MenuItem>
): MenuItem {
  return {
    id,
    categoryId,
    name,
    description: '',
    price,
    variantType: 'none',
    variantLabelA: '',
    variantPriceA: null,
    variantLabelB: '',
    variantPriceB: null,
    imageUrl: '',
    available: true,
    featured: false,
    todaysSpecial: false,
    isAddOn: false,
    sortOrder,
    ...extras,
  };
}

function variantItem(
  id: string,
  categoryId: string,
  name: string,
  variantType: 'momos' | 'size',
  variantLabelA: string,
  variantPriceA: number | null,
  variantLabelB: string,
  variantPriceB: number | null,
  sortOrder: number,
  extras?: Partial<MenuItem>
): MenuItem {
  return {
    id,
    categoryId,
    name,
    description: '',
    price: null,
    variantType,
    variantLabelA,
    variantPriceA,
    variantLabelB,
    variantPriceB,
    imageUrl: '',
    available: true,
    featured: false,
    todaysSpecial: false,
    isAddOn: false,
    sortOrder,
    ...extras,
  };
}

export const OFFICIAL_MENU_ITEMS: MenuItem[] = [
  // ---- BRUSCHETTA ----
  item('bruschetta-tomato-basil', 'cat-bruschetta', 'Tomato Basil Bruschetta', 109, 1, {
    description: 'Toasted baguette slices topped with ripe tomatoes and fresh basil.',
  }),
  item('bruschetta-cheesy-corn', 'cat-bruschetta', 'Cheesy Corn Bruschetta', 119, 2, {
    description: 'Warm toasted bread layered with sweet corn and melted cheese.',
  }),

  // ---- MAGGI ----
  item('maggi-plain', 'cat-maggi', 'Plain', 89, 1),
  item('maggi-double-masala', 'cat-maggi', 'Double Masala', 99, 2),
  item('maggi-veggie-delight', 'cat-maggi', 'Veggie Delight', 109, 3),
  item('maggi-peri-peri-tadka', 'cat-maggi', 'Peri-Peri Tadka', 139, 4),
  item('maggi-paneer-taka-tak', 'cat-maggi', 'Paneer Taka Tak', 149, 5),
  item('maggi-csb-special-butter-cheese-kulhad', 'cat-maggi', 'CSB Special Butter Cheese Kulhad', 159, 6, {
    description: 'House signature kulhad Maggi finished with butter and gooey melted cheese.',
    featured: true,
    todaysSpecial: true,
    imageUrl: IMG_MAGGI,
  }),
  item('maggi-butter-garlic', 'cat-maggi', 'Butter Garlic', 159, 7),
  item('maggi-asian-fusion', 'cat-maggi', 'Asian Fusion', 169, 8),

  // ---- MOMOS ----
  variantItem('momos-veg', 'cat-momos', 'Veg', 'momos', 'Steam', 89, 'Fried', 109, 1, {
    featured: true,
    imageUrl: IMG_MOMOS,
  }),
  variantItem('momos-paneer', 'cat-momos', 'Paneer', 'momos', 'Steam', 99, 'Fried', 119, 2),
  variantItem('momos-cheese-corn', 'cat-momos', 'Cheese Corn', 'momos', 'Steam', 109, 'Fried', 139, 3),
  variantItem('momos-kurkure', 'cat-momos', 'Kurkure', 'momos', 'Steam', null, 'Fried', 159, 4, {
    description: 'Extra-crunchy crumb-coated momos served golden hot.',
  }),

  // ---- WRAPS ----
  item('wraps-spicy-indori-sev-tomato', 'cat-wraps', 'Spicy Indori Sev Tomato', 169, 1),
  item('wraps-tandoori-paneer', 'cat-wraps', 'Tandoori Paneer', 159, 2),
  item('wraps-exotic-veg-tangy-chipotle', 'cat-wraps', 'Exotic Veg Tangy Chipotle', 179, 3),

  // ---- DESSERT ----
  item('dessert-hot-chocolate-brownie', 'cat-dessert', 'Hot Chocolate Brownie', 179, 1, {
    description: 'Warm, fudgy chocolate brownie poured with rich melted chocolate.',
    featured: true,
  }),

  // ---- PIZZA ----
  item('pizza-margherita', 'cat-pizza', 'Margherita', 159, 1, {
    description: 'Classic tomato sauce, melted mozzarella, and fresh basil.',
    imageUrl: IMG_PIZZA,
  }),
  item('pizza-csb-special-kulhad', 'cat-pizza', 'CSB Special Kulhad', 189, 2, {
    description: 'Baked cheese, veggies, and signature spices in a warm kulhad.',
    featured: true,
  }),
  item('pizza-peri-peri', 'cat-pizza', 'Peri-Peri', 199, 3),
  item('pizza-exotic-veg', 'cat-pizza', 'Exotic Veg', 199, 4),
  item('pizza-cheese-corn', 'cat-pizza', 'Cheese Corn', 199, 5),
  item('pizza-corn-pesto', 'cat-pizza', 'Corn Pesto', 239, 6),

  // ---- BURGER ----
  item('burger-classic-aloo-tikki', 'cat-burger', 'Classic Aloo Tikki', 99, 1),
  item('burger-veg-chipotle', 'cat-burger', 'Veg Chipotle', 159, 2),
  item('burger-open-peri-peri-baked', 'cat-burger', 'Open Peri-Peri Baked', 169, 3),
  item('burger-crispy-spicy-paneer', 'cat-burger', 'Crispy Spicy Paneer', 199, 4),

  // ---- HEALTHY WEALTHY ----
  item('healthy-corn-chaat', 'cat-healthy-wealthy', 'Corn Chaat', 99, 1),
  item('healthy-cucumber-peanut', 'cat-healthy-wealthy', 'Cucumber Peanut', 119, 2),
  item('healthy-exotic-sauteed-vegetables', 'cat-healthy-wealthy', 'Exotic Sautéed Vegetables', 239, 3),

  // ---- NACHOS ----
  item('nachos-classic', 'cat-nachos', 'Classic Nachos', 159, 1),
  item('nachos-cheesy-delight', 'cat-nachos', 'Cheesy Delight', 179, 2),

  // ---- PASTA ----
  item('pasta-arrabbiata-red-sauce', 'cat-pasta', 'Arrabbiata (Red Sauce)', 179, 1),
  item('pasta-mornay-pink-sauce', 'cat-pasta', 'Pasta Mornay (Pink Sauce)', 179, 2),
  item('pasta-alfredo', 'cat-pasta', 'Alfredo', 199, 3, {
    description: 'Silky white sauce penne finished with herbs and cheese.',
    imageUrl: IMG_PIZZA,
  }),
  item('pasta-baked-cheese', 'cat-pasta', 'Baked Cheese', 219, 4),
  item('pasta-pesto-penne', 'cat-pasta', 'Pesto Penne', 239, 5),

  // ---- FRENCH FRIES / POTATO WEDGES ----
  item('fries-salted', 'cat-fries', 'Salted Fries', 109, 1),
  item('fries-potato-wedges', 'cat-fries', 'Potato Wedges', 109, 2),
  item('fries-peri-peri', 'cat-fries', 'Peri-Peri French Fries', 119, 3),
  item('fries-peri-peri-wedges', 'cat-fries', 'Peri-Peri Potato Wedges', 119, 4),
  item('fries-cheesy', 'cat-fries', 'Cheesy French Fries', 179, 5),
  item('fries-cheesy-wedges', 'cat-fries', 'Cheesy Potato Wedges', 179, 6),
  item('fries-extra-dip', 'cat-fries', 'Extra Dip', 30, 7, { isAddOn: true }),

  // ---- LASSI ----
  item('lassi-classic', 'cat-lassi', 'Classic', 99, 1),
  item('lassi-cardamom', 'cat-lassi', 'Cardamom', 109, 2),
  item('lassi-mango', 'cat-lassi', 'Mango', 139, 3),
  item('lassi-strawberry', 'cat-lassi', 'Strawberry', 139, 4),

  // ---- SMOOTHIE ----
  item('smoothie-strawberry', 'cat-smoothie', 'Strawberry', 179, 1),
  item('smoothie-mixed-berry', 'cat-smoothie', 'Mixed Berry', 179, 2),
  item('smoothie-mango', 'cat-smoothie', 'Mango', 179, 3),

  // ---- SANDWICH ----
  item('sandwich-bombay-kachha', 'cat-sandwich', 'Bombay Kachha', 109, 1),
  item('sandwich-corn-masala', 'cat-sandwich', 'Corn Masala', 119, 2),
  item('sandwich-desi-masala', 'cat-sandwich', 'Desi Masala', 119, 3),
  item('sandwich-veggie-grilled', 'cat-sandwich', 'Veggie Grilled', 149, 4),
  item('sandwich-paneer-taka-tak', 'cat-sandwich', 'Paneer Taka Tak', 159, 5),
  item('sandwich-peri-peri', 'cat-sandwich', 'Peri-Peri', 169, 6),
  item('sandwich-paneer-bhurji', 'cat-sandwich', 'Paneer Bhurji', 179, 7),
  item('sandwich-veg-cheese-chutney', 'cat-sandwich', 'Veg Cheese Chutney', 179, 8),

  // ---- PREMIUM SANDWICH ----
  item('prem-sandwich-russian-salad', 'cat-premium-sandwich', 'Russian Salad', 169, 1),
  item('prem-sandwich-csb-sweet-savory', 'cat-premium-sandwich', 'CSB Special Sweet & Savory', 169, 2),
  item('prem-sandwich-junglee', 'cat-premium-sandwich', 'Junglee', 199, 3),
  item('prem-sandwich-assorted-veg-potato-panini', 'cat-premium-sandwich', 'Assorted Veg Potato Panini', 219, 4),
  item('prem-sandwich-cottage-cheese-bbq-panini', 'cat-premium-sandwich', 'Cottage Cheese BBQ Panini', 219, 5),

  // ---- QUICK BITES ----
  item('qb-amchi-mumbai-vada-pav', 'cat-quick-bites', 'Amchi Mumbai Vada Pav', 49, 1),
  item('qb-butter-maska-bun', 'cat-quick-bites', 'Butter Maska Bun', 59, 2, {
    description: 'Soft Irani-style bun generously slathered with fresh butter.',
    featured: true,
    imageUrl: HERO_IMAGE,
  }),
  item('qb-cream-maska-bun', 'cat-quick-bites', 'Cream Maska Bun', 79, 3),
  item('qb-honey-butter-toast', 'cat-quick-bites', 'Honey Butter Toast', 79, 4),
  item('qb-bread-jam', 'cat-quick-bites', 'Bread Jam', 79, 5),
  item('qb-moong-pakodi', 'cat-quick-bites', 'Moong Pakodi', 79, 6),
  item('qb-irani-cream-butter-maska-bun', 'cat-quick-bites', 'Irani Cream Butter Maska Bun', 99, 7),
  item('qb-blueberry-maska-bun', 'cat-quick-bites', 'Blueberry Maska Bun', 99, 8),
  item('qb-cheese-garlic-bread', 'cat-quick-bites', 'Cheese Garlic Bread', 119, 9),
  item('qb-veg-peri-peri-nuggets', 'cat-quick-bites', 'Veg Peri-Peri Nuggets', 119, 10),
  item('qb-italiano-puffets', 'cat-quick-bites', 'Italiano Puffets', 159, 11),
  item('qb-cheese-chilli-burst', 'cat-quick-bites', 'Cheese Chilli Burst', 179, 12),

  // ---- CHAI ----
  variantItem('chai-adrak', 'cat-chai', 'Adrak', 'size', 'Regular', 25, 'Large', 35, 1, {
    featured: true,
    imageUrl: IMG_CHAI,
  }),
  variantItem('chai-chocolate', 'cat-chai', 'Chocolate', 'size', 'Regular', 25, 'Large', 35, 2),
  variantItem('chai-rose', 'cat-chai', 'Rose', 'size', 'Regular', 25, 'Large', 35, 3),
  variantItem('chai-elaichi', 'cat-chai', 'Elaichi', 'size', 'Regular', 35, 'Large', 50, 4),
  variantItem('chai-paan', 'cat-chai', 'Paan', 'size', 'Regular', 35, 'Large', 50, 5),
  variantItem('chai-kesar', 'cat-chai', 'Kesar', 'size', 'Regular', 35, 'Large', 50, 6),
  variantItem('chai-masala', 'cat-chai', 'Masala', 'size', 'Regular', 35, 'Large', 50, 7, {
    description: 'Slow-simmered Indian spiced chai served in a warm terracotta kulhad.',
    imageUrl: IMG_CHAI,
  }),
  variantItem('chai-lemon', 'cat-chai', 'Lemon', 'size', 'Regular', 35, 'Large', 50, 8),
  variantItem('chai-gud', 'cat-chai', 'Gud', 'size', 'Regular', 40, 'Large', 55, 9),
  variantItem('chai-dudh-masala', 'cat-chai', 'Dudh Masala', 'size', 'Regular', 40, 'Large', null, 10),
  item('chai-jumbo-dudh-masala', 'cat-chai', 'Jumbo Dudh Masala', 69, 11),

  // ---- HOT COFFEE / CHOCOLATE ----
  variantItem('hot-coffee-classic', 'cat-hot-coffee', 'Hot Coffee', 'size', 'Regular', 30, 'Large', 40, 1),
  variantItem('hot-coffee-strong', 'cat-hot-coffee', 'Strong', 'size', 'Regular', 35, 'Large', 55, 2),
  variantItem('hot-coffee-chocolate', 'cat-hot-coffee', 'Chocolate', 'size', 'Regular', 35, 'Large', 55, 3),
  variantItem('hot-coffee-black', 'cat-hot-coffee', 'Black', 'size', 'Regular', 35, 'Large', 50, 4),
  item('hot-chocolate', 'cat-hot-coffee', 'Hot Chocolate', 99, 5),
  item('hot-vita', 'cat-hot-coffee', 'Hot Vita', 99, 6),

  // ---- COLD COFFEE / BOURNVITA ----
  item('cold-bournvita', 'cat-cold-coffee', 'Cold Bournvita', 109, 1),
  item('cold-coffee', 'cat-cold-coffee', 'Cold Coffee', 119, 2),
  item('cold-coffee-hazelnut', 'cat-cold-coffee', 'Hazelnut Cold Coffee', 139, 3),
  item('cold-coffee-csb-special', 'cat-cold-coffee', 'CSB Special Cold Coffee', 159, 4, {
    featured: true,
    imageUrl: IMG_COFFEE,
  }),
  item('cold-coffee-brownie', 'cat-cold-coffee', 'Brownie Cold Coffee', 179, 5),

  // ---- MILKSHAKE ----
  item('shake-creamy-cadbury', 'cat-milkshake', 'Creamy Cadbury', 159, 1),
  item('shake-mixed-berry', 'cat-milkshake', 'Mixed Berry', 159, 2),
  item('shake-bubble-gum', 'cat-milkshake', 'Bubble Gum', 159, 3),
  item('shake-blueberry', 'cat-milkshake', 'Blueberry', 169, 4),
  item('shake-butterscotch', 'cat-milkshake', 'Butterscotch', 169, 5),
  item('shake-strawberry', 'cat-milkshake', 'Strawberry', 169, 6),
  item('shake-oreo', 'cat-milkshake', 'Oreo', 169, 7),
  item('shake-kitkat', 'cat-milkshake', 'Kitkat', 169, 8),
  item('shake-strawberry-oreo', 'cat-milkshake', 'Strawberry Oreo', 179, 9),
  item('shake-brownie', 'cat-milkshake', 'Brownie', 199, 10, {
    imageUrl: IMG_COFFEE,
  }),
  item('shake-premium-biscoff', 'cat-milkshake', 'Premium Biscoff', 289, 11),

  // ---- MOJITO / CRUSHER ----
  item('mojito-classic', 'cat-mojito', 'Classic Mojito', 119, 1),
  item('mojito-masala-lemonade', 'cat-mojito', 'Masala Lemonade', 119, 2),
  item('mojito-cumin-iced-up-chiller', 'cat-mojito', 'Cumin Iced Up Chiller', 119, 3),
  item('mojito-orange-citrus-blast', 'cat-mojito', 'Orange Citrus Blast', 119, 4),

  // ---- ICED TEA ----
  item('iced-tea-classic', 'cat-iced-tea', 'Classic Iced Tea', 119, 1),
];

export const DEFAULT_OFFERS: Offer[] = [
  {
    id: 'offer-chai-bun',
    title: 'Evening Chai & Maska Bun Pairing',
    description: 'Ask your server for freshly toasted Butter Maska Bun with any kulhad chai pour.',
    discountLabel: 'House Favorite',
    code: '',
    active: true,
    sortOrder: 1,
  },
];

export const DEFAULT_MUSIC_TRACKS: MusicTrack[] = [
  {
    id: 'track-rainy-chai',
    title: 'Rainy Kulhad Lo-Fi',
    artist: 'CSB House Ambience',
    mood: 'Soft Café Jazz',
    audioUrl: 'synth://rainy-chai',
    durationLabel: 'Loop',
    isBuiltin: true,
    active: true,
    sortOrder: 1,
  },
  {
    id: 'track-evening-acoustic',
    title: 'Warm Evening Chords',
    artist: 'CSB House Ambience',
    mood: 'Relaxing Acoustic',
    audioUrl: 'synth://evening-acoustic',
    durationLabel: 'Loop',
    isBuiltin: true,
    active: true,
    sortOrder: 2,
  },
  {
    id: 'track-sunday-lofi',
    title: 'Slow Sunday Morning',
    artist: 'CSB House Ambience',
    mood: 'Chill Instrumental',
    audioUrl: 'synth://sunday-lofi',
    durationLabel: 'Loop',
    isBuiltin: true,
    active: true,
    sortOrder: 3,
  },
];
