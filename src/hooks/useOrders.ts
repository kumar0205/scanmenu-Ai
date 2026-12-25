import { useState, useEffect, useRef } from 'react';
import { subscribeToOrders } from '../firebase/db';
import { useAuthContext } from '../context/AuthContext';
import type { Order } from '../types';
import { requestNotificationPermission, showLocalNotification, playNotification } from '../utils/notifications';
import { doc, getDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../firebase/config';
import { mergeOrdersWithStaticDemo } from '../lib/demoSeedData';

export function useOrders(restaurantId: string | null, startDateStr?: string, endDateStr?: string) {
  const { restaurant } = useAuthContext();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const prevOrdersRef = useRef<Map<string, Order>>(new Map());
  const isFirstLoad = useRef(true);

  // Keep a ref to restaurant to avoid unsubscribing and resubscribing to Firestore orders list
  // whenever the notification sound URL or currency settings are updated.
  const restaurantRef = useRef(restaurant);
  useEffect(() => {
    restaurantRef.current = restaurant;
  }, [restaurant]);

  useEffect(() => {
    requestNotificationPermission();
  }, []);

  useEffect(() => {
    if (!restaurantId) return;

    const now = new Date();
    const istTime = new Date(now.getTime() + (330 * 60000));
    const todayStr = istTime.toISOString().split('T')[0];
    const startDate = startDateStr || todayStr;
    const endDate = endDateStr || todayStr;

    // IF both start and end date are today, subscribe live (demo & real both use Firestore)
    if (startDate === todayStr && endDate === todayStr) {
      const unsub = subscribeToOrders(restaurantId, incoming => {
        const filteredToday = mergeOrdersWithStaticDemo(restaurantId, todayStr, todayStr, incoming);
        setOrders(filteredToday);
        setLoading(false);

        if (!isFirstLoad.current) {
          // Check for new pending orders
          const newOrders = filteredToday.filter(
            o => !prevOrdersRef.current.has(o.id) && o.status === 'pending'
          );
          if (newOrders.length > 0) {
            try {
              newOrders.forEach(order => {
                const currency = restaurantRef.current?.currency ?? '₹';
                void showLocalNotification(
                  `New Order (Table ${order.tableNumber || 'Takeaway'}) 🛎️`,
                  `${order.customerName || 'Customer'} ordered ${order.items.length} item(s) for ${currency}${order.totalAmount}`
                );
              });
              playNotification(restaurantRef.current?.notificationSoundUrl);
            } catch {
              // Never block live order state updates on notification errors
            }
          }
        }

        // Update our map of previous orders
        const newMap = new Map<string, Order>();
        filteredToday.forEach(o => newMap.set(o.id, o));
        prevOrdersRef.current = newMap;
        isFirstLoad.current = false;
      });
      return unsub;
    }

    // Otherwise it's a past date or range
    setLoading(true);

    if (startDate === endDate) {
      // Single past date snapshot checking
      const snapRef = doc(db, 'restaurants', restaurantId, 'dailySnapshots', startDate);
      getDoc(snapRef).then((snapDoc) => {
        if (snapDoc.exists()) {
          const snapData = snapDoc.data();
          setOrders(mergeOrdersWithStaticDemo(restaurantId, startDate, endDate, snapData.orders || []));
          setLoading(false);
        } else {
          fallbackFetchOrdersRange(startDate, endDate);
        }
      }).catch(err => {
        console.error("Failed to load snapshot orders:", err);
        fallbackFetchOrdersRange(startDate, endDate);
      });
    } else {
      // Range query
      fallbackFetchOrdersRange(startDate, endDate);
    }
    return;

    async function fallbackFetchOrdersRange(start: string, end: string) {
      try {
        const ordersRef = collection(db, 'restaurants', restaurantId!, 'orders');
        const q = query(
          ordersRef,
          where('orderDate', '>=', start),
          where('orderDate', '<=', end)
        );
        const snap = await getDocs(q);
        const fetchedOrders = snap.docs.map(d => ({ id: d.id, ...d.data() } as Order));
        fetchedOrders.sort((a, b) => {
          const timeA = typeof a.createdAt?.toMillis === 'function' ? a.createdAt.toMillis() : Date.now();
          const timeB = typeof b.createdAt?.toMillis === 'function' ? b.createdAt.toMillis() : Date.now();
          return timeB - timeA;
        });
        setOrders(mergeOrdersWithStaticDemo(restaurantId, start, end, fetchedOrders));
        setLoading(false);
      } catch (err) {
        console.error("Failed to fetch range orders:", err);
        setOrders(mergeOrdersWithStaticDemo(restaurantId, start, end, []));
        setLoading(false);
      }
    }
  }, [restaurantId, startDateStr, endDateStr]);

  return { orders, loading };
}

