import {
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  updateDoc,
  writeBatch,
  Timestamp,
  increment,
  collection,
  query,
  where,
  limit,
  onSnapshot
} from 'firebase/firestore';
import { db } from './config';
import type { Order, DayAnalytics, MonthAnalytics } from '../types';
import { mergeOrdersWithStaticDemo } from '../lib/demoSeedData';
import { isPreviewRestaurantId } from '../lib/previewData';

const DAYS_OF_WEEK = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;

function isCompletedStatus(status: Order['status']): boolean {
  return status === 'completed' || status === 'served' || status === 'delivered';
}

export function getOrderDateIST(order: Partial<Order>): string {
  if (typeof order.orderDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(order.orderDate)) {
    return order.orderDate;
  }
  const dateObj = parseTimestamp(order.createdAt);
  const istTime = new Date(dateObj.getTime() + 330 * 60000);
  return istTime.toISOString().split('T')[0];
}

function getOrderAmount(order: Partial<Order>): number {
  return safeNumber(order.totalAmount ?? order.total, 0);
}

/**
 * Compute DayAnalytics purely from real order documents for a single IST date (YYYY-MM-DD).
 */
export function computeDayAnalyticsFromOrders(
  dateStr: string,
  rawOrders: Order[],
  priorCustomerIds?: Set<string>
): DayAnalytics | null {
  const dayOrders = rawOrders.filter((o) => getOrderDateIST(o) === dateStr);
  if (dayOrders.length === 0) return null;

  const completed = dayOrders.filter((o) => isCompletedStatus(o.status));
  const cancelled = dayOrders.filter((o) => o.status === 'cancelled');

  const totalRevenue = Math.round(completed.reduce((sum, o) => sum + getOrderAmount(o), 0) * 100) / 100;
  const highestSingleOrder = completed.reduce((max, o) => Math.max(max, getOrderAmount(o)), 0);

  const hourlyRevenue: Record<string, number> = {};
  const topItems: Record<string, number> = {};
  const topItemsRevenue: Record<string, number> = {};
  const categoryRevenue: Record<string, number> = {};
  const categoryItems: Record<string, number> = {};
  const seenCustomers = new Set<string>(priorCustomerIds ? Array.from(priorCustomerIds) : []);
  let repeatCustomers = 0;
  let itemsCountSum = 0;

  // Process chronologically so repeat customer detection counts subsequent orders
  const sortedCompleted = [...completed].sort((a, b) => {
    return parseTimestamp(a.createdAt).getTime() - parseTimestamp(b.createdAt).getTime();
  });

  sortedCompleted.forEach((o) => {
    const cid = typeof o.customerId === 'string' ? o.customerId.trim() : '';
    if (cid) {
      if (seenCustomers.has(cid)) {
        repeatCustomers += 1;
      } else {
        seenCustomers.add(cid);
      }
    }

    const d = parseTimestamp(o.createdAt);
    const istHour = String(new Date(d.getTime() + 330 * 60000).getUTCHours()).padStart(2, '0');
    const orderTotal = getOrderAmount(o);
    hourlyRevenue[istHour] = Math.round(((hourlyRevenue[istHour] || 0) + orderTotal) * 100) / 100;

    const orderItems = Array.isArray(o.items) ? o.items : [];
    orderItems.forEach((item) => {
      const name = (item.name || 'Unknown Item').trim() || 'Unknown Item';
      const cat = (item.categoryName || 'Uncategorized').trim() || 'Uncategorized';
      const qty = safeNumber(item.qty, 1);
      const price = safeNumber(item.price, 0);

      topItems[name] = (topItems[name] || 0) + qty;
      topItemsRevenue[name] = Math.round(((topItemsRevenue[name] || 0) + price * qty) * 100) / 100;
      categoryRevenue[cat] = Math.round(((categoryRevenue[cat] || 0) + price * qty) * 100) / 100;
      categoryItems[cat] = (categoryItems[cat] || 0) + qty;
      itemsCountSum += qty;
    });
  });

  let peakHour = '--';
  let maxHourRev = 0;
  Object.entries(hourlyRevenue).forEach(([h, rev]) => {
    if (rev > maxHourRev) {
      maxHourRev = rev;
      peakHour = `${h}:00`;
    }
  });

  let bestSellingItem = '--';
  let maxQty = 0;
  Object.entries(topItems).forEach(([name, qty]) => {
    if (qty > maxQty) {
      maxQty = qty;
      bestSellingItem = name;
    }
  });

  const dayOfWeek = DAYS_OF_WEEK[new Date(`${dateStr}T00:00:00Z`).getUTCDay()] || 'mon';

  return {
    date: dateStr,
    dayOfWeek,
    totalOrders: dayOrders.length,
    completedOrders: completed.length,
    cancelledOrders: cancelled.length,
    totalRevenue,
    averageOrderValue: completed.length > 0 ? Math.round(totalRevenue / completed.length) : 0,
    peakHour,
    bestHour: peakHour,
    highestSingleOrder,
    bestSellingItem,
    hourlyRevenue,
    topItems,
    topItemsRevenue,
    categoryRevenue,
    categoryItems,
    repeatCustomers,
    averageItemsPerOrder: completed.length > 0 ? Math.round((itemsCountSum / completed.length) * 10) / 10 : 0,
    itemsCountSum,
    insights: [],
  };
}

