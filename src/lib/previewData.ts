import { Timestamp } from 'firebase/firestore';
import type { Restaurant, Category, MenuItem, Table, Order, Rating } from '../types';

export const PREVIEW_RESTAURANT_ID = 'preview-spice-restaurant';
export const PREVIEW_RESTAURANT_SLUG = 'spice-restaurant';
export const PREVIEW_RESTAURANT_NAME = 'Spice Restaurant';

export function isPreviewSlug(slug?: string | null): boolean {
  if (!slug) return false;
  const clean = slug.trim().toLowerCase();
  return clean === 'spice-restaurant' || clean === 'spice-resaturent';
}

export function isPreviewRestaurantId(id?: string | null): boolean {
  return id === PREVIEW_RESTAURANT_ID;
}

export function isPreviewRestaurant(
  restaurant?: { id?: string | null; slug?: string | null; name?: string | null } | null
): boolean {
  if (!restaurant) return false;
  if (isPreviewRestaurantId(restaurant.id)) return true;
  if (isPreviewSlug(restaurant.slug)) return true;
  const name = restaurant.name?.trim().toLowerCase();
  return name === 'spice restaurant' || name === 'spice resaturent';
}

export function getTodayIST(): string {
  const istTime = new Date(Date.now() + 330 * 60000);
  return istTime.toISOString().split('T')[0];
}

function minsAgo(m: number): Timestamp {
  return Timestamp.fromDate(new Date(Date.now() - m * 60000));
}

export const DEFAULT_PREVIEW_RESTAURANT: Restaurant = {
  id: PREVIEW_RESTAURANT_ID,
  name: PREVIEW_RESTAURANT_NAME,
  slug: PREVIEW_RESTAURANT_SLUG,
  logoUrl: '',
  coverImageUrl: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&q=80&w=1200',
  coverImages: [
    'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&q=80&w=1200',
  ],
  description: 'Authentic Indian spices, wood-fired tandoor & signature biryanis.',
  phone: '919876543210',
  address: '42 Spice Garden Road, Banjara Hills, Hyderabad',
  streetArea: '42 Spice Garden Road, Banjara Hills',
  town: 'Hyderabad',
  state: 'Telangana',
  currency: '₹',
  googleReviewUrl: 'https://g.page/r/spice-restaurant-preview/review',
  rewards: {
    active: true,
    discountPercent: 10,
    discountLabel: '10% Off',
    dessertLabel: 'Free Gulab Jamun',
    dessertDescription: 'On your next visit',
  },
  plan: 'pro',
  ownerId: 'preview-owner',
  tax: {
    cgstEnabled: true,
    cgstPercent: 2.5,
    sgstEnabled: true,
    sgstPercent: 2.5,
  },
  settings: {
    ordering: {
      qr: true,
      delivery: true,
    },
    ai: {
      autoOrder: true,
    },
    fees: {
      platformFee: 5,
      deliveryFee: 30,
    },
    delivery: {
      radius: 8,
      minimumOrder: 150,
      zones: ['Banjara Hills', 'Jubilee Hills', 'Madhapur'],
      estimatedDeliveryTime: '25-35 mins',
      places: [
        { place: 'Banjara Hills', fee: 20 },
        { place: 'Jubilee Hills', fee: 30 },
        { place: 'Madhapur', fee: 40 },
      ],
    },
  },
  aiIndexMeta: {
    lastIndexedAt: new Date().toISOString(),
    categoryCount: 6,
    chunkCount: 6,
    itemCount: 14,
    model: 'local-preview-rag',
  },
  createdAt: Timestamp.now(),
};

export const DEFAULT_PREVIEW_CATEGORIES: Category[] = [
  { id: 'cat-starters', name: 'Starters', order: 0, isActive: true },
  { id: 'cat-mains', name: 'Main Course', order: 1, isActive: true },
  { id: 'cat-biryani', name: 'Biryani & Rice', order: 2, isActive: true },
  { id: 'cat-breads', name: 'Indian Breads', order: 3, isActive: true },
  { id: 'cat-beverages', name: 'Beverages', order: 4, isActive: true },
  { id: 'cat-desserts', name: 'Desserts', order: 5, isActive: true },
];

