import { Timestamp } from 'firebase/firestore';
import type { Order, OrderItem, Rating, DayAnalytics, MonthAnalytics } from '../types';
import { isPreviewRestaurantId } from './previewData';

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;

function makeItems(
  list: Array<[string, string, number, number, boolean, string, string, boolean?]>
): OrderItem[] {
  return list.map(([itemId, name, price, qty, isVeg, categoryId, categoryName, isExtra]) => ({
    itemId,
    name,
    price,
    qty,
    isVeg,
    categoryId,
    categoryName,
    ...(isExtra ? { isExtra: true } : {}),
  }));
}

/** Converts an IST wall-clock time on `dateStr` (YYYY-MM-DD) into a Firestore Timestamp. */
function istTimestamp(dateStr: string, hour: number, minute: number): Timestamp {
  const [y, m, d] = dateStr.split('-').map(Number);
  // UTC = IST - 5h30m
  const utcMs = Date.UTC(y || 2026, (m || 1) - 1, d || 1, hour, minute, 0, 0) - 330 * 60000;
  return Timestamp.fromMillis(utcMs);
}

function getDateList(startDate: string, endDate: string, maxDays = 31): string[] {
  const dates: string[] = [];
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
    return [startDate];
  }
  const cursor = new Date(start);
  while (cursor <= end && dates.length < maxDays) {
    dates.push(cursor.toISOString().split('T')[0]);
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

interface StaticOrderTemplate {
  key: string;
  dailyOrderId: number;
  customerName: string;
  customerPhone?: string;
  tableId: string;
  tableNumber: string;
  status: Order['status'];
  orderType: 'dinein' | 'delivery';
  orderSource: 'qr' | 'domain' | 'whatsapp';
  isParcel?: boolean;
  deliveryFee?: number;
  platformFee?: number;
  address?: Order['address'];
  note: string;
  ratingSubmitted: boolean;
  hour: number;
  minute: number;
  items: OrderItem[];
}

const STATIC_ORDER_TEMPLATES: StaticOrderTemplate[] = [
  {
    key: '01',
    dailyOrderId: 1,
    customerName: 'Ananya',
    tableId: 'spice-t-1',
    tableNumber: '1',
    status: 'completed',
    orderType: 'dinein',
    orderSource: 'qr',
    note: 'Less oil, medium spice',
    ratingSubmitted: true,
    hour: 11,
    minute: 15,
    items: makeItems([
      ['spice-item-5', 'Paneer Butter Masala', 270, 1, true, 'cat-mains', 'Main Course'],
      ['spice-item-9', 'Garlic Butter Naan', 65, 3, true, 'cat-breads', 'Indian Breads'],
      ['spice-item-13', 'Gulab Jamun (2 Pcs)', 90, 1, true, 'cat-desserts', 'Desserts'],
    ]),
  },
  {
    key: '02',
    dailyOrderId: 2,
    customerName: 'Vikram Reddy',
    tableId: 'spice-t-3',
    tableNumber: '3',
    status: 'completed',
    orderType: 'dinein',
    orderSource: 'qr',
    note: 'Family combo',
    ratingSubmitted: true,
    hour: 12,
    minute: 5,
    items: makeItems([
      ['spice-item-7-combo-2p', 'Hyderabadi Chicken Dum Biryani (2 Persons)', 580, 1, false, 'cat-biryani', 'Biryani & Rice'],
      ['spice-item-2', 'Chicken 65', 280, 1, false, 'cat-starters', 'Starters'],
      ['spice-item-12', 'Fresh Lime Mint Cooler', 85, 2, true, 'cat-beverages', 'Beverages'],
    ]),
  },
  {
    key: '03',
    dailyOrderId: 3,
    customerName: 'Priya Sharma',
    customerPhone: '9848011223',
    tableId: 'Delivery',
    tableNumber: 'Delivery',
    status: 'delivered',
    orderType: 'delivery',
    orderSource: 'domain',
    deliveryFee: 30,
    platformFee: 5,
    address: {
      id: 'addr-demo-1',
      title: 'Home',
      name: 'Priya Sharma',
      phone: '9848011223',
      address: 'Flat 302, Jubilee Enclave',
      street: 'Road No. 36, Jubilee Hills',
      landmark: 'Near Metro Pillar 42',
      town: 'Jubilee Hills',
      pincode: '500033',
    },
    note: 'Leave at reception',
    ratingSubmitted: true,
    hour: 12,
    minute: 35,
    items: makeItems([
      ['spice-item-4', 'Butter Chicken', 340, 1, false, 'cat-mains', 'Main Course'],
      ['spice-item-8', 'Veg Dum Biryani', 250, 1, true, 'cat-biryani', 'Biryani & Rice'],
      ['spice-item-10', 'Tandoori Roti', 40, 4, true, 'cat-breads', 'Indian Breads'],
    ]),
  },
  {
    key: '04',
    dailyOrderId: 4,
    customerName: 'Karthik Nair',
    tableId: 'spice-t-5',
    tableNumber: '5',
    status: 'completed',
    orderType: 'dinein',
    orderSource: 'qr',
    note: 'Extra spicy biryani',
    ratingSubmitted: true,
    hour: 13,
    minute: 10,
    items: makeItems([
      ['spice-item-7-combo-4p', 'Hyderabadi Chicken Dum Biryani (4 Persons)', 1090, 1, false, 'cat-biryani', 'Biryani & Rice'],
      ['spice-item-1', 'Paneer Tikka', 240, 1, true, 'cat-starters', 'Starters'],
      ['spice-item-11', 'Mango Lassi', 110, 4, true, 'cat-beverages', 'Beverages'],
    ]),
  },
  {
    key: '05',
    dailyOrderId: 5,
    customerName: 'Sneha Rao',
    customerPhone: '9000123456',
    tableId: 'Delivery',
    tableNumber: 'Delivery',
    status: 'delivered',
    orderType: 'delivery',
    orderSource: 'whatsapp',
    deliveryFee: 20,
    platformFee: 5,
    address: {
      id: 'addr-demo-2',
      title: 'Office',
      name: 'Sneha Rao',
      phone: '9000123456',
      address: 'Plot 18, Cyber Residency',
      street: 'Banjara Hills',
      town: 'Banjara Hills',
      pincode: '500034',
    },
    note: 'Include mint chutney',
    ratingSubmitted: false,
    hour: 13,
    minute: 45,
    items: makeItems([
      ['spice-item-1', 'Paneer Tikka', 240, 1, true, 'cat-starters', 'Starters'],
      ['spice-item-6', 'Dal Tadka', 210, 1, true, 'cat-mains', 'Main Course'],
      ['spice-item-9', 'Garlic Butter Naan', 65, 2, true, 'cat-breads', 'Indian Breads'],
    ]),
  },
  {
    key: '06',
    dailyOrderId: 6,
    customerName: 'Arjun Mehta',
    tableId: 'spice-t-vip',
    tableNumber: 'VIP',
    status: 'served',
    orderType: 'dinein',
    orderSource: 'qr',
    note: 'Birthday table',
    ratingSubmitted: false,
    hour: 14,
    minute: 20,
    items: makeItems([
      ['spice-item-4', 'Butter Chicken', 340, 2, false, 'cat-mains', 'Main Course'],
      ['spice-item-5', 'Paneer Butter Masala', 270, 1, true, 'cat-mains', 'Main Course'],
      ['spice-item-9', 'Garlic Butter Naan', 65, 4, true, 'cat-breads', 'Indian Breads'],
      ['spice-item-14', 'Double Ka Meetha', 120, 2, true, 'cat-desserts', 'Desserts', true],
    ]),
  },
  {
    key: '07',
    dailyOrderId: 7,
    customerName: 'Deepika V.',
    tableId: 'spice-t-6',
    tableNumber: '6',
    status: 'completed',
    orderType: 'dinein',
    orderSource: 'qr',
    note: '',
    ratingSubmitted: false,
    hour: 15,
    minute: 0,
    items: makeItems([
      ['spice-item-3', 'Crispy Corn Pepper', 180, 1, true, 'cat-starters', 'Starters'],
      ['spice-item-8', 'Veg Dum Biryani', 250, 1, true, 'cat-biryani', 'Biryani & Rice'],
      ['spice-item-12', 'Fresh Lime Mint Cooler', 85, 1, true, 'cat-beverages', 'Beverages'],
    ]),
  },
  {
    key: '08',
    dailyOrderId: 8,
    customerName: 'Suresh Babu',
    tableId: 'spice-t-1',
    tableNumber: '1',
    status: 'served',
    orderType: 'dinein',
    orderSource: 'qr',
    note: 'Mild spice for kids',
    ratingSubmitted: false,
    hour: 18,
    minute: 30,
    items: makeItems([
      ['spice-item-6', 'Dal Tadka', 210, 1, true, 'cat-mains', 'Main Course'],
      ['spice-item-10', 'Tandoori Roti', 40, 4, true, 'cat-breads', 'Indian Breads'],
      ['spice-item-13', 'Gulab Jamun (2 Pcs)', 90, 2, true, 'cat-desserts', 'Desserts', true],
    ]),
  },
  {
    key: '09',
    dailyOrderId: 9,
    customerName: 'Harsha K.',
    customerPhone: '9866009988',
    tableId: 'Delivery',
    tableNumber: 'Delivery',
    status: 'out_for_delivery',
    orderType: 'delivery',
    orderSource: 'domain',
    deliveryFee: 40,
    platformFee: 5,
    address: {
      id: 'addr-demo-3',
      title: 'Home',
      name: 'Harsha K.',
      phone: '9866009988',
      address: 'H.No 8-2, Kavuri Hills',
      street: 'Madhapur Main Road',
      town: 'Madhapur',
      pincode: '500081',
    },
    note: 'Call on arrival',
    ratingSubmitted: false,
    hour: 19,
    minute: 10,
    items: makeItems([
      ['spice-item-7-combo-2p', 'Hyderabadi Chicken Dum Biryani (2 Persons)', 580, 1, false, 'cat-biryani', 'Biryani & Rice'],
      ['spice-item-2', 'Chicken 65', 280, 1, false, 'cat-starters', 'Starters'],
    ]),
  },
  {
    key: '10',
    dailyOrderId: 10,
    customerName: 'Divya P.',
    tableId: 'spice-t-3',
    tableNumber: '3',
    status: 'ready',
    orderType: 'dinein',
    orderSource: 'qr',
    note: '',
    ratingSubmitted: false,
    hour: 19,
    minute: 35,
    items: makeItems([
      ['spice-item-1', 'Paneer Tikka', 240, 1, true, 'cat-starters', 'Starters'],
      ['spice-item-11', 'Mango Lassi', 110, 2, true, 'cat-beverages', 'Beverages'],
    ]),
  },
  {
    key: '11',
    dailyOrderId: 11,
    customerName: 'Rohan',
    tableId: 'spice-t-2',
    tableNumber: '2',
    status: 'preparing',
    orderType: 'dinein',
    orderSource: 'qr',
    note: 'Extra butter on naan',
    ratingSubmitted: false,
    hour: 19,
    minute: 50,
    items: makeItems([
      ['spice-item-4', 'Butter Chicken', 340, 1, false, 'cat-mains', 'Main Course'],
      ['spice-item-9', 'Garlic Butter Naan', 65, 2, true, 'cat-breads', 'Indian Breads'],
      ['spice-item-12', 'Fresh Lime Mint Cooler', 85, 1, true, 'cat-beverages', 'Beverages', true],
    ]),
  },
  {
    key: '12',
    dailyOrderId: 12,
    customerName: 'Naveen',
    tableId: 'Takeaway',
    tableNumber: 'Takeaway',
    status: 'preparing',
    orderType: 'dinein',
    orderSource: 'qr',
    isParcel: true,
    note: 'Pack gravy separately',
    ratingSubmitted: false,
    hour: 20,
    minute: 10,
    items: makeItems([
      ['spice-item-5', 'Paneer Butter Masala', 270, 1, true, 'cat-mains', 'Main Course'],
      ['spice-item-9', 'Garlic Butter Naan', 65, 3, true, 'cat-breads', 'Indian Breads'],
    ]),
  },
  {
    key: '13',
    dailyOrderId: 13,
    customerName: 'Meera',
    tableId: 'spice-t-4',
    tableNumber: '4',
    status: 'pending',
    orderType: 'dinein',
    orderSource: 'qr',
    note: 'No onion in starter',
    ratingSubmitted: false,
    hour: 20,
    minute: 25,
    items: makeItems([
      ['spice-item-1', 'Paneer Tikka', 240, 1, true, 'cat-starters', 'Starters'],
      ['spice-item-11', 'Mango Lassi', 110, 2, true, 'cat-beverages', 'Beverages'],
    ]),
  },
  {
    key: '14',
    dailyOrderId: 14,
    customerName: 'Rahul G.',
    customerPhone: '9701122334',
    tableId: 'Delivery',
    tableNumber: 'Delivery',
    status: 'pending',
    orderType: 'delivery',
    orderSource: 'whatsapp',
    deliveryFee: 20,
    platformFee: 5,
    address: {
      id: 'addr-demo-4',
      title: 'Home',
      name: 'Rahul G.',
      phone: '9701122334',
      address: 'Apex Heights, Flat 104',
      street: 'Road No. 12, Banjara Hills',
      town: 'Banjara Hills',
      pincode: '500034',
    },
    note: 'Ring bell twice',
    ratingSubmitted: false,
    hour: 20,
    minute: 40,
    items: makeItems([
      ['spice-item-7-combo-1p', 'Hyderabadi Chicken Dum Biryani (1 Person)', 320, 2, false, 'cat-biryani', 'Biryani & Rice'],
      ['spice-item-13', 'Gulab Jamun (2 Pcs)', 90, 1, true, 'cat-desserts', 'Desserts'],
    ]),
  },
  {
    key: '15',
    dailyOrderId: 15,
    customerName: 'Tanvi S.',
    tableId: 'spice-t-5',
    tableNumber: '5',
    status: 'cancelled',
    orderType: 'dinein',
    orderSource: 'qr',
    note: 'Guest changed table',
    ratingSubmitted: false,
    hour: 16,
    minute: 10,
    items: makeItems([
      ['spice-item-3', 'Crispy Corn Pepper', 180, 1, true, 'cat-starters', 'Starters'],
    ]),
  },
];

export function isStaticDemoOrderId(orderId: string): boolean {
  return orderId.startsWith('demo-static-');
}

export function buildStaticDemoOrdersForDate(dateStr: string): Order[] {
  return STATIC_ORDER_TEMPLATES.map((tpl) => {
    const subtotal = tpl.items.reduce((sum, item) => sum + item.price * item.qty, 0);
    const taxes = Math.round(subtotal * 0.05 * 100) / 100;
    const deliveryFee = tpl.deliveryFee || 0;
    const platformFee = tpl.platformFee || 0;
    const totalAmount = Math.round((subtotal + taxes + deliveryFee + platformFee) * 100) / 100;
    const createdAt = istTimestamp(dateStr, tpl.hour, tpl.minute);

    const timeline: NonNullable<Order['timeline']> = { orderedAt: createdAt };
    if (tpl.status !== 'pending' && tpl.status !== 'cancelled') {
      timeline.acceptedAt = istTimestamp(dateStr, tpl.hour, Math.min(59, tpl.minute + 2));
    }
    if (['preparing', 'ready', 'served', 'completed', 'out_for_delivery', 'delivered'].includes(tpl.status)) {
      timeline.preparingAt = istTimestamp(dateStr, tpl.hour, Math.min(59, tpl.minute + 5));
    }
    if (['ready', 'served', 'completed', 'out_for_delivery', 'delivered'].includes(tpl.status)) {
      timeline.readyAt = istTimestamp(dateStr, tpl.hour, Math.min(59, tpl.minute + 12));
    }
    if (['out_for_delivery', 'delivered'].includes(tpl.status)) {
      timeline.pickedUpAt = istTimestamp(dateStr, tpl.hour, Math.min(59, tpl.minute + 16));
    }
    if (['served', 'completed', 'delivered'].includes(tpl.status)) {
      timeline.deliveredAt = istTimestamp(dateStr, tpl.hour, Math.min(59, tpl.minute + 22));
    }

    return {
      id: `demo-static-${dateStr}-${tpl.key}`,
      dailyOrderId: tpl.dailyOrderId,
      orderDate: dateStr,
      customerId: `demo-guest-${tpl.key}`,
      customerName: tpl.customerName,
      ...(tpl.customerPhone ? { customerPhone: tpl.customerPhone } : {}),
      tableId: tpl.tableId,
      tableNumber: tpl.tableNumber,
      items: tpl.items,
      subtotal,
      taxes,
      deliveryFee,
      platformFee,
      total: totalAmount,
      totalAmount,
      status: tpl.status,
      note: tpl.note,
      ratingSubmitted: tpl.ratingSubmitted,
      orderType: tpl.orderType,
      orderSource: tpl.orderSource,
      isParcel: Boolean(tpl.isParcel),
      address: tpl.address || null,
      timeline,
      createdAt,
      updatedAt: createdAt,
    };
  });
}

export function buildStaticDemoOrdersForRange(startDate: string, endDate: string): Order[] {
  return getDateList(startDate, endDate).flatMap((d) => buildStaticDemoOrdersForDate(d));
}

/**
 * Merges static daily demo orders with live Firestore orders for `preview-spice-restaurant`.
 * Live Firestore orders (and any Firestore status overrides for a static order ID) always win.
 */
export function mergeOrdersWithStaticDemo(
  restaurantId: string | null,
  startDate: string,
  endDate: string,
  liveOrders: Order[]
): Order[] {
  const filteredLive = liveOrders.filter(
    (o) => o.orderDate && o.orderDate >= startDate && o.orderDate <= endDate
  );

  if (!isPreviewRestaurantId(restaurantId)) {
    return filteredLive;
  }

  const staticOrders = buildStaticDemoOrdersForRange(startDate, endDate);
  const byId = new Map<string, Order>();

  staticOrders.forEach((o) => byId.set(o.id, o));
  filteredLive.forEach((o) => byId.set(o.id, o));

  return Array.from(byId.values()).sort((a, b) => {
    const timeA = typeof a.createdAt?.toMillis === 'function' ? a.createdAt.toMillis() : 0;
    const timeB = typeof b.createdAt?.toMillis === 'function' ? b.createdAt.toMillis() : 0;
    return timeB - timeA;
  });
}

// ─── Static Daily / Weekly / Monthly Analytics (Identical Every Day) ─────────

const STATIC_HOURLY_REVENUE: Record<string, number> = {
  '11': 540,
  '12': 1420,
  '13': 2380,
  '14': 1760,
  '15': 690,
  '18': 1140,
  '19': 2640,
  '20': 3290,
  '21': 2720,
  '22': 1240,
};

const STATIC_TOP_ITEMS: Record<string, number> = {
  'Hyderabadi Chicken Dum Biryani': 11,
  'Butter Chicken': 8,
  'Paneer Butter Masala': 7,
  'Garlic Butter Naan': 19,
  'Paneer Tikka': 6,
  'Chicken 65': 5,
  'Mango Lassi': 9,
  'Gulab Jamun (2 Pcs)': 6,
};

const STATIC_TOP_ITEMS_REVENUE: Record<string, number> = {
  'Hyderabadi Chicken Dum Biryani': 3520,
  'Butter Chicken': 2720,
  'Paneer Butter Masala': 1890,
  'Garlic Butter Naan': 1235,
  'Paneer Tikka': 1440,
  'Chicken 65': 1400,
  'Mango Lassi': 990,
  'Gulab Jamun (2 Pcs)': 540,
};

const STATIC_CATEGORY_REVENUE: Record<string, number> = {
  'Biryani & Rice': 4850,
  'Main Course': 5180,
  'Starters': 3240,
  'Indian Breads': 1680,
  'Beverages': 1520,
  'Desserts': 1350,
};

const STATIC_CATEGORY_ITEMS: Record<string, number> = {
  'Biryani & Rice': 16,
  'Main Course': 18,
  'Starters': 14,
  'Indian Breads': 26,
  'Beverages': 15,
  'Desserts': 12,
};

const STATIC_DAILY_REVENUE = Object.values(STATIC_HOURLY_REVENUE).reduce((s, v) => s + v, 0); // ₹17,820
const STATIC_COMPLETED_ORDERS = 24;
const STATIC_CANCELLED_ORDERS = 1;
const STATIC_TOTAL_ORDERS = STATIC_COMPLETED_ORDERS + STATIC_CANCELLED_ORDERS; // 25
const STATIC_ITEMS_COUNT = Object.values(STATIC_CATEGORY_ITEMS).reduce((s, v) => s + v, 0); // 101

export function buildStaticDayAnalytics(dateStr: string): DayAnalytics {
  const dayOfWeek = DAYS[new Date(`${dateStr}T00:00:00Z`).getUTCDay()] || 'mon';
  return {
    date: dateStr,
    dayOfWeek,
    totalOrders: STATIC_TOTAL_ORDERS,
    completedOrders: STATIC_COMPLETED_ORDERS,
    cancelledOrders: STATIC_CANCELLED_ORDERS,
    totalRevenue: STATIC_DAILY_REVENUE,
    averageOrderValue: Math.round(STATIC_DAILY_REVENUE / STATIC_COMPLETED_ORDERS),
    peakHour: '20:00',
    bestHour: '20:00',
    highestSingleOrder: 1890,
    bestSellingItem: 'Hyderabadi Chicken Dum Biryani',
    hourlyRevenue: { ...STATIC_HOURLY_REVENUE },
    topItems: { ...STATIC_TOP_ITEMS },
    topItemsRevenue: { ...STATIC_TOP_ITEMS_REVENUE },
    categoryRevenue: { ...STATIC_CATEGORY_REVENUE },
    categoryItems: { ...STATIC_CATEGORY_ITEMS },
    repeatCustomers: 7,
    averageItemsPerOrder: Math.round((STATIC_ITEMS_COUNT / STATIC_COMPLETED_ORDERS) * 10) / 10,
    itemsCountSum: STATIC_ITEMS_COUNT,
    insights: [],
  };
}

export function buildStaticWeekAnalytics(dates: string[]): DayAnalytics[] {
  return dates.map((d) => buildStaticDayAnalytics(d));
}

export function buildStaticMonthAnalytics(monthStr: string): MonthAnalytics {
  const [yr, mo] = monthStr.split('-').map(Number);
  const daysInMonth = yr && mo ? new Date(Date.UTC(yr, mo, 0)).getUTCDate() : 30;
  const nowIST = new Date(Date.now() + 330 * 60000);
  const todayMonth = nowIST.toISOString().slice(0, 7);
  const daysElapsed = monthStr === todayMonth ? nowIST.getUTCDate() : daysInMonth;

  const uniqueDates: string[] = [];
  const dailyRevenueTrend: Record<string, number> = {};
  const weekdayRevenue: Record<string, number> = {};
  const weekdayCounts: Record<string, number> = {};

  for (let day = 1; day <= daysElapsed; day++) {
    const dStr = `${monthStr}-${String(day).padStart(2, '0')}`;
    uniqueDates.push(dStr);
    dailyRevenueTrend[dStr] = STATIC_DAILY_REVENUE;
    const dow = DAYS[new Date(`${dStr}T00:00:00Z`).getUTCDay()] || 'mon';
    weekdayRevenue[dow] = (weekdayRevenue[dow] || 0) + STATIC_DAILY_REVENUE;
    weekdayCounts[dow] = (weekdayCounts[dow] || 0) + 1;
  }

  const weekdayAverages: Record<string, number> = {};
  DAYS.forEach((dow) => {
    weekdayAverages[dow] = STATIC_DAILY_REVENUE;
  });

  const topItems: Record<string, number> = {};
  Object.entries(STATIC_TOP_ITEMS).forEach(([k, v]) => { topItems[k] = v * daysElapsed; });

  const topItemsRevenue: Record<string, number> = {};
  Object.entries(STATIC_TOP_ITEMS_REVENUE).forEach(([k, v]) => { topItemsRevenue[k] = v * daysElapsed; });

  const categoryRevenue: Record<string, number> = {};
  Object.entries(STATIC_CATEGORY_REVENUE).forEach(([k, v]) => { categoryRevenue[k] = v * daysElapsed; });

  const hourlyRevenue: Record<string, number> = {};
  Object.entries(STATIC_HOURLY_REVENUE).forEach(([h, v]) => { hourlyRevenue[h] = v * daysElapsed; });

  return {
    month: monthStr,
    daysElapsed,
    totalRevenue: STATIC_DAILY_REVENUE * daysElapsed,
    totalOrders: STATIC_TOTAL_ORDERS * daysElapsed,
    topItems,
    topItemsRevenue,
    categoryRevenue,
    weekdayAverages,
    weekdayRevenue,
    weekdayCounts,
    uniqueDates,
    bestDay: uniqueDates[uniqueDates.length - 1] || `${monthStr}-01`,
    highestRevenueDay: STATIC_DAILY_REVENUE,
    dailyRevenueTrend,
    lastUpdated: uniqueDates[uniqueDates.length - 1] || `${monthStr}-01`,
    bestHour: '20:00',
    peakHour: '20:00',
    highestSingleOrder: 1890,
    hourlyRevenue,
    repeatCustomers: 7 * daysElapsed,
    averageItemsPerOrder: Math.round((STATIC_ITEMS_COUNT / STATIC_COMPLETED_ORDERS) * 10) / 10,
    itemsCountSum: STATIC_ITEMS_COUNT * daysElapsed,
  };
}

// ─── Static Demo Ratings ─────────────────────────────────────────────────────

export function buildStaticDemoRatings(todayStr: string): Rating[] {
  return [
    {
      id: 'demo-static-rat-01',
      orderId: `demo-static-${todayStr}-01`,
      customerName: 'Ananya',
      tableNumber: '1',
      stars: 5,
      comment: 'Paneer Butter Masala and Garlic Naan were super fresh and arrived quickly!',
      rewardClaimed: 'dessert',
      verified: true,
      createdAt: istTimestamp(todayStr, 11, 45),
    },
    {
      id: 'demo-static-rat-02',
      orderId: `demo-static-${todayStr}-02`,
      customerName: 'Vikram Reddy',
      tableNumber: '3',
      stars: 5,
      comment: 'Hyderabadi Chicken Dum Biryani combo for 2 was generous and aromatic.',
      rewardClaimed: 'discount',
      verified: true,
      createdAt: istTimestamp(todayStr, 12, 35),
    },
    {
      id: 'demo-static-rat-03',
      orderId: `demo-static-${todayStr}-03`,
      customerName: 'Priya Sharma',
      tableNumber: 'Delivery',
      stars: 4,
      comment: 'Hot delivery and neat packaging. Loved the Butter Chicken.',
      rewardClaimed: null,
      verified: false,
      createdAt: istTimestamp(todayStr, 13, 5),
    },
    {
      id: 'demo-static-rat-04',
      orderId: `demo-static-${todayStr}-04`,
      customerName: 'Karthik Nair',
      tableNumber: '5',
      stars: 5,
      comment: 'Ordering from the table QR without waiting was so convenient!',
      rewardClaimed: 'dessert',
      verified: false,
      createdAt: istTimestamp(todayStr, 13, 50),
    },
  ];
}

export function mergeRatingsWithStaticDemo(
  restaurantId: string | null,
  todayStr: string,
  liveRatings: Rating[]
): Rating[] {
  if (!isPreviewRestaurantId(restaurantId)) return liveRatings;

  const byId = new Map<string, Rating>();
  buildStaticDemoRatings(todayStr).forEach((r) => byId.set(r.id, r));
  liveRatings.forEach((r) => byId.set(r.id, r));

  return Array.from(byId.values()).sort((a, b) => {
    const timeA = typeof a.createdAt?.toMillis === 'function' ? a.createdAt.toMillis() : 0;
    const timeB = typeof b.createdAt?.toMillis === 'function' ? b.createdAt.toMillis() : 0;
    return timeB - timeA;
  });
}

