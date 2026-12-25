import fs from 'node:fs';
import path from 'node:path';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

// Load .env.local if present
function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, 'utf-8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let value = line.slice(eqIdx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

loadEnvFile(path.resolve('.env.local'));

const projectId = process.env.FIREBASE_PROJECT_ID;
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

if (!projectId || !clientEmail || !privateKey) {
  console.error(
    'Missing FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, or FIREBASE_PRIVATE_KEY in .env.local.'
  );
  process.exit(1);
}

initializeApp({
  credential: cert({ projectId, clientEmail, privateKey }),
});

const db = getFirestore();
const RESTAURANT_ID = 'preview-spice-restaurant';
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

function getTodayIST() {
  const istTime = new Date(Date.now() + 330 * 60000);
  return istTime.toISOString().split('T')[0];
}

function dateOffsetIST(daysAgo) {
  const istTime = new Date(Date.now() + 330 * 60000 - daysAgo * 86400000);
  return istTime.toISOString().split('T')[0];
}

function minsAgo(m) {
  return Timestamp.fromDate(new Date(Date.now() - m * 60000));
}

function createOrderItems(list) {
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

function buildTodayOrders(todayStr) {
  const raw = [
    {
      id: 'demo-order-01',
      dailyOrderId: 1,
      customerName: 'Ananya',
      tableId: 'spice-t-1',
      tableNumber: '1',
      status: 'completed',
      orderType: 'dinein',
      orderSource: 'qr',
      note: 'Less oil, medium spice',
      ratingSubmitted: true,
      mins: 245,
      items: createOrderItems([
        ['spice-item-5', 'Paneer Butter Masala', 270, 1, true, 'cat-mains', 'Main Course'],
        ['spice-item-9', 'Garlic Butter Naan', 65, 3, true, 'cat-breads', 'Indian Breads'],
        ['spice-item-13', 'Gulab Jamun (2 Pcs)', 90, 1, true, 'cat-desserts', 'Desserts'],
      ]),
    },
    {
      id: 'demo-order-02',
      dailyOrderId: 2,
      customerName: 'Vikram Reddy',
      tableId: 'spice-t-3',
      tableNumber: '3',
      status: 'completed',
      orderType: 'dinein',
      orderSource: 'qr',
      note: 'Family combo',
      ratingSubmitted: true,
      mins: 210,
      items: createOrderItems([
        ['spice-item-7-combo-2p', 'Hyderabadi Chicken Dum Biryani (2 Persons)', 580, 1, false, 'cat-biryani', 'Biryani & Rice'],
        ['spice-item-2', 'Chicken 65', 280, 1, false, 'cat-starters', 'Starters'],
        ['spice-item-12', 'Fresh Lime Mint Cooler', 85, 2, true, 'cat-beverages', 'Beverages'],
      ]),
    },
    {
      id: 'demo-order-03',
      dailyOrderId: 3,
      customerName: 'Priya Sharma',
      tableId: 'Delivery',
      tableNumber: 'Delivery',
      customerPhone: '9848011223',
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
      mins: 185,
      items: createOrderItems([
        ['spice-item-4', 'Butter Chicken', 340, 1, false, 'cat-mains', 'Main Course'],
        ['spice-item-8', 'Veg Dum Biryani', 250, 1, true, 'cat-biryani', 'Biryani & Rice'],
        ['spice-item-10', 'Tandoori Roti', 40, 4, true, 'cat-breads', 'Indian Breads'],
      ]),
    },
    {
      id: 'demo-order-04',
      dailyOrderId: 4,
      customerName: 'Karthik Nair',
      tableId: 'spice-t-5',
      tableNumber: '5',
      status: 'completed',
      orderType: 'dinein',
      orderSource: 'qr',
      note: 'Extra spicy biryani',
      ratingSubmitted: true,
      mins: 155,
      items: createOrderItems([
        ['spice-item-7-combo-4p', 'Hyderabadi Chicken Dum Biryani (4 Persons)', 1090, 1, false, 'cat-biryani', 'Biryani & Rice'],
        ['spice-item-1', 'Paneer Tikka', 240, 1, true, 'cat-starters', 'Starters'],
        ['spice-item-11', 'Mango Lassi', 110, 4, true, 'cat-beverages', 'Beverages'],
      ]),
    },
    {
      id: 'demo-order-05',
      dailyOrderId: 5,
      customerName: 'Sneha Rao',
      tableId: 'Delivery',
      tableNumber: 'Delivery',
      customerPhone: '9000123456',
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
      mins: 130,
      items: createOrderItems([
        ['spice-item-1', 'Paneer Tikka', 240, 1, true, 'cat-starters', 'Starters'],
        ['spice-item-6', 'Dal Tadka', 210, 1, true, 'cat-mains', 'Main Course'],
        ['spice-item-9', 'Garlic Butter Naan', 65, 2, true, 'cat-breads', 'Indian Breads'],
      ]),
    },
    {
      id: 'demo-order-06',
      dailyOrderId: 6,
      customerName: 'Arjun Mehta',
      tableId: 'spice-t-vip',
      tableNumber: 'VIP',
      status: 'served',
      orderType: 'dinein',
      orderSource: 'qr',
      note: 'Birthday table',
      ratingSubmitted: false,
      mins: 95,
      items: createOrderItems([
        ['spice-item-4', 'Butter Chicken', 340, 2, false, 'cat-mains', 'Main Course'],
        ['spice-item-5', 'Paneer Butter Masala', 270, 1, true, 'cat-mains', 'Main Course'],
        ['spice-item-9', 'Garlic Butter Naan', 65, 4, true, 'cat-breads', 'Indian Breads'],
        ['spice-item-14', 'Double Ka Meetha', 120, 2, true, 'cat-desserts', 'Desserts', true],
      ]),
    }
  ];

  return raw.map((o) => {
    const subtotal = o.items.reduce((s, i) => s + i.price * i.qty, 0);
    const taxes = Math.round(subtotal * 0.05 * 100) / 100;
    const deliveryFee = o.deliveryFee || 0;
    const platformFee = o.platformFee || 0;
    const totalAmount = Math.round((subtotal + taxes + deliveryFee + platformFee) * 100) / 100;
    const createdAt = minsAgo(o.mins);
    const timeline = { orderedAt: createdAt };
    if (o.status !== 'pending' && o.status !== 'cancelled') timeline.acceptedAt = minsAgo(Math.max(1, o.mins - 2));
    if (['preparing', 'ready', 'served', 'completed', 'out_for_delivery', 'delivered'].includes(o.status)) {
      timeline.preparingAt = minsAgo(Math.max(1, o.mins - 4));
    }
    if (['ready', 'served', 'completed', 'out_for_delivery', 'delivered'].includes(o.status)) {
      timeline.readyAt = minsAgo(Math.max(1, o.mins - 12));
    }
    if (['out_for_delivery', 'delivered'].includes(o.status)) {
      timeline.pickedUpAt = minsAgo(Math.max(1, o.mins - 16));
    }
    if (['served', 'completed', 'delivered'].includes(o.status)) {
      timeline.deliveredAt = minsAgo(Math.max(1, o.mins - 20));
    }

    return {
      id: o.id,
      dailyOrderId: o.dailyOrderId,
      orderDate: todayStr,
      customerId: `demo-guest-${o.dailyOrderId}`,
      customerName: o.customerName,
      ...(o.customerPhone ? { customerPhone: o.customerPhone } : {}),
      tableId: o.tableId,
      tableNumber: o.tableNumber,
      items: o.items,
      subtotal,
      taxes,
      deliveryFee,
      platformFee,
      total: totalAmount,
      totalAmount,
      status: o.status,
      note: o.note,
      ratingSubmitted: o.ratingSubmitted,
      orderType: o.orderType,
      orderSource: o.orderSource,
      isParcel: Boolean(o.isParcel),
      address: o.address || null,
      timeline,
      createdAt,
      updatedAt: minsAgo(Math.max(1, o.mins - 3)),
    };
  });
}

function buildDashboardSnapshot(todayStr, orders) {
  const completed = orders.filter(
    (o) => o.status !== 'cancelled' && ['completed', 'served', 'delivered'].includes(o.status)
  );
  const todayRevenue = Math.round(completed.reduce((s, o) => s + o.totalAmount, 0) * 100) / 100;
  const validOrders = orders.filter((o) => o.status !== 'cancelled');
  const whatsappOrders = validOrders.filter((o) => o.orderSource === 'whatsapp');

  const itemQtyMap = {};
  validOrders.forEach((o) => {
    o.items.forEach((item) => {
      if (!itemQtyMap[item.itemId]) itemQtyMap[item.itemId] = { name: item.name, qty: 0 };
      itemQtyMap[item.itemId].qty += item.qty;
    });
  });

  const metrics = {
    todayRevenue,
    todayOrdersCount: validOrders.length,
    averageOrderValue: validOrders.length > 0 ? Math.round((todayRevenue / validOrders.length) * 100) / 100 : 0,
    pendingCount: orders.filter((o) => o.status === 'pending').length,
    preparingCount: orders.filter((o) => o.status === 'preparing').length,
    readyCount: orders.filter((o) => o.status === 'ready').length,
    servedCount: orders.filter((o) => o.status === 'served' || o.status === 'completed').length,
    outForDeliveryCount: orders.filter((o) => o.status === 'out_for_delivery').length,
    deliveredCount: orders.filter((o) => o.status === 'delivered').length,
    cancelledCount: orders.filter((o) => o.status === 'cancelled').length,
    dineInCount: validOrders.filter((o) => o.orderType !== 'delivery').length,
    deliveryCount: validOrders.filter((o) => o.orderType === 'delivery').length,
    whatsappCount: whatsappOrders.length,
    whatsappRevenue: Math.round(
      whatsappOrders
        .filter((o) => ['delivered', 'completed', 'served'].includes(o.status))
        .reduce((s, o) => s + o.totalAmount, 0) * 100
    ) / 100,
    topItems: Object.values(itemQtyMap).sort((a, b) => b.qty - a.qty).slice(0, 5),
    recentOrders: orders.slice(0, 5),
    activeTablesCount: new Set(
      orders.filter((o) => o.orderType !== 'delivery' && o.tableNumber).map((o) => o.tableNumber)
    ).size,
  };

  return {
    date: todayStr,
    metrics,
    orders: orders.map((o) => ({
      id: o.id,
      dailyOrderId: o.dailyOrderId,
      customerName: o.customerName,
      customerPhone: o.customerPhone || '',
      orderType: o.orderType,
      status: o.status,
      totalAmount: o.totalAmount,
      createdAt: o.createdAt,
      items: o.items,
      tableId: o.tableId,
      tableNumber: o.tableNumber,
      orderDate: o.orderDate,
      address: o.address,
    })),
    updatedAt: Timestamp.now(),
  };
}

function buildDailyAnalyticsFromPattern(dateStr, scale, dayIdx) {
  const dayOfWeek = DAYS[new Date(dateStr + 'T00:00:00Z').getUTCDay()] || 'mon';
  const isWeekend = dayOfWeek === 'fri' || dayOfWeek === 'sat' || dayOfWeek === 'sun';
  const mult = scale * (isWeekend ? 1.28 : 0.94);

  const r = (n) => Math.round(n * mult);

  const hourlyRevenue = {
    '11': r(420),
    '12': r(1280),
    '13': r(2150),
    '14': r(1640),
    '15': r(620),
    '18': r(980),
    '19': r(2480),
    '20': r(3120),
    '21': r(2640),
    '22': r(1150),
  };

  const topItems = {
    'Hyderabadi Chicken Dum Biryani': Math.max(2, Math.round((9 + (dayIdx % 4)) * mult)),
    'Butter Chicken': Math.max(2, Math.round((7 + (dayIdx % 3)) * mult)),
    'Paneer Butter Masala': Math.max(2, Math.round((6 + ((dayIdx + 1) % 3)) * mult)),
    'Garlic Butter Naan': Math.max(4, Math.round((16 + (dayIdx % 5)) * mult)),
    'Paneer Tikka': Math.max(2, Math.round((5 + (dayIdx % 3)) * mult)),
    'Chicken 65': Math.max(1, Math.round((4 + (dayIdx % 2)) * mult)),
    'Mango Lassi': Math.max(2, Math.round((8 + (dayIdx % 3)) * mult)),
    'Gulab Jamun (2 Pcs)': Math.max(1, Math.round((5 + (dayIdx % 2)) * mult)),
  };

  const priceLookup = {
    'Hyderabadi Chicken Dum Biryani': 320,
    'Butter Chicken': 340,
    'Paneer Butter Masala': 270,
    'Garlic Butter Naan': 65,
    'Paneer Tikka': 240,
    'Chicken 65': 280,
    'Mango Lassi': 110,
    'Gulab Jamun (2 Pcs)': 90,
  };

  const topItemsRevenue = {};
  Object.entries(topItems).forEach(([k, qty]) => {
    topItemsRevenue[k] = qty * priceLookup[k];
  });

  const categoryRevenue = {
    'Biryani & Rice': topItemsRevenue['Hyderabadi Chicken Dum Biryani'] + r(750),
    'Main Course': topItemsRevenue['Butter Chicken'] + topItemsRevenue['Paneer Butter Masala'] + r(420),
    'Starters': topItemsRevenue['Paneer Tikka'] + topItemsRevenue['Chicken 65'] + r(360),
    'Indian Breads': topItemsRevenue['Garlic Butter Naan'] + r(240),
    'Beverages': topItemsRevenue['Mango Lassi'] + r(255),
    'Desserts': topItemsRevenue['Gulab Jamun (2 Pcs)'] + r(240),
  };

  const categoryItems = {
    'Biryani & Rice': topItems['Hyderabadi Chicken Dum Biryani'] + 3,
    'Main Course': topItems['Butter Chicken'] + topItems['Paneer Butter Masala'] + 2,
    'Starters': topItems['Paneer Tikka'] + topItems['Chicken 65'] + 2,
    'Indian Breads': topItems['Garlic Butter Naan'] + 6,
    'Beverages': topItems['Mango Lassi'] + 3,
    'Desserts': topItems['Gulab Jamun (2 Pcs)'] + 2,
  };

  const totalRevenue = Object.values(hourlyRevenue).reduce((s, v) => s + v, 0);
  const completedOrders = Math.max(8, Math.round(totalRevenue / 690));
  const cancelledOrders = dayIdx % 3 === 0 ? 1 : 0;
  const totalOrders = completedOrders + cancelledOrders;
  const itemsCountSum = Object.values(categoryItems).reduce((s, v) => s + v, 0);

  return {
    date: dateStr,
    dayOfWeek,
    totalOrders,
    completedOrders,
    cancelledOrders,
    totalRevenue,
    averageOrderValue: Math.round(totalRevenue / completedOrders),
    peakHour: '20:00',
    bestHour: '20:00',
    highestSingleOrder: r(1890),
    bestSellingItem: 'Hyderabadi Chicken Dum Biryani',
    hourlyRevenue,
    topItems,
    topItemsRevenue,
    categoryRevenue,
    categoryItems,
    repeatCustomers: Math.max(2, Math.round(completedOrders * 0.28)),
    averageItemsPerOrder: Math.round((itemsCountSum / completedOrders) * 10) / 10,
    itemsCountSum,
    insights: [],
  };
}

function buildTodayAnalytics(todayStr, todayOrders) {
  const completed = todayOrders.filter(
    (o) => o.status !== 'cancelled' && ['completed', 'served', 'delivered'].includes(o.status)
  );
  const cancelledOrders = todayOrders.filter((o) => o.status === 'cancelled').length;
  const totalRevenue = Math.round(completed.reduce((s, o) => s + o.totalAmount, 0));
  const highestSingleOrder = completed.reduce((max, o) => Math.max(max, Math.round(o.totalAmount)), 0);

  const hourlyRevenue = {};
  const topItems = {};
  const topItemsRevenue = {};
  const categoryRevenue = {};
  const categoryItems = {};
  let itemsCountSum = 0;

  completed.forEach((o) => {
    const ms = o.createdAt.toMillis();
    const istHour = String(new Date(ms + 330 * 60000).getUTCHours()).padStart(2, '0');
    hourlyRevenue[istHour] = (hourlyRevenue[istHour] || 0) + Math.round(o.totalAmount);

    o.items.forEach((item) => {
      topItems[item.name] = (topItems[item.name] || 0) + item.qty;
      topItemsRevenue[item.name] = (topItemsRevenue[item.name] || 0) + item.price * item.qty;
      const cat = item.categoryName || 'General';
      categoryRevenue[cat] = (categoryRevenue[cat] || 0) + item.price * item.qty;
      categoryItems[cat] = (categoryItems[cat] || 0) + item.qty;
      itemsCountSum += item.qty;
    });
  });

  // Add earlier lunch hours for a smooth visual chart
  const fullHourly = {
    '10': 580,
    '11': 1120,
    '12': 1940,
    '13': 2650,
    ...hourlyRevenue,
  };

  let peakHour = '13:00';
  let maxHourRev = 0;
  Object.entries(fullHourly).forEach(([h, rev]) => {
    if (rev > maxHourRev) {
      maxHourRev = rev;
      peakHour = `${h}:00`;
    }
  });

  let bestSellingItem = 'Hyderabadi Chicken Dum Biryani';
  let maxQty = 0;
  Object.entries(topItems).forEach(([name, qty]) => {
    if (qty > maxQty) {
      maxQty = qty;
      bestSellingItem = name;
    }
  });

  const dayOfWeek = DAYS[new Date(todayStr + 'T00:00:00Z').getUTCDay()] || 'mon';

  return {
    date: todayStr,
    dayOfWeek,
    totalOrders: todayOrders.length,
    completedOrders: completed.length,
    cancelledOrders,
    totalRevenue,
    averageOrderValue: completed.length > 0 ? Math.round(totalRevenue / completed.length) : 0,
    peakHour,
    bestHour: peakHour,
    highestSingleOrder,
    bestSellingItem,
    hourlyRevenue: fullHourly,
    topItems,
    topItemsRevenue,
    categoryRevenue,
    categoryItems,
    repeatCustomers: 3,
    averageItemsPerOrder: completed.length > 0 ? Math.round((itemsCountSum / completed.length) * 10) / 10 : 0,
    itemsCountSum,
    insights: [],
  };
}

function aggregateMonthly(monthStr, dailyDocs) {
  let totalRevenue = 0;
  let totalOrders = 0;
  let itemsCountSum = 0;
  let repeatCustomers = 0;
  let highestSingleOrder = 0;
  let highestRevenueDay = 0;
  let bestDay = '';

  const topItems = {};
  const topItemsRevenue = {};
  const categoryRevenue = {};
  const dailyRevenueTrend = {};
  const weekdayRevenue = {};
  const weekdayCounts = {};
  const hourlyRevenue = {};

  for (const d of dailyDocs) {
    totalRevenue += d.totalRevenue;
    totalOrders += d.totalOrders;
    itemsCountSum += d.itemsCountSum || 0;
    repeatCustomers += d.repeatCustomers || 0;
    highestSingleOrder = Math.max(highestSingleOrder, d.highestSingleOrder || 0);
    dailyRevenueTrend[d.date] = d.totalRevenue;

    if (d.totalRevenue >= highestRevenueDay) {
      highestRevenueDay = d.totalRevenue;
      bestDay = d.date;
    }

    Object.entries(d.topItems || {}).forEach(([k, v]) => { topItems[k] = (topItems[k] || 0) + v; });
    Object.entries(d.topItemsRevenue || {}).forEach(([k, v]) => { topItemsRevenue[k] = (topItemsRevenue[k] || 0) + v; });
    Object.entries(d.categoryRevenue || {}).forEach(([k, v]) => { categoryRevenue[k] = (categoryRevenue[k] || 0) + v; });
    Object.entries(d.hourlyRevenue || {}).forEach(([h, v]) => { hourlyRevenue[h] = (hourlyRevenue[h] || 0) + v; });

    weekdayRevenue[d.dayOfWeek] = (weekdayRevenue[d.dayOfWeek] || 0) + d.totalRevenue;
    weekdayCounts[d.dayOfWeek] = (weekdayCounts[d.dayOfWeek] || 0) + 1;
  }

  const weekdayAverages = {};
  DAYS.forEach((day) => {
    const sum = weekdayRevenue[day] || 0;
    const count = weekdayCounts[day] || 1;
    weekdayAverages[day] = Math.round(sum / count);
  });

  let bestHour = '20:00';
  let maxH = 0;
  Object.entries(hourlyRevenue).forEach(([h, v]) => {
    if (v > maxH) {
      maxH = v;
      bestHour = `${h}:00`;
    }
  });

  return {
    month: monthStr,
    daysElapsed: dailyDocs.length,
    totalRevenue,
    totalOrders,
    topItems,
    topItemsRevenue,
    categoryRevenue,
    weekdayAverages,
    weekdayRevenue,
    weekdayCounts,
    uniqueDates: dailyDocs.map((d) => d.date).sort(),
    bestDay,
    highestRevenueDay,
    dailyRevenueTrend,
    lastUpdated: dailyDocs[dailyDocs.length - 1]?.date || monthStr,
    bestHour,
    peakHour: bestHour,
    highestSingleOrder,
    hourlyRevenue,
    repeatCustomers,
    averageItemsPerOrder: totalOrders > 0 ? Math.round((itemsCountSum / totalOrders) * 10) / 10 : 0,
    itemsCountSum,
  };
}

async function main() {
  const todayStr = getTodayIST();
  const currentMonth = todayStr.slice(0, 7);
  const [yr, mo] = currentMonth.split('-').map(Number);
  const prevMonth = mo === 1 ? `${yr - 1}-12` : `${yr}-${String(mo - 1).padStart(2, '0')}`;

  console.log(`Seeding demo Firestore data for restaurants/${RESTAURANT_ID} (today: ${todayStr})...`);

  const restRef = db.collection('restaurants').doc(RESTAURANT_ID);
  const todayOrders = buildTodayOrders(todayStr);
  const snapshot = buildDashboardSnapshot(todayStr, todayOrders);

  // Build 14 days of analytics (today + past 13 days)
  const dayDocsByMonth = { [currentMonth]: [], [prevMonth]: [] };
  const dailyAnalyticsWrites = [];

  for (let i = 13; i >= 1; i--) {
    const dStr = dateOffsetIST(i);
    const scale = 0.8 + ((i * 7) % 5) * 0.1;
    const docData = buildDailyAnalyticsFromPattern(dStr, scale, i);
    dailyAnalyticsWrites.push(docData);
    const m = dStr.slice(0, 7);
    if (!dayDocsByMonth[m]) dayDocsByMonth[m] = [];
    dayDocsByMonth[m].push(docData);
  }

  const todayAnalytics = buildTodayAnalytics(todayStr, todayOrders);
  dailyAnalyticsWrites.push(todayAnalytics);
  dayDocsByMonth[currentMonth].push(todayAnalytics);

  // Ensure previous month always has a summary doc for pacing comparison
  if ((dayDocsByMonth[prevMonth] || []).length === 0) {
    const prevSample = [
      buildDailyAnalyticsFromPattern(`${prevMonth}-10`, 0.85, 2),
      buildDailyAnalyticsFromPattern(`${prevMonth}-18`, 0.95, 5),
      buildDailyAnalyticsFromPattern(`${prevMonth}-24`, 1.05, 6),
    ];
    dayDocsByMonth[prevMonth] = prevSample;
  }

  const ratings = [
    {
      id: 'demo-rat-01',
      orderId: 'demo-order-01',
      customerName: 'Ananya',
      tableNumber: '1',
      stars: 5,
      comment: 'Paneer Butter Masala and Garlic Naan were super fresh and arrived quickly!',
      rewardClaimed: 'dessert',
      verified: true,
      createdAt: minsAgo(220),
    },
    {
      id: 'demo-rat-02',
      orderId: 'demo-order-02',
      customerName: 'Vikram Reddy',
      tableNumber: '3',
      stars: 5,
      comment: 'Hyderabadi Chicken Dum Biryani combo for 2 was generous and aromatic.',
      rewardClaimed: 'discount',
      verified: true,
      createdAt: minsAgo(180),
    },
    {
      id: 'demo-rat-03',
      orderId: 'demo-order-03',
      customerName: 'Priya Sharma',
      tableNumber: 'Delivery',
      stars: 4,
      comment: 'Hot delivery and neat packaging. Loved the Butter Chicken.',
      rewardClaimed: null,
      verified: false,
      createdAt: minsAgo(150),
    },
    {
      id: 'demo-rat-04',
      orderId: 'demo-order-04',
      customerName: 'Karthik Nair',
      tableNumber: '5',
      stars: 5,
      comment: 'Ordering from the table QR without waiting was so convenient!',
      rewardClaimed: 'dessert',
      verified: false,
      createdAt: minsAgo(120),
    },
  ];

  const batch = db.batch();

  // Orders
  for (const order of todayOrders) {
    const { id, ...data } = order;
    batch.set(restRef.collection('orders').doc(id), data);
  }

  // Daily counter
  batch.set(restRef.collection('dailyCounters').doc(todayStr), { count: todayOrders.length });

  // Dashboard snapshot
  batch.set(restRef.collection('dailySnapshots').doc(todayStr), snapshot);

  // Daily analytics
  for (const dayDoc of dailyAnalyticsWrites) {
    batch.set(restRef.collection('analytics').doc(dayDoc.date), dayDoc);
  }

  // Monthly rollups
  for (const [m, docs] of Object.entries(dayDocsByMonth)) {
    if (docs.length > 0) {
      batch.set(restRef.collection('analyticsMonthly').doc(m), aggregateMonthly(m, docs));
    }
  }

  // Ratings
  for (const rat of ratings) {
    const { id, ...data } = rat;
    batch.set(restRef.collection('ratings').doc(id), data);
  }

  await batch.commit();

  console.log('✅ Demo Firestore seed complete!');
  console.log(`   Restaurant: restaurants/${RESTAURANT_ID}`);
  console.log(`   Today orders: ${todayOrders.length} (completed/served/delivered revenue: ₹${snapshot.metrics.todayRevenue})`);
  console.log(`   Daily analytics docs: ${dailyAnalyticsWrites.length}`);
  console.log(`   Monthly rollup docs: ${Object.keys(dayDocsByMonth).join(', ')}`);
  console.log(`   Ratings: ${ratings.length}`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('❌ Demo seed failed:', err);
    process.exit(1);
  });