/**
 * Aggregate an array of DayAnalytics documents into a single MonthAnalytics object.
 */
export function aggregateDailyDocsToMonth(
  monthStr: string,
  dailyDocs: DayAnalytics[],
  monthOrders?: Order[]
): MonthAnalytics | null {
  if (dailyDocs.length === 0) return null;

  let totalRevenue = 0;
  let totalOrders = 0;
  let completedOrders = 0;
  let cancelledOrders = 0;
  const topItems: Record<string, number> = {};
  const topItemsRevenue: Record<string, number> = {};
  const categoryRevenue: Record<string, number> = {};
  const categoryItems: Record<string, number> = {};
  const dailyRevenueTrend: Record<string, number> = {};
  const weekdayRevenue: Record<string, number> = {};
  const weekdayCounts: Record<string, number> = {};
  const hourlyRevenue: Record<string, number> = {};

  let bestDay = '';
  let highestRevenueDay = 0;
  let itemsCountSum = 0;
  let repeatCustomers = 0;
  let highestSingleOrder = 0;

  const sortedDocs = [...dailyDocs].sort((a, b) => a.date.localeCompare(b.date));

  sortedDocs.forEach((d) => {
    totalRevenue += safeNumber(d.totalRevenue, 0);
    totalOrders += safeNumber(d.totalOrders, 0);
    completedOrders += safeNumber(d.completedOrders ?? d.totalOrders, 0);
    cancelledOrders += safeNumber(d.cancelledOrders, 0);
    dailyRevenueTrend[d.date] = safeNumber(d.totalRevenue, 0);
    itemsCountSum += safeNumber(d.itemsCountSum, 0);
    repeatCustomers += safeNumber(d.repeatCustomers, 0);

    if (safeNumber(d.highestSingleOrder, 0) > highestSingleOrder) {
      highestSingleOrder = safeNumber(d.highestSingleOrder, 0);
    }

    Object.entries(d.hourlyRevenue || {}).forEach(([h, rev]) => {
      hourlyRevenue[h] = (hourlyRevenue[h] || 0) + safeNumber(rev, 0);
    });
    Object.entries(d.topItems || {}).forEach(([name, qty]) => {
      topItems[name] = (topItems[name] || 0) + safeNumber(qty, 0);
    });
    Object.entries(d.topItemsRevenue || {}).forEach(([name, rev]) => {
      topItemsRevenue[name] = (topItemsRevenue[name] || 0) + safeNumber(rev, 0);
    });
    Object.entries(d.categoryRevenue || {}).forEach(([cat, rev]) => {
      categoryRevenue[cat] = (categoryRevenue[cat] || 0) + safeNumber(rev, 0);
    });
    Object.entries(d.categoryItems || {}).forEach(([cat, qty]) => {
      categoryItems[cat] = (categoryItems[cat] || 0) + safeNumber(qty, 0);
    });

    if (d.dayOfWeek) {
      weekdayRevenue[d.dayOfWeek] = (weekdayRevenue[d.dayOfWeek] || 0) + safeNumber(d.totalRevenue, 0);
      weekdayCounts[d.dayOfWeek] = (weekdayCounts[d.dayOfWeek] || 0) + 1;
    }

    if (safeNumber(d.totalRevenue, 0) > highestRevenueDay) {
      highestRevenueDay = safeNumber(d.totalRevenue, 0);
      bestDay = d.date;
    }
  });

  if (monthOrders && monthOrders.length > 0) {
    const countsByCustomer = new Map<string, number>();
    monthOrders.filter((o) => isCompletedStatus(o.status)).forEach((o) => {
      const cid = typeof o.customerId === 'string' ? o.customerId.trim() : '';
      if (cid) countsByCustomer.set(cid, (countsByCustomer.get(cid) || 0) + 1);
    });
    let monthRepeats = 0;
    countsByCustomer.forEach((cnt) => {
      if (cnt > 1) monthRepeats += cnt - 1;
    });
    repeatCustomers = monthRepeats;
  }

  const weekdayAverages: Record<string, number> = {};
  DAYS_OF_WEEK.forEach((d) => {
    const sum = weekdayRevenue[d] || 0;
    const count = weekdayCounts[d] || 1;
    weekdayAverages[d] = Math.round(sum / count);
  });

  const denom = completedOrders > 0 ? completedOrders : totalOrders;
  const averageItemsPerOrder = denom > 0 ? Math.round((itemsCountSum / denom) * 10) / 10 : 0;

  let bestHour = '--';
  let maxHourlyRev = 0;
  Object.entries(hourlyRevenue).forEach(([h, rev]) => {
    if (rev > maxHourlyRev) {
      maxHourlyRev = rev;
      bestHour = `${h}:00`;
    }
  });

  return {
    month: monthStr,
    daysElapsed: sortedDocs.length,
    totalRevenue: Math.round(totalRevenue * 100) / 100,
    totalOrders,
    completedOrders,
    cancelledOrders,
    topItems,
    topItemsRevenue,
    categoryRevenue,
    categoryItems,
    weekdayAverages,
    weekdayRevenue,
    weekdayCounts,
    uniqueDates: sortedDocs.map((d) => d.date),
    bestDay,
    highestRevenueDay,
    dailyRevenueTrend,
    lastUpdated: sortedDocs[sortedDocs.length - 1]?.date || monthStr,
    averageItemsPerOrder,
    repeatCustomers,
    highestSingleOrder,
    bestHour,
    peakHour: bestHour,
    itemsCountSum,
    hourlyRevenue,
  };
}

