import { useState, useEffect } from 'react';
import { subscribeToOrders } from '../firebase/db';
import type { Order } from '../types';
import { doc, getDoc, setDoc, getDocs, collection, Timestamp, query, where } from 'firebase/firestore';
import { db } from '../firebase/config';
import { mergeOrdersWithStaticDemo } from '../lib/demoSeedData';
import { isPreviewRestaurantId } from '../lib/previewData';

export interface DashboardMetrics {
  todayRevenue: number;
  todayOrdersCount: number;
  averageOrderValue: number;
  pendingCount: number;
  preparingCount: number;
  readyCount: number;
  servedCount: number;
  outForDeliveryCount: number;
  deliveredCount: number;
  cancelledCount: number;
  dineInCount: number;
  deliveryCount: number;
  whatsappCount: number;
  whatsappRevenue: number;
  topItems: Array<{ name: string; qty: number }>;
  recentOrders: Order[];
  activeTablesCount?: number;
}

export function useDashboardMetrics(restaurantId: string | null, startDateStr?: string, endDateStr?: string) {
  const [metrics, setMetrics] = useState<DashboardMetrics>({
    todayRevenue: 0,
    todayOrdersCount: 0,
    averageOrderValue: 0,
    pendingCount: 0,
    preparingCount: 0,
    readyCount: 0,
    servedCount: 0,
    outForDeliveryCount: 0,
    deliveredCount: 0,
    cancelledCount: 0,
    dineInCount: 0,
    deliveryCount: 0,
    whatsappCount: 0,
    whatsappRevenue: 0,
    topItems: [],
    recentOrders: [],
    activeTablesCount: 0
  });
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!restaurantId) return;

    const now = new Date();
    const istTime = new Date(now.getTime() + (330 * 60000));
    const todayStr = istTime.toISOString().split('T')[0];
    const startDate = startDateStr || todayStr;
    const endDate = endDateStr || todayStr;

    // IF both start and end date are today, subscribe live (demo & real both use Firestore)
    if (startDate === todayStr && endDate === todayStr) {
      const unsubscribe = subscribeToOrders(restaurantId, async (allOrders) => {
        const todayOrders = mergeOrdersWithStaticDemo(restaurantId, todayStr, todayStr, allOrders);
        const realTodayOrders = allOrders.filter(o => o.orderDate === todayStr);

        const completedOrders = todayOrders.filter(
          o => o.status !== 'cancelled' && (o.status === 'completed' || o.status === 'served' || o.status === 'delivered')
        );
        const todayRevenue = completedOrders.reduce((sum, o) => sum + (o.totalAmount || o.total || 0), 0);

        let pendingCount = 0;
        let preparingCount = 0;
        let readyCount = 0;
        let servedCount = 0;
        let outForDeliveryCount = 0;
        let deliveredCount = 0;
        let cancelledCount = 0;
        let dineInCount = 0;
        let deliveryCount = 0;

        todayOrders.forEach(o => {
          const status = o.status;
          if (status === 'pending') pendingCount++;
          else if (status === 'preparing') preparingCount++;
          else if (status === 'ready') readyCount++;
          else if (status === 'served' || status === 'completed') servedCount++;
          else if (status === 'out_for_delivery' || (status as any) === 'outForDelivery') outForDeliveryCount++;
          else if (status === 'delivered') deliveredCount++;
          else if (status === 'cancelled') cancelledCount++;

          if (status !== 'cancelled') {
            if (o.orderType === 'delivery') {
              deliveryCount++;
            } else {
              dineInCount++;
            }
          }
        });

        const validOrdersCount = todayOrders.filter(o => o.status !== 'cancelled').length;
        const averageOrderValue = validOrdersCount > 0 ? todayRevenue / validOrdersCount : 0;

        const whatsappOrders = todayOrders.filter(o => o.orderSource === 'whatsapp' && o.status !== 'cancelled');
        const whatsappCount   = whatsappOrders.length;
        const whatsappRevenue = whatsappOrders
          .filter(o => o.status === 'delivered' || o.status === 'completed' || o.status === 'served')
          .reduce((s, o) => s + (o.totalAmount || 0), 0);

        const itemQtyMap: Record<string, { name: string; qty: number }> = {};
        todayOrders.forEach(o => {
          if (o.status !== 'cancelled') {
            o.items.forEach(item => {
              const key = item.itemId;
              if (!itemQtyMap[key]) {
                itemQtyMap[key] = { name: item.name, qty: 0 };
              }
              itemQtyMap[key].qty += item.qty;
            });
          }
        });

        const topItems = Object.values(itemQtyMap)
          .sort((a, b) => b.qty - a.qty)
          .slice(0, 5);

        const uniqueTables = new Set(
          todayOrders
            .filter(o => o.orderType !== 'delivery' && o.tableNumber)
            .map(o => o.tableNumber)
        );
        const activeTablesCount = uniqueTables.size;

        const calculatedMetrics = {
          todayRevenue,
          todayOrdersCount: validOrdersCount,
          averageOrderValue,
          pendingCount,
          preparingCount,
          readyCount,
          servedCount,
          outForDeliveryCount,
          deliveredCount,
          cancelledCount,
          dineInCount,
          deliveryCount,
          whatsappCount,
          whatsappRevenue,
          topItems,
          recentOrders: todayOrders.slice(0, 5),
          activeTablesCount
        };

        setMetrics(calculatedMetrics);
        setOrders(todayOrders);
        setLoading(false);

        // Do not overwrite Firestore dailySnapshots with static demo overlay data
        if (isPreviewRestaurantId(restaurantId)) {
          return;
        }

        // Auto-save this snapshot tonight/now!
        try {
          // Save snapshot document
          const snapshotRef = doc(db, 'restaurants', restaurantId, 'dailySnapshots', todayStr);
          await setDoc(snapshotRef, {
            date: todayStr,
            metrics: calculatedMetrics,
            orders: realTodayOrders.map(o => ({
              id: o.id || '',
              dailyOrderId: o.dailyOrderId || '',
              customerName: o.customerName || '',
              customerPhone: o.customerPhone || '',
              orderType: o.orderType || '',
              status: o.status || '',
              totalAmount: o.totalAmount || 0,
              createdAt: o.createdAt || null,
              items: o.items || [],
              tableId: o.tableId || '',
              tableNumber: o.tableNumber || '',
              orderDate: o.orderDate || '',
              address: o.address || null
            })),
            updatedAt: Timestamp.now()
          });
        } catch (err) {
          console.error("Failed to auto-save daily snapshot:", err);
        }
      });

      return unsubscribe;
    }

    // Otherwise, past date or custom range
    setLoading(true);

    if (startDate === endDate) {
      if (isPreviewRestaurantId(restaurantId)) {
        calculateFromOrdersFallback(startDate, endDate);
        return;
      }
      // Single past date snapshot checking
      const snapshotRef = doc(db, 'restaurants', restaurantId, 'dailySnapshots', startDate);
      getDoc(snapshotRef).then((snapDoc) => {
        if (snapDoc.exists()) {
          const snapData = snapDoc.data();
          setMetrics(snapData.metrics);
          setOrders(snapData.orders || []);
          setLoading(false);
        } else {
          calculateFromOrdersFallback(startDate, endDate);
        }
      }).catch(err => {
        console.error("Failed to load snapshot:", err);
        calculateFromOrdersFallback(startDate, endDate);
      });
    } else {
      // Range query
      calculateFromOrdersFallback(startDate, endDate);
    }
    return;

    // Fallback/Range calculator
    async function calculateFromOrdersFallback(start: string, end: string) {
      try {
        const ordersRef = collection(db, 'restaurants', restaurantId!, 'orders');
        const q = query(
          ordersRef,
          where('orderDate', '>=', start),
          where('orderDate', '<=', end)
        );
        const querySnapshot = await getDocs(q);
        const rawOrders = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Order));
        const todayOrders = mergeOrdersWithStaticDemo(restaurantId, start, end, rawOrders);

        const completedOrders = todayOrders.filter(
          o => o.status !== 'cancelled' && (o.status === 'completed' || o.status === 'served' || o.status === 'delivered')
        );
        const todayRevenue = completedOrders.reduce((sum, o) => sum + (o.totalAmount || o.total || 0), 0);

        let pendingCount = 0;
        let preparingCount = 0;
        let readyCount = 0;
        let servedCount = 0;
        let outForDeliveryCount = 0;
        let deliveredCount = 0;
        let cancelledCount = 0;
        let dineInCount = 0;
        let deliveryCount = 0;

        todayOrders.forEach(o => {
          const status = o.status;
          if (status === 'pending') pendingCount++;
          else if (status === 'preparing') preparingCount++;
          else if (status === 'ready') readyCount++;
          else if (status === 'served' || status === 'completed') servedCount++;
          else if (status === 'out_for_delivery' || (status as any) === 'outForDelivery') outForDeliveryCount++;
          else if (status === 'delivered') deliveredCount++;
          else if (status === 'cancelled') cancelledCount++;

          if (status !== 'cancelled') {
            if (o.orderType === 'delivery') {
              deliveryCount++;
            } else {
              dineInCount++;
            }
          }
        });

        const validOrdersCount = todayOrders.filter(o => o.status !== 'cancelled').length;
        const averageOrderValue = validOrdersCount > 0 ? todayRevenue / validOrdersCount : 0;

        const whatsappOrders2 = todayOrders.filter(o => o.orderSource === 'whatsapp' && o.status !== 'cancelled');
        const whatsappCount   = whatsappOrders2.length;
        const whatsappRevenue = whatsappOrders2
          .filter(o => o.status === 'delivered' || o.status === 'completed' || o.status === 'served')
          .reduce((s, o) => s + (o.totalAmount || 0), 0);

        const itemQtyMap: Record<string, { name: string; qty: number }> = {};
        todayOrders.forEach(o => {
          if (o.status !== 'cancelled') {
            o.items.forEach(item => {
              const key = item.itemId;
              if (!itemQtyMap[key]) {
                itemQtyMap[key] = { name: item.name, qty: 0 };
              }
              itemQtyMap[key].qty += item.qty;
            });
          }
        });

        const topItems = Object.values(itemQtyMap)
          .sort((a, b) => b.qty - a.qty)
          .slice(0, 5);

        const uniqueTables = new Set(
          todayOrders
            .filter(o => o.orderType !== 'delivery' && o.tableNumber)
            .map(o => o.tableNumber)
        );
        const activeTablesCount = uniqueTables.size;

        const calculatedMetrics = {
          todayRevenue,
          todayOrdersCount: validOrdersCount,
          averageOrderValue,
          pendingCount,
          preparingCount,
          readyCount,
          servedCount,
          outForDeliveryCount,
          deliveredCount,
          cancelledCount,
          dineInCount,
          deliveryCount,
          whatsappCount,
          whatsappRevenue,
          topItems,
          recentOrders: todayOrders.slice(0, 5),
          activeTablesCount
        };

        setMetrics(calculatedMetrics);
        setOrders(todayOrders);
        setLoading(false);

        // Save snapshot ONLY if start === end (meaning single past date) and not demo mode
        if (start === end && !isPreviewRestaurantId(restaurantId)) {
          const snapshotRef = doc(db, 'restaurants', restaurantId!, 'dailySnapshots', start);
          await setDoc(snapshotRef, {
            date: start,
            metrics: calculatedMetrics,
            orders: todayOrders.map(o => ({
              id: o.id || '',
              dailyOrderId: o.dailyOrderId || '',
              customerName: o.customerName || '',
              customerPhone: o.customerPhone || '',
              orderType: o.orderType || '',
              status: o.status || '',
              totalAmount: o.totalAmount || 0,
              createdAt: o.createdAt || null,
              items: o.items || [],
              tableId: o.tableId || '',
              tableNumber: o.tableNumber || '',
              orderDate: o.orderDate || '',
              address: o.address || null
            })),
            updatedAt: Timestamp.now()
          });
        }
      } catch (err) {
        console.error("Failed to fetch range metrics:", err);
        setLoading(false);
      }
    }
  }, [restaurantId, startDateStr, endDateStr]);

  return { metrics, orders, loading };
}