export const DEFAULT_PREVIEW_ITEMS: MenuItem[] = [
  {
    id: 'spice-item-1',
    name: 'Paneer Tikka',
    description: 'Char-grilled cottage cheese cubes marinated in hung curd and aromatic spices.',
    price: 240,
    imageUrl: 'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?auto=format&fit=crop&q=80&w=500',
    categoryId: 'cat-starters',
    isVeg: true,
    isAvailable: true,
    order: 0,
    createdAt: minsAgo(1440),
  },
  {
    id: 'spice-item-2',
    name: 'Chicken 65',
    description: 'Crispy South Indian spiced chicken tossed with curry leaves and green chillies.',
    price: 280,
    imageUrl: 'https://images.unsplash.com/photo-1610057099443-fde8c4d50f91?auto=format&fit=crop&q=80&w=500',
    categoryId: 'cat-starters',
    isVeg: false,
    isAvailable: true,
    order: 1,
    createdAt: minsAgo(1440),
  },
  {
    id: 'spice-item-3',
    name: 'Crispy Corn Pepper',
    description: 'Golden fried sweet corn kernels tossed with cracked black pepper and spring onions.',
    price: 180,
    imageUrl: '/demo-menu/crispy-corn-pepper.jpg',
    categoryId: 'cat-starters',
    isVeg: true,
    isAvailable: true,
    order: 2,
    createdAt: minsAgo(1440),
  },
  {
    id: 'spice-item-4',
    name: 'Butter Chicken',
    description: 'Tandoor-roasted chicken simmered in velvety tomato and fenugreek butter gravy.',
    price: 340,
    imageUrl: 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&q=80&w=500',
    categoryId: 'cat-mains',
    isVeg: false,
    isAvailable: true,
    order: 3,
    createdAt: minsAgo(1440),
  },
  {
    id: 'spice-item-5',
    name: 'Paneer Butter Masala',
    description: 'Soft paneer simmered in rich cashew-tomato makhani sauce.',
    price: 270,
    imageUrl: 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&q=80&w=500',
    categoryId: 'cat-mains',
    isVeg: true,
    isAvailable: true,
    order: 4,
    createdAt: minsAgo(1440),
  },
  {
    id: 'spice-item-6',
    name: 'Dal Tadka',
    description: 'Yellow lentils tempered with roasted cumin, garlic, and ghee.',
    price: 210,
    imageUrl: '/demo-menu/dal-tadka.jpg',
    categoryId: 'cat-mains',
    isVeg: true,
    isAvailable: true,
    order: 5,
    createdAt: minsAgo(1440),
  },
  {
    id: 'spice-item-7',
    name: 'Hyderabadi Chicken Dum Biryani',
    description: 'Slow-cooked saffron basmati rice layered with marinated spiced chicken and caramelized onions.',
    price: 320,
    imageUrl: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&q=80&w=500',
    categoryId: 'cat-biryani',
    isVeg: false,
    isAvailable: true,
    order: 6,
    isCombo: true,
    comboPrices: [
      { persons: 1, price: 320 },
      { persons: 2, price: 580 },
      { persons: 4, price: 1090 },
    ],
    createdAt: minsAgo(1440),
  },
  {
    id: 'spice-item-8',
    name: 'Veg Dum Biryani',
    description: 'Fragrant basmati rice cooked with garden vegetables, mint, and whole garam masala.',
    price: 250,
    imageUrl: '/demo-menu/veg-dum-biryani.jpg',
    categoryId: 'cat-biryani',
    isVeg: true,
    isAvailable: true,
    order: 7,
    createdAt: minsAgo(1440),
  },
  {
    id: 'spice-item-9',
    name: 'Garlic Butter Naan',
    description: 'Clay-oven flatbread topped with fresh roasted garlic and coriander butter.',
    price: 65,
    imageUrl: '/demo-menu/garlic-butter-naan.jpg',
    categoryId: 'cat-breads',
    isVeg: true,
    isAvailable: true,
    order: 8,
    createdAt: minsAgo(1440),
  },
  {
    id: 'spice-item-10',
    name: 'Tandoori Roti',
    description: 'Crisp whole wheat flatbread baked fresh in the tandoor.',
    price: 40,
    imageUrl: '/demo-menu/tandoori-roti.jpg',
    categoryId: 'cat-breads',
    isVeg: true,
    isAvailable: true,
    order: 9,
    createdAt: minsAgo(1440),
  },
  {
    id: 'spice-item-11',
    name: 'Mango Lassi',
    description: 'Chilled creamy yogurt blended with Alphonso mango pulp.',
    price: 110,
    imageUrl: '/demo-menu/mango-lassi.jpg',
    categoryId: 'cat-beverages',
    isVeg: true,
    isAvailable: true,
    order: 10,
    createdAt: minsAgo(1440),
  },
  {
    id: 'spice-item-12',
    name: 'Fresh Lime Mint Cooler',
    description: 'Sparkling lime soda muddled with fresh mint leaves.',
    price: 85,
    imageUrl: '/demo-menu/fresh-lime-mint-cooler.jpg',
    categoryId: 'cat-beverages',
    isVeg: true,
    isAvailable: true,
    order: 11,
    createdAt: minsAgo(1440),
  },
  {
    id: 'spice-item-13',
    name: 'Gulab Jamun (2 Pcs)',
    description: 'Warm khoya dumplings soaked in cardamom saffron syrup.',
    price: 90,
    imageUrl: '/demo-menu/gulab-jamun.jpg',
    categoryId: 'cat-desserts',
    isVeg: true,
    isAvailable: true,
    order: 12,
    createdAt: minsAgo(1440),
  },
  {
    id: 'spice-item-14',
    name: 'Double Ka Meetha',
    description: 'Traditional Hyderabadi saffron bread pudding topped with toasted pistachios.',
    price: 120,
    imageUrl: '/demo-menu/double-ka-meetha.jpg',
    categoryId: 'cat-desserts',
    isVeg: true,
    isAvailable: true,
    order: 13,
    createdAt: minsAgo(1440),
  },
];