/**
 * Compute MonthAnalytics purely from real order documents for YYYY-MM.
 */
export function computeMonthAnalyticsFromOrders(
  monthStr: string,
  rawOrders: Order[]
): MonthAnalytics | null {
  const monthOrders = rawOrders.filter((o) => getOrderDateIST(o).startsWith(monthStr));
  if (monthOrders.length === 0) return null;

  const uniqueDates = Array.from(new Set(monthOrders.map((o) => getOrderDateIST(o)))).sort();
  const dailyDocs = uniqueDates
    .map((d) => computeDayAnalyticsFromOrders(d, monthOrders))
    .filter((d): d is DayAnalytics => d !== null);

  return aggregateDailyDocsToMonth(monthStr, dailyDocs, monthOrders);
}

/**
 * Fetch orders for an IST date range, merging static demo orders ONLY for preview-spice-restaurant.
 */
export async function fetchOrdersForDateRange(
  restaurantId: string,
  startDate: string,
  endDate: string
): Promise<Order[]> {
  const ordersRef = collection(db, 'restaurants', restaurantId, 'orders');
  const q = query(
    ordersRef,
    where('orderDate', '>=', startDate),
    where('orderDate', '<=', endDate)
  );
  const snap = await getDocs(q);
  const liveOrders = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Order));
  return mergeOrdersWithStaticDemo(restaurantId, startDate, endDate, liveOrders);
}

/**
 * Real-time subscription to orders in an IST date range for live analytics updates.
 */
export function subscribeToAnalyticsOrders(
  restaurantId: string,
  startDate: string,
  endDate: string,
  onOrders: (orders: Order[]) => void,
  onError?: (err: Error) => void
): () => void {
  const ordersRef = collection(db, 'restaurants', restaurantId, 'orders');
  const q = query(
    ordersRef,
    where('orderDate', '>=', startDate),
    where('orderDate', '<=', endDate)
  );
  return onSnapshot(
    q,
    (snap) => {
      const liveOrders = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Order));
      const merged = mergeOrdersWithStaticDemo(restaurantId, startDate, endDate, liveOrders);
      onOrders(merged);
    },
    (err) => {
      console.error('subscribeToAnalyticsOrders error:', err);
      if (onError) onError(err);
    }
  );
}

/**
 * Fetch daily analytics for a single day.
 * Computes from real orders first so analytics always match Orders/Dashboard.
 * Falls back to the pre-aggregated analytics doc for archived days with no order docs.
 */
export async function fetchDayAnalytics(restaurantId: string, dateStr: string): Promise<DayAnalytics | null> {
  try {
    const orders = await fetchOrdersForDateRange(restaurantId, dateStr, dateStr);
    const computed = computeDayAnalyticsFromOrders(dateStr, orders);
    if (computed) return computed;
  } catch (err) {
    console.warn('fetchDayAnalytics orders query failed, falling back to rollup doc:', err);
  }

  if (isPreviewRestaurantId(restaurantId)) return null;
  const snap = await getDoc(doc(db, 'restaurants', restaurantId, 'analytics', dateStr));
  if (!snap.exists()) return null;
  return snap.data() as DayAnalytics;
}

/**
 * Fetch daily analytics for a list of dates (e.g. last 7 days).
 * Uses a single range query against orders, falling back to rollup docs for empty non-demo days.
 */
export async function fetchWeekAnalytics(restaurantId: string, dates: string[]): Promise<DayAnalytics[]> {
  if (dates.length === 0) return [];
  const sortedDates = [...dates].sort();
  const startDate = sortedDates[0];
  const endDate = sortedDates[sortedDates.length - 1];

  let orders: Order[] = [];
  try {
    orders = await fetchOrdersForDateRange(restaurantId, startDate, endDate);
  } catch (err) {
    console.warn('fetchWeekAnalytics orders query failed, falling back to rollup docs:', err);
  }

  const results: DayAnalytics[] = [];
  const missingDates: string[] = [];

  for (const date of sortedDates) {
    const computed = computeDayAnalyticsFromOrders(date, orders);
    if (computed) {
      results.push(computed);
    } else {
      missingDates.push(date);
    }
  }

  if (missingDates.length > 0 && !isPreviewRestaurantId(restaurantId)) {
    const fallbackSnaps = await Promise.all(
      missingDates.map((date) => getDoc(doc(db, 'restaurants', restaurantId, 'analytics', date)))
    );
    fallbackSnaps.forEach((snap) => {
      if (snap.exists()) results.push(snap.data() as DayAnalytics);
    });
  }

  return results.sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Fetch monthly analytics rollup.
 * Computes from real orders first so analytics always match Orders/Dashboard.
 * Falls back to analyticsMonthly / daily rollup docs when no order docs exist.
 */
export async function fetchMonthAnalytics(restaurantId: string, monthStr: string): Promise<MonthAnalytics | null> {
  try {
    const orders = await fetchOrdersForDateRange(restaurantId, `${monthStr}-01`, `${monthStr}-31`);
    const computed = computeMonthAnalyticsFromOrders(monthStr, orders);
    if (computed) return computed;
  } catch (err) {
    console.warn('fetchMonthAnalytics orders query failed, falling back to rollup doc:', err);
  }

  if (isPreviewRestaurantId(restaurantId)) return null;

  const monthlyDocRef = doc(db, 'restaurants', restaurantId, 'analyticsMonthly', monthStr);
  const monthlySnap = await getDoc(monthlyDocRef);
  if (monthlySnap.exists()) {
    return monthlySnap.data() as MonthAnalytics;
  }

  // Fallback: Read daily documents of that month (maximum 31 reads)
  const colRef = collection(db, 'restaurants', restaurantId, 'analytics');
  const q = query(
    colRef,
    where('date', '>=', `${monthStr}-01`),
    where('date', '<=', `${monthStr}-31`),
    limit(31)
  );
  const snaps = await getDocs(q);
  if (snaps.empty) return null;

  const dailyDocs = snaps.docs.map((d) => d.data() as DayAnalytics);
  return aggregateDailyDocsToMonth(monthStr, dailyDocs);
}

/**
 * Safe helper to convert any Firestore/JS timestamp representation into a JS Date.
 */
function parseTimestamp(timestamp: any): Date {
  if (!timestamp) return new Date();
  let d: Date | null = null;
  if (typeof timestamp.toDate === 'function') {
    d = timestamp.toDate();
  } else if (typeof timestamp.toMillis === 'function') {
    d = new Date(timestamp.toMillis());
  } else if (timestamp instanceof Date) {
    d = timestamp;
  } else if (typeof timestamp === 'number' || typeof timestamp === 'string') {
    d = new Date(timestamp);
  } else if (typeof timestamp === 'object') {
    const sec = timestamp.seconds ?? timestamp._seconds;
    const nanosec = timestamp.nanoseconds ?? timestamp._nanoseconds ?? 0;
    if (typeof sec === 'number') {
      d = new Date(sec * 1000 + nanosec / 1000000);
    }
  }
  return d && !Number.isNaN(d.getTime()) ? d : new Date();
}

function sanitizeMapKey(raw: string | undefined, fallback: string): string {
  const cleaned = (raw || fallback).trim().replace(/[./*~[\]]/g, '_');
  return cleaned || fallback;
}

function safeNumber(value: unknown, fallback = 0): number {
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) ? num : fallback;
}

/**
 * Atomic status and analytics updater.
 * Performs status update and daily/monthly rollup calculations in a single atomic batch commit.
 */
export async function updateOrderStatusAndAnalytics(
  restaurantId: string,
  orderId: string,
  status: Order['status']
): Promise<void> {
  const orderRef = doc(db, 'restaurants', restaurantId, 'orders', orderId);
  
  const timelineFieldMap: Record<string, string> = {
    accepted: 'timeline.acceptedAt',
    preparing: 'timeline.preparingAt',
    ready: 'timeline.readyAt',
    out_for_delivery: 'timeline.pickedUpAt',
    delivered: 'timeline.deliveredAt',
    served: 'timeline.deliveredAt'
  };

  if (status !== 'completed' && status !== 'served' && status !== 'delivered') {
    // Standard status update
    const batch = writeBatch(db);
    const updatePayload: any = {
      status,
      updatedAt: Timestamp.now()
    };
    if (timelineFieldMap[status]) {
      updatePayload[timelineFieldMap[status]] = Timestamp.now();
    }
    batch.update(orderRef, updatePayload);

    await batch.commit();
    return;
  }

  // If status is terminal, perform atomic update
  const orderSnap = await getDoc(orderRef);
  if (!orderSnap.exists()) {
    throw new Error(`Order ${orderId} not found`);
  }
  const order = { id: orderSnap.id, ...orderSnap.data() } as Order;

  // Analytics race condition guard: If order is already completed, do not re-run rollups
  if (order.status === 'completed' || order.status === 'served' || order.status === 'delivered') {
    return;
  }

  const updatePayloadTerminal: any = {
    status,
    updatedAt: Timestamp.now()
  };
  if (timelineFieldMap[status]) {
    updatePayloadTerminal[timelineFieldMap[status]] = Timestamp.now();
  }

  try {
    // Calculate IST Date
    const dateObj = parseTimestamp(order.createdAt);
    const istTime = new Date(dateObj.getTime() + (330 * 60000));
    const YYYY_MM_DD = istTime.toISOString().split('T')[0];
    const YYYY_MM = YYYY_MM_DD.slice(0, 7);
    const days = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
    const dayOfWeekStr = days[istTime.getUTCDay()];
    const hourStr = String(istTime.getUTCHours()).padStart(2, '0');

    const dailyRef = doc(db, 'restaurants', restaurantId, 'analytics', YYYY_MM_DD);
    const monthlyRef = doc(db, 'restaurants', restaurantId, 'analyticsMonthly', YYYY_MM);

    const customerId = typeof order.customerId === 'string' ? order.customerId.trim() : '';
    const customerRef = (customerId !== '' && !customerId.includes('/'))
      ? doc(db, 'restaurants', restaurantId, 'customers', customerId)
      : null;

    const [dailySnap, monthlySnap, customerSnap] = await Promise.all([
      getDoc(dailyRef),
      getDoc(monthlyRef),
      customerRef ? getDoc(customerRef) : Promise.resolve(null)
    ]);

    const batch = writeBatch(db);

    // 1. Update order status
    batch.update(orderRef, updatePayloadTerminal);

    // Track customer profile for repeat customer analytics
    let isRepeatCustomer = false;
    if (customerRef && customerSnap) {
      isRepeatCustomer = customerSnap.exists();
      if (isRepeatCustomer) {
        batch.update(customerRef, {
          completedOrdersCount: increment(1),
          lastOrderDate: YYYY_MM_DD,
          updatedAt: Timestamp.now()
        });
      } else {
        batch.set(customerRef, {
          completedOrdersCount: 1,
          createdAt: Timestamp.now(),
          lastOrderDate: YYYY_MM_DD,
          customerName: order.customerName || 'User'
        });
      }
    }

    const orderItems = Array.isArray(order.items) ? order.items : [];
    const orderItemsCount = orderItems.reduce((sum, item) => sum + safeNumber(item.qty, 1), 0);
    const totalAmount = safeNumber(order.totalAmount ?? order.total, 0);

    // 2. Prepare Daily Analytics using structured nested maps
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const dailyData: any = {
      date: YYYY_MM_DD,
      dayOfWeek: dayOfWeekStr,
      totalOrders: increment(1),
      completedOrders: increment(1),
      totalRevenue: increment(totalAmount),
      hourlyRevenue: {
        [hourStr]: increment(totalAmount)
      },
      itemsCountSum: increment(orderItemsCount),
      insights: []
    };

    const dailyTopItems: Record<string, any> = {};
    const dailyTopItemsRevenue: Record<string, any> = {};
    const dailyCategoryRevenue: Record<string, any> = {};
    const dailyCategoryItems: Record<string, any> = {};

    // Merge items and categories
    orderItems.forEach(item => {
      const itemName = sanitizeMapKey(item.name, 'Unknown Item');
      const catName = sanitizeMapKey(item.categoryName, 'Uncategorized');
      const qty = safeNumber(item.qty, 1);
      const price = safeNumber(item.price, 0);

      dailyTopItems[itemName] = increment(qty);
      dailyTopItemsRevenue[itemName] = increment(price * qty);
      dailyCategoryRevenue[catName] = increment(price * qty);
      dailyCategoryItems[catName] = increment(qty);
    });

    if (Object.keys(dailyTopItems).length > 0) dailyData.topItems = dailyTopItems;
    if (Object.keys(dailyTopItemsRevenue).length > 0) dailyData.topItemsRevenue = dailyTopItemsRevenue;
    if (Object.keys(dailyCategoryRevenue).length > 0) dailyData.categoryRevenue = dailyCategoryRevenue;
    if (Object.keys(dailyCategoryItems).length > 0) dailyData.categoryItems = dailyCategoryItems;

    // Determine running average, highest single order, peak hour, best item
    let newHighestSingleOrder = totalAmount;
    let newPeakHour = hourStr + ':00';
    let newBestSellingItem = orderItems.length > 0 ? (orderItems[0].name || '') : '';
    let newDailyItemsCountSum = orderItemsCount;
    let newDailyCompletedOrders = 1;
    let newDailyRepeatCustomers = isRepeatCustomer ? 1 : 0;

    if (dailySnap.exists()) {
      const existing = dailySnap.data();

      newHighestSingleOrder = Math.max(safeNumber(existing.highestSingleOrder, 0), totalAmount);

      const currentHourly = { ...(existing.hourlyRevenue || {}) };
      currentHourly[hourStr] = safeNumber(currentHourly[hourStr], 0) + totalAmount;
      let maxRev = 0;
      Object.keys(currentHourly).forEach(h => {
        if (safeNumber(currentHourly[h], 0) > maxRev) {
          maxRev = safeNumber(currentHourly[h], 0);
          newPeakHour = h + ':00';
        }
      });

      const currentTop = { ...(existing.topItems || {}) };
      orderItems.forEach(item => {
        const escapedName = sanitizeMapKey(item.name, 'Unknown Item');
        const qty = safeNumber(item.qty, 1);
        currentTop[escapedName] = safeNumber(currentTop[escapedName], 0) + qty;
      });
      let maxQty = 0;
      Object.keys(currentTop).forEach(name => {
        if (safeNumber(currentTop[name], 0) > maxQty) {
          maxQty = safeNumber(currentTop[name], 0);
          newBestSellingItem = name.replace(/_/g, '.');
        }
      });

      newDailyItemsCountSum += safeNumber(existing.itemsCountSum, 0);
      newDailyCompletedOrders += safeNumber(existing.completedOrders, 0);
      newDailyRepeatCustomers += safeNumber(existing.repeatCustomers, 0);
    }

    dailyData.highestSingleOrder = newHighestSingleOrder;
    dailyData.peakHour = newPeakHour;
    dailyData.bestHour = newPeakHour;
    dailyData.bestSellingItem = newBestSellingItem;
    dailyData.averageItemsPerOrder = Math.round((newDailyItemsCountSum / Math.max(1, newDailyCompletedOrders)) * 10) / 10;
    dailyData.repeatCustomers = newDailyRepeatCustomers;

    batch.set(dailyRef, dailyData, { merge: true });

    // 3. Prepare Monthly Rollup
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const monthlyData: any = {
      month: YYYY_MM,
      totalOrders: increment(1),
      totalRevenue: increment(totalAmount),
      dailyRevenueTrend: {
        [YYYY_MM_DD]: increment(totalAmount)
      },
      lastUpdated: YYYY_MM_DD,
      hourlyRevenue: {
        [hourStr]: increment(totalAmount)
      }
    };

    const monthlyTopItems: Record<string, any> = {};
    const monthlyTopItemsRevenue: Record<string, any> = {};
    const monthlyCategoryRevenue: Record<string, any> = {};

    orderItems.forEach(item => {
      const itemName = sanitizeMapKey(item.name, 'Unknown Item');
      const catName = sanitizeMapKey(item.categoryName, 'Uncategorized');
      const qty = safeNumber(item.qty, 1);
      const price = safeNumber(item.price, 0);

      monthlyTopItems[itemName] = increment(qty);
      monthlyTopItemsRevenue[itemName] = increment(price * qty);
      monthlyCategoryRevenue[catName] = increment(price * qty);
    });

    if (Object.keys(monthlyTopItems).length > 0) monthlyData.topItems = monthlyTopItems;
    if (Object.keys(monthlyTopItemsRevenue).length > 0) monthlyData.topItemsRevenue = monthlyTopItemsRevenue;
    if (Object.keys(monthlyCategoryRevenue).length > 0) monthlyData.categoryRevenue = monthlyCategoryRevenue;

    monthlyData.itemsCountSum = increment(orderItemsCount);

    let monthlyHighestSingleOrder = totalAmount;
    let monthlyBestHour = hourStr + ':00';
    let newMonthlyItemsCountSum = orderItemsCount;
    let newMonthlyOrdersCount = 1;
    let newMonthlyRepeatCustomers = isRepeatCustomer ? 1 : 0;

    if (monthlySnap.exists()) {
      const existingMonthly = monthlySnap.data();

      monthlyHighestSingleOrder = Math.max(safeNumber(existingMonthly.highestSingleOrder, 0), totalAmount);

      const currentHourly = { ...(existingMonthly.hourlyRevenue || {}) };
      currentHourly[hourStr] = safeNumber(currentHourly[hourStr], 0) + totalAmount;
      let maxRev = 0;
      Object.keys(currentHourly).forEach(h => {
        if (safeNumber(currentHourly[h], 0) > maxRev) {
          maxRev = safeNumber(currentHourly[h], 0);
          monthlyBestHour = h + ':00';
        }
      });

      newMonthlyItemsCountSum += safeNumber(existingMonthly.itemsCountSum, 0);
      newMonthlyOrdersCount += safeNumber(existingMonthly.totalOrders, 0);
      newMonthlyRepeatCustomers += safeNumber(existingMonthly.repeatCustomers, 0);
    }

    monthlyData.highestSingleOrder = monthlyHighestSingleOrder;
    monthlyData.bestHour = monthlyBestHour;
    monthlyData.peakHour = monthlyBestHour;
    monthlyData.averageItemsPerOrder = Math.round((newMonthlyItemsCountSum / Math.max(1, newMonthlyOrdersCount)) * 10) / 10;
    monthlyData.repeatCustomers = newMonthlyRepeatCustomers;

    // Clone uniqueDates before pushing so we don't mutate the snapshot array in place
    const existingUniqueDates: string[] = monthlySnap.exists() && Array.isArray(monthlySnap.data().uniqueDates)
      ? [...monthlySnap.data().uniqueDates]
      : [];
    const isNewDate = !existingUniqueDates.includes(YYYY_MM_DD);
    const uniqueDates = isNewDate ? [...existingUniqueDates, YYYY_MM_DD] : existingUniqueDates;
    monthlyData.uniqueDates = uniqueDates;
    monthlyData.daysElapsed = uniqueDates.length;

    const weekdayRevenue = monthlySnap.exists() ? { ...(monthlySnap.data().weekdayRevenue || {}) } : {};
    weekdayRevenue[dayOfWeekStr] = safeNumber(weekdayRevenue[dayOfWeekStr], 0) + totalAmount;

    monthlyData.weekdayRevenue = {
      [dayOfWeekStr]: increment(totalAmount)
    };

    const weekdayCounts = monthlySnap.exists() ? { ...(monthlySnap.data().weekdayCounts || {}) } : {};
    if (isNewDate) {
      weekdayCounts[dayOfWeekStr] = safeNumber(weekdayCounts[dayOfWeekStr], 0) + 1;
      monthlyData.weekdayCounts = {
        [dayOfWeekStr]: increment(1)
      };
    }

    const weekdayAverages: Record<string, number> = {};
    days.forEach(d => {
      const sum = safeNumber(weekdayRevenue[d], 0);
      const count = safeNumber(weekdayCounts[d], 1) || 1;
      weekdayAverages[d] = Math.round(sum / count);
    });
    monthlyData.weekdayAverages = weekdayAverages;

    let newHighestRevenueDay = totalAmount;
    let newBestDay = YYYY_MM_DD;

    if (monthlySnap.exists()) {
      const existingMonthly = monthlySnap.data();
      newHighestRevenueDay = safeNumber(existingMonthly.highestRevenueDay, 0);
      newBestDay = existingMonthly.bestDay || '';

      let todayCurrentRevenue = 0;
      if (dailySnap.exists()) {
        todayCurrentRevenue = safeNumber(dailySnap.data()?.totalRevenue, 0);
      }
      const todayTotalRevenue = todayCurrentRevenue + totalAmount;

      if (todayTotalRevenue > newHighestRevenueDay) {
        newHighestRevenueDay = todayTotalRevenue;
        newBestDay = YYYY_MM_DD;
      }
    }

    monthlyData.highestRevenueDay = newHighestRevenueDay;
    monthlyData.bestDay = newBestDay;

    batch.set(monthlyRef, monthlyData, { merge: true });

    await batch.commit();
  } catch (analyticsErr) {
    // Do not block serving/completing an order if secondary analytics or customer
    // rollup writes fail (e.g. waiter/demo rules not yet deployed or malformed legacy item).
    console.warn('Atomic analytics rollup failed; falling back to direct order status update:', analyticsErr);
    await updateDoc(orderRef, updatePayloadTerminal);
  }
}

/**
 * Permanently deletes an order and reconciles every dependent collection:
 *  - deletes `restaurants/{restaurantId}/orders/{orderId}`
 *  - deletes any matching rating doc `ratings/{orderId}` (best-effort)
 *  - removes stale `dailySnapshots/{orderDate}` so past Dashboard/Orders never resurrect it
 *  - recomputes (or deletes if empty) `analytics/{orderDate}` and `analyticsMonthly/{YYYY-MM}`
 *    directly from the remaining live Firestore orders
 */
export async function deleteOrderAndSyncAnalytics(
  restaurantId: string,
  order: Order
): Promise<void> {
  const orderDate = getOrderDateIST(order);
  const monthStr = orderDate.slice(0, 7);

  // 1. Delete the order document itself (must succeed)
  await deleteDoc(doc(db, 'restaurants', restaurantId, 'orders', order.id));

  // 2. Delete matching rating doc if any (best-effort)
  await deleteDoc(doc(db, 'restaurants', restaurantId, 'ratings', order.id)).catch(() => {});

  // 3. Remove stale daily snapshot for that date so past Dashboard/Orders reload cleanly
  await deleteDoc(doc(db, 'restaurants', restaurantId, 'dailySnapshots', orderDate)).catch(() => {});

  // 4. Recompute daily analytics doc for `orderDate` from remaining Firestore orders
  try {
    const ordersRef = collection(db, 'restaurants', restaurantId, 'orders');
    const daySnap = await getDocs(query(ordersRef, where('orderDate', '==', orderDate)));
    const remainingDayOrders = daySnap.docs.map((d) => ({ id: d.id, ...d.data() } as Order));
    const dailyRef = doc(db, 'restaurants', restaurantId, 'analytics', orderDate);

    if (remainingDayOrders.length === 0) {
      await deleteDoc(dailyRef);
    } else {
      const recomputedDay = computeDayAnalyticsFromOrders(orderDate, remainingDayOrders);
      if (recomputedDay) {
        await setDoc(dailyRef, recomputedDay);
      } else {
        await deleteDoc(dailyRef);
      }
    }
  } catch (err) {
    console.warn('Failed to reconcile daily analytics doc after order deletion:', err);
  }

  // 5. Recompute monthly analytics doc for `monthStr` from remaining Firestore orders
  try {
    const ordersRef = collection(db, 'restaurants', restaurantId, 'orders');
    const monthSnap = await getDocs(
      query(
        ordersRef,
        where('orderDate', '>=', `${monthStr}-01`),
        where('orderDate', '<=', `${monthStr}-31`)
      )
    );
    const remainingMonthOrders = monthSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Order));
    const monthlyRef = doc(db, 'restaurants', restaurantId, 'analyticsMonthly', monthStr);

    if (remainingMonthOrders.length === 0) {
      await deleteDoc(monthlyRef);
    } else {
      const recomputedMonth = computeMonthAnalyticsFromOrders(monthStr, remainingMonthOrders);
      if (recomputedMonth) {
        await setDoc(monthlyRef, recomputedMonth);
      } else {
        await deleteDoc(monthlyRef);
      }
    }
  } catch (err) {
    console.warn('Failed to reconcile monthly analytics doc after order deletion:', err);
  }
}