export const DEFAULT_PREVIEW_TABLES: Table[] = [
  { id: 'spice-t-1', number: '1', status: 'available', currentOrderId: null, qrToken: 'sp01' },
  { id: 'spice-t-2', number: '2', status: 'occupied', currentOrderId: 'preview-order-2', qrToken: 'sp02' },
  { id: 'spice-t-3', number: '3', status: 'available', currentOrderId: null, qrToken: 'sp03' },
  { id: 'spice-t-4', number: '4', status: 'occupied', currentOrderId: 'preview-order-3', qrToken: 'sp04' },
  { id: 'spice-t-5', number: '5', status: 'available', currentOrderId: null, qrToken: 'sp05' },
  { id: 'spice-t-6', number: '6', status: 'available', currentOrderId: null, qrToken: 'sp06' },
  { id: 'spice-t-vip', number: 'VIP', status: 'available', currentOrderId: null, qrToken: 'spvp' },
];

export function createInitialPreviewOrders(): Order[] {
  const todayStr = getTodayIST();
  return [
    {
      id: 'preview-order-1',
      dailyOrderId: 1,
      orderDate: todayStr,
      customerId: 'preview-guest-1',
      customerName: 'Ananya',
      tableId: 'spice-t-1',
      tableNumber: '1',
      items: [
        { itemId: 'spice-item-5', name: 'Paneer Butter Masala', price: 270, qty: 1, isVeg: true, status: 'ready', categoryId: 'cat-mains', categoryName: 'Main Course' },
        { itemId: 'spice-item-9', name: 'Garlic Butter Naan', price: 65, qty: 2, isVeg: true, status: 'ready', categoryId: 'cat-breads', categoryName: 'Indian Breads' },
        { itemId: 'spice-item-13', name: 'Gulab Jamun (2 Pcs)', price: 90, qty: 1, isVeg: true, status: 'ready', categoryId: 'cat-desserts', categoryName: 'Desserts' },
      ],
      subtotal: 490,
      taxes: 24.5,
      totalAmount: 514.5,
      status: 'completed',
      note: 'Less oil',
      ratingSubmitted: true,
      sessionId: 'preview-session-1',
      orderType: 'dinein',
      orderSource: 'qr',
      timeline: {
        orderedAt: minsAgo(65),
        acceptedAt: minsAgo(63),
        preparingAt: minsAgo(60),
        readyAt: minsAgo(45),
        deliveredAt: minsAgo(40),
      },
      createdAt: minsAgo(65),
      updatedAt: minsAgo(40),
    },
    {
      id: 'preview-order-2',
      dailyOrderId: 2,
      orderDate: todayStr,
      customerId: 'preview-guest-2',
      customerName: 'Rohan',
      tableId: 'spice-t-2',
      tableNumber: '2',
      items: [
        { itemId: 'spice-item-4', name: 'Butter Chicken', price: 340, qty: 1, isVeg: false, status: 'preparing', categoryId: 'cat-mains', categoryName: 'Main Course' },
        { itemId: 'spice-item-9', name: 'Garlic Butter Naan', price: 65, qty: 2, isVeg: true, status: 'ready', categoryId: 'cat-breads', categoryName: 'Indian Breads' },
      ],
      subtotal: 470,
      taxes: 23.5,
      totalAmount: 493.5,
      status: 'preparing',
      note: 'Medium spice please',
      ratingSubmitted: false,
      sessionId: 'preview-session-2',
      orderType: 'dinein',
      orderSource: 'qr',
      timeline: {
        orderedAt: minsAgo(14),
        acceptedAt: minsAgo(12),
        preparingAt: minsAgo(10),
      },
      createdAt: minsAgo(14),
      updatedAt: minsAgo(10),
    },
    {
      id: 'preview-order-3',
      dailyOrderId: 3,
      orderDate: todayStr,
      customerId: 'preview-guest-3',
      customerName: 'Meera',
      tableId: 'spice-t-4',
      tableNumber: '4',
      items: [
        { itemId: 'spice-item-1', name: 'Paneer Tikka', price: 240, qty: 1, isVeg: true, status: 'pending', categoryId: 'cat-starters', categoryName: 'Starters' },
        { itemId: 'spice-item-11', name: 'Mango Lassi', price: 110, qty: 2, isVeg: true, status: 'pending', categoryId: 'cat-beverages', categoryName: 'Beverages' },
      ],
      subtotal: 460,
      taxes: 23,
      totalAmount: 483,
      status: 'pending',
      note: '',
      ratingSubmitted: false,
      sessionId: 'preview-session-3',
      orderType: 'dinein',
      orderSource: 'qr',
      timeline: {
        orderedAt: minsAgo(3),
      },
      createdAt: minsAgo(3),
      updatedAt: minsAgo(3),
    },
  ];
}

export function createInitialPreviewRatings(): Rating[] {
  return [
    {
      id: 'preview-rat-1',
      orderId: 'preview-order-1',
      customerName: 'Ananya',
      tableNumber: '1',
      stars: 5,
      comment: 'Paneer Butter Masala and Garlic Naan were super fresh and flavorful!',
      rewardClaimed: 'dessert',
      verified: true,
      createdAt: minsAgo(32),
    },
  ];
}

export const PREVIEW_COUPONS: Array<{
  code: string;
  discountType: 'percentage' | 'flat';
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount?: number;
  isActive: boolean;
}> = [
  { code: 'spice10', discountType: 'percentage', discountValue: 10, minOrderAmount: 200, maxDiscountAmount: 100, isActive: true },
  { code: 'welcome50', discountType: 'flat', discountValue: 50, minOrderAmount: 250, isActive: true },
];

