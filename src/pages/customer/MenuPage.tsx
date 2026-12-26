import { useState, useRef, useEffect, useMemo, memo, useCallback, useDeferredValue } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { Search, ShoppingBag, Plus, Minus, X, Utensils, Home, Star, Clock, MapPin, Phone, History, Flame, Leaf, Sparkles, ChevronRight, ArrowUpDown, Menu, Loader2 } from 'lucide-react';
import { Timestamp, doc, setDoc, onSnapshot, collection, serverTimestamp, updateDoc, runTransaction } from 'firebase/firestore';
import toast from 'react-hot-toast';
import { useRestaurant } from '../../hooks/useRestaurant';
import { useMenu } from '../../hooks/useMenu';
import { getTableById } from '../../firebase/db';
import { db, auth } from '../../firebase/config';
import { signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { formatCurrency } from '../../utils/formatters';
import type { MenuItem, Order, Category } from '../../types';
import { useCartStore } from '../../store/useCartStore';
import { BlurImage } from '../../components/ui/BlurImage';
import { placeOrderTransaction } from '../../firebase/placeOrderTransaction';
import { DeliveryCheckout } from '../../components/DeliveryCheckout';
import { DeliveryTracker } from '../../components/DeliveryTracker';
import { AiMenuAssistant } from '../../components/AiMenuAssistant';
import type { AiOrderPayload } from '../../utils/aiApi';
import { isPreviewRestaurant, isPreviewSlug } from '../../lib/previewData';
import { getMinDailyOrderCounter } from '../../lib/demoSeedData';
import { previewStore } from '../../lib/previewStore';
let top3SetCache: Set<string> = new Set();
function updateTop3Cache(allItems: MenuItem[]) {
  const scored = allItems.map(item => {
    const code = item.name.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    return { id: item.id, score: (4.7 + (code % 4) * 0.1) * 1000 + 120 + (code % 380) };
  });
  scored.sort((a, b) => b.score - a.score);
  top3SetCache = new Set(scored.slice(0, 3).map(x => x.id));
}
export function isItemTopRated(item: MenuItem): boolean {
  return top3SetCache.has(item.id);
}

export default function MenuPage() {
  const { restaurantSlug } = useParams<{ restaurantSlug: string }>();
  const [searchParams] = useSearchParams();
  const queryTable = searchParams.get('table') ?? '';
  const isDineIn = searchParams.has('table');
  const isDeliveryMode = !isDineIn;

  const {
    tableNumber, setTableNumber,
    tableId, setTableId,
    activeTab, setActiveTab,
    cart, addToCart, removeFromCart, clearCart,
    cartOpen, setCartOpen,
    customerName, setCustomerName,
    note, setNote
  } = useCartStore();

  const { restaurant, loading: rLoading, notFound } = useRestaurant(restaurantSlug);

  const isPreview = isPreviewRestaurant(restaurant) || isPreviewSlug(restaurantSlug);
  const hasFirebase = !!import.meta.env.VITE_FIREBASE_API_KEY && import.meta.env.VITE_FIREBASE_API_KEY !== 'placeholder';

  useEffect(() => {
    async function resolveTable() {
      if (!queryTable || !restaurant?.id) return;
      if (queryTable === tableId || queryTable === tableNumber) return; // Already resolved

      if (isPreview) {
        const previewTable = previewStore.getTableById(queryTable);
        if (previewTable) {
          setTableNumber(previewTable.number);
          setTableId(previewTable.id);
        } else {
          setTableNumber(queryTable);
          setTableId(queryTable);
        }
        return;
      }

      if (hasFirebase) {
        try {
          const tableData = await getTableById(restaurant.id, queryTable);
          if (tableData) {
            setTableNumber(tableData.number);
            setTableId(tableData.id);
          } else {
            setTableNumber(queryTable);
            setTableId(queryTable);
          }
        } catch (e) {
          console.error("Failed to resolve table", e);
          setTableNumber(queryTable);
          setTableId(queryTable);
        }
      } else {
        setTableNumber(queryTable);
        setTableId(queryTable);
      }
    }
    resolveTable();
  }, [queryTable, restaurant?.id, tableId, tableNumber, setTableNumber, setTableId, hasFirebase, isPreview]);

  useEffect(() => {
    if (hasFirebase) {
      const unsubscribe = onAuthStateChanged(auth, () => {
        if (!auth.currentUser) {
          signInAnonymously(auth).catch(console.error);
        }
      });
      return () => unsubscribe();
    }
  }, [hasFirebase]);

  useEffect(() => {
    if (!isDineIn) {
      setTableNumber('');
      setTableId('');
    }
  }, [isDineIn, setTableNumber, setTableId]);
  const { categories, items, loading: mLoading } = useMenu(restaurant?.id ?? null);

  useEffect(() => {
    if (items?.length > 0) updateTop3Cache(items);
  }, [items]);

  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [activeCategory, setActiveCategory] = useState('all');
  const [placing, setPlacing] = useState(false);
  const [activeOrders, setActiveOrders] = useState<Order[]>([]);
  const [activeOrdersVersion, setActiveOrdersVersion] = useState(0);
  const [historyOrders, setHistoryOrders] = useState<Order[]>([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isParcel, setIsParcel] = useState(false);

  // States for Add Extra Items modal
  const [selectedOrderForExtra, setSelectedOrderForExtra] = useState<Order | null>(null);
  const [extraItemsCart, setExtraItemsCart] = useState<Record<string, number>>({});
  const [extraSearchQuery, setExtraSearchQuery] = useState('');
  const [isUpdatingOrder, setIsUpdatingOrder] = useState(false);

  const [vegFilter, setVegFilter] = useState<'all' | 'veg' | 'nonveg'>('all');
  const [popularFilter, setPopularFilter] = useState(false);
  const [priceSort, setPriceSort] = useState<'none' | 'asc' | 'desc'>('none');
  const [headerShadow, setHeaderShadow] = useState(false);

  const categoryRefs = useRef<Record<string, HTMLElement | null>>({});
  const categoryTabsRef = useRef<HTMLDivElement | null>(null);

  const cartCount = cart.reduce((s, i) => s + i.qty, 0);
  const cartTotal = cart.reduce((s, i) => s + i.price * i.qty, 0);

  // Scroll shadow for header
  useEffect(() => {
    const handler = () => setHeaderShadow(window.scrollY > 10);
    window.addEventListener('scroll', handler, { passive: true });
    return () => window.removeEventListener('scroll', handler);
  }, []);

  // Active orders tracking
  useEffect(() => {
    if (!restaurant?.id) return;
    const storedStr = localStorage.getItem('scanmenu_active_orders');
    if (!storedStr) {
      setActiveOrders([]);
      return;
    }
    let stored: Array<{ sessionId?: string; orderId: string; tableNumber?: string; isParcel?: boolean; restaurantId?: string }> = [];
    try { stored = JSON.parse(storedStr); } catch (e) { console.error(e); }

    if (!hasFirebase) return;
    const filtered = stored.filter(
      o => !o.orderId.startsWith('preview-order-') &&
        (!tableNumber || o.tableNumber === tableNumber || o.isParcel || o.tableNumber === 'Takeaway')
    );
    console.log('[MenuPage] filtered active orders:', filtered);
    if (tableNumber) {
      const pruned = stored.filter(o => o.tableNumber && o.tableNumber !== tableNumber && !o.isParcel && o.tableNumber !== 'Takeaway');
      if (pruned.length > 0) {
        const cleaned = stored.filter(o => !o.tableNumber || o.tableNumber === tableNumber || o.isParcel || o.tableNumber === 'Takeaway');
        localStorage.setItem('scanmenu_active_orders', JSON.stringify(cleaned));
      }
    }
    if (filtered.length === 0) {
      setActiveOrders([]);
      return;
    }
    const unsubs: Array<() => void> = [];
    const activeDataMap: Record<string, Order> = {};
    filtered.forEach(({ sessionId, orderId }) => {
      const docRef = doc(db, 'restaurants', restaurant.id, 'orders', orderId);
      const unsub = onSnapshot(docRef, (docSnap) => {
        console.log('[MenuPage] docSnap details for orderId:', orderId, 'exists:', docSnap.exists(), 'restaurantId:', restaurant.id);
        if (docSnap.exists()) {
          const orderData = docSnap.data() as Order;
          console.log('[MenuPage] orderData status:', orderData.status, 'orderData:', orderData);
          const isCompleted = orderData.status === 'completed' || orderData.status === 'cancelled' || orderData.status === 'delivered';
          if (isCompleted) {
            // Save to local history
            const history: Array<any> = JSON.parse(localStorage.getItem('scanmenu_orders_history') || '[]');
            if (!history.some(h => h.id === orderId)) {
              let placedDateStr = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
              if (orderData.timeline?.orderedAt) {
                const ts = orderData.timeline.orderedAt;
                const d = typeof ts.toMillis === 'function' ? new Date(ts.toMillis()) : new Date(ts as any);
                placedDateStr = d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
              } else if (orderData.createdAt) {
                const ts = orderData.createdAt;
                const d = typeof ts.toMillis === 'function' ? new Date(ts.toMillis()) : new Date(ts as any);
                placedDateStr = d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
              }
              
              history.push({
                ...orderData,
                id: orderId,
                sessionId,
                placedDateStr
              });
              localStorage.setItem('scanmenu_orders_history', JSON.stringify(history));
            }

            // Remove from active orders
            const currentStored: Array<{ orderId: string }> = JSON.parse(localStorage.getItem('scanmenu_active_orders') || '[]');
            const filteredStored = currentStored.filter(o => o.orderId !== orderId);
            localStorage.setItem('scanmenu_active_orders', JSON.stringify(filteredStored));
            if (filteredStored.length === 0) localStorage.removeItem('scanmenu_locked_table');
            delete activeDataMap[orderId];
            setActiveOrdersVersion(v => v + 1);
          } else {
            activeDataMap[orderId] = { ...orderData, id: orderId, sessionId } as Order;
            setActiveOrders(Object.values(activeDataMap).sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0)));
          }
        } else {
          const currentStored: Array<{ orderId: string }> = JSON.parse(localStorage.getItem('scanmenu_active_orders') || '[]');
          const filteredStored = currentStored.filter(o => o.orderId !== orderId);
          localStorage.setItem('scanmenu_active_orders', JSON.stringify(filteredStored));
          if (filteredStored.length === 0) localStorage.removeItem('scanmenu_locked_table');
          delete activeDataMap[orderId];
          setActiveOrdersVersion(v => v + 1);
          setActiveOrders(Object.values(activeDataMap).sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0)));
        }
      });
      unsubs.push(unsub);
    });
    return () => { unsubs.forEach(unsub => unsub()); };
  }, [restaurant?.id, tableNumber, activeOrdersVersion, isPreview, hasFirebase]);

  useEffect(() => {
    const rawHistory: Array<Order & { restaurantId?: string }> = JSON.parse(localStorage.getItem('scanmenu_orders_history') || '[]');
    const history = rawHistory.filter(o =>
      isPreview
        ? !o.restaurantId || o.restaurantId === restaurant?.id
        : !o.id.startsWith('preview-order-') && (!o.restaurantId || o.restaurantId === restaurant?.id)
    );
    // Sort local history newest first
    history.sort((a, b) => {
      const timeA = typeof a.createdAt?.seconds === 'number' ? a.createdAt.seconds : Date.now();
      const timeB = typeof b.createdAt?.seconds === 'number' ? b.createdAt.seconds : Date.now();
      return timeB - timeA;
    });
    setHistoryOrders(history);
  }, [activeOrdersVersion, isPreview, restaurant?.id]);

  // const dismissActiveOrder = (orderId: string) => {
  //   const dismissed: string[] = JSON.parse(localStorage.getItem('scanmenu_dismissed_trackers') || '[]');
  //   if (!dismissed.includes(orderId)) {
  //     dismissed.push(orderId);
  //     localStorage.setItem('scanmenu_dismissed_trackers', JSON.stringify(dismissed));
  //   }
  //   setActiveOrdersVersion(v => v + 1);
  //   toast.success('Status tracker dismissed');
  // };

  // Active category scroll tracking
  useEffect(() => {
    if (deferredSearch || categories.length === 0) return;

    const handleScroll = () => {
      if (window.scrollY < 100) {
        setActiveCategory('all');
        return;
      }

      // Approximately the height of sticky headers (header 60 + search 53 + filters 48 + nav 50 + padding)
      const offset = 220;
      let currentActive = 'all';

      for (const cat of categories) {
        const el = categoryRefs.current[cat.id];
        if (el) {
          const rect = el.getBoundingClientRect();
          // If the top of the section is above or near our sticky offset, it's active
          if (rect.top <= offset + 50) {
            currentActive = cat.id;
          }
        }
      }

      setActiveCategory(currentActive);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();

    return () => window.removeEventListener('scroll', handleScroll);
  }, [categories, deferredSearch, items]);

  useEffect(() => {
    if (tableNumber) {
      localStorage.setItem('scanmenu_last_table', tableNumber);
    }
  }, [tableNumber]);

  useEffect(() => {
    if (!categoryTabsRef.current) return;
    const container = categoryTabsRef.current;
    const activeButton = container.querySelector('[data-active="true"]') as HTMLButtonElement | null;
    if (activeButton) {
      const containerRect = container.getBoundingClientRect();
      const buttonRect = activeButton.getBoundingClientRect();
      const scrollOffset = buttonRect.left - containerRect.left + container.scrollLeft - (containerRect.width / 2) + (buttonRect.width / 2);

      container.scrollTo({ left: scrollOffset, behavior: 'smooth' });
    }
  }, [activeCategory]);

  const activeItems = useMemo(() => items.filter(i => i.isAvailable), [items]);
  const filteredItems = useMemo(() => activeItems.filter(i => {
    if (vegFilter === 'veg' && !i.isVeg) return false;
    if (vegFilter === 'nonveg' && i.isVeg) return false;
    if (popularFilter && !isItemTopRated(i)) return false;
    if (deferredSearch && !i.name.toLowerCase().includes(deferredSearch.toLowerCase())) return false;
    return true;
  }).sort((a, b) => {
    if (priceSort === 'asc') return a.price - b.price;
    if (priceSort === 'desc') return b.price - a.price;
    return 0;
  }), [activeItems, vegFilter, popularFilter, deferredSearch, priceSort]);
  const getQty = useCallback((itemId: string) => {
    return cart.filter(c => c.itemId === itemId || c.itemId.startsWith(itemId + '-combo-')).reduce((s, i) => s + i.qty, 0);
  }, [cart]);

  async function handleAddExtraItemsToOrder() {
    if (!restaurant || !selectedOrderForExtra || isUpdatingOrder) return;
    
    const selectedItemIds = Object.keys(extraItemsCart).filter(id => extraItemsCart[id] > 0);
    if (selectedItemIds.length === 0) {
      toast.error('Please select at least one item');
      return;
    }
    
    setIsUpdatingOrder(true);
    try {
      const updatedItems = [...selectedOrderForExtra.items.map(item => ({ ...item }))];
      
      for (const itemId of selectedItemIds) {
        const qtyToAdd = extraItemsCart[itemId];
        
        const existingExtra = updatedItems.find(i => i.itemId === itemId && i.isExtra);
        if (existingExtra) {
          existingExtra.qty += qtyToAdd;
        } else {
          if (itemId.includes('-combo-')) {
            const parts = itemId.split('-combo-');
            const baseId = parts[0];
            const paxStr = parts[1];
            const pax = parseInt(paxStr, 10);
            
            const menuItem = items.find(i => i.id === baseId);
            if (!menuItem) continue;
            const cp = menuItem.comboPrices?.find(c => c.persons === pax);
            if (!cp) continue;
            
            const cat = categories.find(c => c.id === menuItem.categoryId);
            updatedItems.push({
              itemId: itemId,
              name: `${menuItem.name} (${cp.persons} Person${cp.persons > 1 ? 's' : ''})`,
              price: cp.price,
              qty: qtyToAdd,
              isVeg: menuItem.isVeg,
              isExtra: true,
              categoryId: menuItem.categoryId,
              categoryName: cat ? cat.name : 'Uncategorized'
            });
          } else {
            const menuItem = items.find(i => i.id === itemId);
            if (!menuItem) continue;
            const cat = categories.find(c => c.id === menuItem.categoryId);
            updatedItems.push({
              itemId: menuItem.id,
              name: menuItem.name,
              price: menuItem.price,
              qty: qtyToAdd,
              isVeg: menuItem.isVeg,
              isExtra: true,
              categoryId: menuItem.categoryId,
              categoryName: cat ? cat.name : 'Uncategorized'
            });
          }
        }
      }
      
      const newSubtotal = updatedItems.reduce((acc, item) => acc + item.price * item.qty, 0);
      const newTotal = Math.round(newSubtotal * 1.05 * 100) / 100;

      if (hasFirebase) {
        const orderRef = doc(db, 'restaurants', restaurant.id, 'orders', selectedOrderForExtra.id);
        await updateDoc(orderRef, {
          items: updatedItems,
          totalAmount: newTotal,
          updatedAt: Timestamp.now()
        });
      }

      toast.success('Extra items added successfully!');
      setSelectedOrderForExtra(null);
      setExtraItemsCart({});
      setExtraSearchQuery('');
    } catch (error: unknown) {
      console.error('Failed to add extra items:', error);
      const msg = error instanceof Error ? error.message : 'Unknown error';
      toast.error(`Failed to add extra items: ${msg}`);
    } finally {
      setIsUpdatingOrder(false);
    }
  }

  async function submitDineInOrder(params: {
    orderItems: Array<{
      itemId: string;
      name: string;
      price: number;
      qty: number;
      isVeg: boolean;
      imageUrl: string;
      categoryId?: string;
      categoryName?: string;
    }>;
    subtotal: number;
    customerName: string;
    note: string;
    isParcel: boolean;
    clearCartAfter: boolean;
  }): Promise<boolean> {
    if (!restaurant) return false;

    if (isDineIn && restaurant.settings?.ordering?.qr === false) {
      toast.error('QR Dine-In ordering is currently disabled for this restaurant.');
      return false;
    }

    const finalCustomerName = params.customerName.trim() || 'User';
    setPlacing(true);
    try {
      // Ensure the user is fully signed in anonymously before proceeding
      let currentUid = auth.currentUser?.uid;
      if (!currentUid) {
        try {
          const userCred = await signInAnonymously(auth);
          currentUid = userCred.user.uid;
        } catch {
          currentUid = 'demo-guest';
        }
      }

      const cgstRate = restaurant.tax?.cgstEnabled ? (restaurant.tax.cgstPercent / 100) : 0;
      const sgstRate = restaurant.tax?.sgstEnabled ? (restaurant.tax.sgstPercent / 100) : 0;
      const taxes = Math.round(params.subtotal * (cgstRate + sgstRate) * 100) / 100;
      const finalTotal = Math.round((params.subtotal + taxes) * 100) / 100;
      const orderRef = doc(collection(db, 'restaurants', restaurant.id, 'orders'));
      const orderId = orderRef.id;

      // Generate daily order number using IST timezone (UTC+5:30)
      const now = new Date();
      const istTime = new Date(now.getTime() + (330 * 60000));
      const orderDate = istTime.toISOString().split('T')[0];

      const counterRef = doc(db, 'restaurants', restaurant.id, 'dailyCounters', orderDate);

      const dailyOrderId = await runTransaction(db, async (transaction) => {
        const counterDoc = await transaction.get(counterRef);
        const newCount = counterDoc.exists() ? (counterDoc.data().count || 0) + 1 : 1;
        transaction.set(counterRef, { count: newCount }, { merge: true });
        return newCount + getMinDailyOrderCounter(restaurant.id);
      });

      await setDoc(orderRef, {
        customerId: currentUid,
        customerName: finalCustomerName,
        tableId: tableId || tableNumber || 'Takeaway',
        tableNumber: tableNumber || 'Takeaway',
        items: params.orderItems,
        subtotal: params.subtotal,
        taxes,
        totalAmount: finalTotal,
        status: 'pending',
        note: params.note || '',
        ratingSubmitted: false,
        dailyOrderId,
        orderDate,
        orderType: 'dinein',
        orderSource: isDineIn ? 'qr' : 'domain',
        isParcel: params.isParcel,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const activeOrdersList = JSON.parse(localStorage.getItem('scanmenu_active_orders') || '[]');
      activeOrdersList.push({ orderId, tableNumber, isParcel: params.isParcel });
      localStorage.setItem('scanmenu_active_orders', JSON.stringify(activeOrdersList));
      localStorage.setItem('scanmenu_locked_table', tableNumber);
      if (tableNumber) {
        localStorage.setItem('scanmenu_last_table', tableNumber);
      }
      localStorage.setItem('lastOrderId', orderId);
      localStorage.setItem('lastRestaurantSlug', restaurantSlug ?? '');

      if (params.clearCartAfter) {
        clearCart();
      }
      setIsParcel(false);
      setCartOpen(false);
      toast.success('Order placed!');
      setActiveTab('history');
      setActiveOrdersVersion(v => v + 1);
      return true;
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to place order';
      toast.error(msg);
      return false;
    } finally {
      setPlacing(false);
    }
  }

  async function placeOrder() {
    await submitDineInOrder({
      orderItems: cart,
      subtotal: cartTotal,
      customerName,
      note,
      isParcel,
      clearCartAfter: true,
    });
  }

  async function handleAiPlaceDineInOrder(payload: AiOrderPayload): Promise<boolean> {
    const orderItems = payload.items.map((aiItem) => {
      const baseId = aiItem.itemId.replace(/-combo-\d+p$/, '');
      const menuItem = items.find((m) => m.id === baseId);
      return {
        itemId: aiItem.itemId,
        name: aiItem.name,
        price: aiItem.price,
        qty: aiItem.qty,
        isVeg: aiItem.isVeg,
        imageUrl: menuItem?.imageUrl ?? '',
        categoryId: aiItem.categoryId,
        categoryName: aiItem.categoryName,
      };
    });

    const subtotal = orderItems.reduce((sum, i) => sum + i.price * i.qty, 0);
    const orderedIds = new Set(orderItems.map((i) => i.itemId));
    const cartMatchesOrder = cart.length > 0 && cart.every((c) => orderedIds.has(c.itemId));

    if (payload.customerName) {
      setCustomerName(payload.customerName);
    }

    return submitDineInOrder({
      orderItems,
      subtotal,
      customerName: payload.customerName || customerName,
      note: payload.note || note,
      isParcel: payload.isParcel,
      clearCartAfter: cartMatchesOrder,
    });
  }

  function handleAiAddItemsToCart(payload: AiOrderPayload) {
    payload.items.forEach((aiItem) => {
      const baseId = aiItem.itemId.replace(/-combo-\d+p$/, '');
      const menuItem = items.find((m) => m.id === baseId);
      addToCart({
        id: aiItem.itemId,
        name: aiItem.name,
        price: aiItem.price,
        isVeg: aiItem.isVeg,
        imageUrl: menuItem?.imageUrl ?? '',
        qty: aiItem.qty,
        categoryId: aiItem.categoryId,
        categoryName: aiItem.categoryName,
      });
    });

    if (payload.customerName) {
      setCustomerName(payload.customerName);
    }
    if (payload.note) {
      setNote(payload.note);
    }

    toast.success(`Added ${payload.items.reduce((sum, i) => sum + i.qty, 0)} item(s) to cart`);
    setCartOpen(true);
  }

  async function handlePlaceDeliveryOrder(selectedAddress: any, coupon: any | null, discountAmount: number) {
    if (!restaurant) return;
    setPlacing(true);
    try {
      if (isPreview) {
        let currentUid = auth.currentUser?.uid;
        if (!currentUid) {
          try {
            const userCred = await signInAnonymously(auth);
            currentUid = userCred.user.uid;
          } catch {
            currentUid = 'demo-guest';
          }
        }
        const cgstRate = restaurant.tax?.cgstEnabled ? (restaurant.tax.cgstPercent / 100) : 0;
        const sgstRate = restaurant.tax?.sgstEnabled ? (restaurant.tax.sgstPercent / 100) : 0;
        const taxes = Math.round(cartTotal * (cgstRate + sgstRate) * 100) / 100;
        const platformFee = restaurant.settings?.fees?.platformFee ?? 5;
        const places = restaurant.settings?.delivery?.places || [];
        const matchedPlace = selectedAddress?.town
          ? places.find((p: any) => p.place.toLowerCase() === selectedAddress.town.toLowerCase())
          : null;
        const deliveryFee = matchedPlace ? matchedPlace.fee : (restaurant.settings?.fees?.deliveryFee ?? 30);
        const finalTotal = Math.max(0, Math.round((cartTotal + taxes + platformFee + deliveryFee - (discountAmount || 0)) * 100) / 100);

        const now = new Date();
        const istTime = new Date(now.getTime() + (330 * 60000));
        const orderDate = istTime.toISOString().split('T')[0];
        const counterRef = doc(db, 'restaurants', restaurant.id, 'dailyCounters', orderDate);
        const dailyOrderId = await runTransaction(db, async (transaction) => {
          const counterDoc = await transaction.get(counterRef);
          const newCount = counterDoc.exists() ? (counterDoc.data().count || 0) + 1 : 1;
          transaction.set(counterRef, { count: newCount }, { merge: true });
          return newCount + getMinDailyOrderCounter(restaurant.id);
        });

        const orderRef = doc(collection(db, 'restaurants', restaurant.id, 'orders'));
        const orderId = orderRef.id;
        await setDoc(orderRef, {
          customerId: currentUid,
          customerName: selectedAddress.name || customerName || 'User',
          customerPhone: selectedAddress.phone,
          tableId: 'Delivery',
          tableNumber: 'Delivery',
          orderType: 'delivery',
          orderSource: 'domain',
          address: selectedAddress,
          items: cart,
          subtotal: cartTotal,
          taxes,
          deliveryFee,
          platformFee,
          totalAmount: finalTotal,
          status: 'pending',
          note: note || '',
          ratingSubmitted: false,
          dailyOrderId,
          orderDate,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        const activeOrdersList = JSON.parse(localStorage.getItem('scanmenu_active_orders') || '[]');
        activeOrdersList.push({ orderId, isParcel: false, tableNumber: 'Takeaway' });
        localStorage.setItem('scanmenu_active_orders', JSON.stringify(activeOrdersList));
        localStorage.setItem('lastOrderId', orderId);
        localStorage.setItem('lastRestaurantSlug', restaurantSlug ?? '');

        clearCart();
        setCartOpen(false);
        toast.success('Delivery order placed successfully!');
        setActiveTab('history');
        setActiveOrdersVersion(v => v + 1);
        return;
      }

      const customerPhoneVal = auth.currentUser?.phoneNumber || selectedAddress.phone;

      // Call our client-side transaction
      const { orderId } = await placeOrderTransaction(db, {
        restaurantId: restaurant.id,
        customerId: auth.currentUser?.uid || '',
        customerName: selectedAddress.name || customerName || 'User',
        customerPhone: customerPhoneVal,
        orderType: 'delivery',
        orderSource: 'domain',
        address: selectedAddress,
        items: cart,
        note: note || '',
        couponCode: coupon?.code || undefined,
      });

      // Save to active orders local storage
      const activeOrdersList = JSON.parse(localStorage.getItem('scanmenu_active_orders') || '[]');
      activeOrdersList.push({ orderId, isParcel: false, tableNumber: 'Takeaway' });
      localStorage.setItem('scanmenu_active_orders', JSON.stringify(activeOrdersList));
      localStorage.setItem('lastOrderId', orderId);
      localStorage.setItem('lastRestaurantSlug', restaurantSlug ?? '');

      clearCart();
      setCartOpen(false);
      toast.success('Delivery order placed successfully!');
      setActiveTab('history');
      setActiveOrdersVersion(v => v + 1);
    } catch (error: any) {
      console.error('Failed to place delivery order:', error);
      toast.error(error.message || 'Failed to place order');
    } finally {
      setPlacing(false);
    }
  }

  function scrollToCategory(catId: string) {
    setActiveCategory(catId);
    if (catId === 'all') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      const el = categoryRefs.current[catId];
      if (el) {
        const offset = 70;
        window.scrollTo({
          top: el.getBoundingClientRect().top + window.scrollY - offset,
          behavior: 'smooth'
        });
      }
    }
  }

  const loading = rLoading || mLoading;

  if (rLoading) {
    return (
      <div className="min-h-screen bg-stone-50 font-sans antialiased text-stone-900 flex justify-center">
        <div className="w-full max-w-[480px] bg-stone-50 min-h-screen relative">
          {/* Skeleton Header */}
          <header className="fixed top-0 inset-x-0 z-40 bg-stone-50/90 backdrop-blur-md border-b border-stone-200">
            <div className="max-w-[480px] mx-auto px-5 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-full bg-stone-200 animate-pulse" />
                <div className="space-y-1.5">
                  <div className="h-3.5 w-32 bg-stone-200 rounded-full animate-pulse" />
                  <div className="h-2.5 w-20 bg-stone-200 rounded-full animate-pulse" />
                </div>
              </div>
              <div className="h-9 w-9 rounded-full bg-stone-200 animate-pulse" />
            </div>
          </header>

          {/* Skeleton Hero */}
          <div className="relative pt-15">
            <div className="h-[280px] bg-stone-200 animate-pulse" />
            <div className="absolute bottom-5 left-5 right-5 space-y-2">
              <div className="flex gap-2">
                <div className="h-5 w-20 bg-white/30 rounded-full animate-pulse" />
                <div className="h-5 w-20 bg-white/30 rounded-full animate-pulse" />
              </div>
              <div className="h-8 w-48 bg-white/30 rounded-lg animate-pulse" />
              <div className="h-4 w-64 bg-white/30 rounded animate-pulse" />
            </div>
          </div>

          {/* Skeleton Filter Pills */}
          <div className="px-5 py-2.5 border-b border-stone-200/60 flex gap-2">
            {[80, 60, 80, 70].map((w, i) => (
              <div key={i} className={`h-7 bg-stone-200 rounded-full animate-pulse`} style={{ width: w }} />
            ))}
          </div>

          {/* Skeleton Category Nav */}
          <div className="px-5 py-2.5 border-b border-stone-200 flex gap-2">
            {[40, 70, 55, 80, 60].map((w, i) => (
              <div key={i} className="h-7 bg-stone-200 rounded-full animate-pulse" style={{ width: w }} />
            ))}
          </div>

          {/* Skeleton Item Cards */}
          <div className="px-5 pt-8 pb-24 space-y-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex gap-3 bg-white border border-stone-100 rounded-2xl p-4">
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-2/3 bg-stone-200 rounded animate-pulse" />
                  <div className="h-3 w-full bg-stone-100 rounded animate-pulse" />
                  <div className="h-3 w-4/5 bg-stone-100 rounded animate-pulse" />
                  <div className="flex items-center justify-between pt-2">
                    <div className="h-5 w-16 bg-stone-200 rounded animate-pulse" />
                    <div className="h-8 w-20 bg-stone-200 rounded-full animate-pulse" />
                  </div>
                </div>
                <div className="h-24 w-24 rounded-xl bg-stone-200 animate-pulse shrink-0" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="min-h-screen bg-stone-50 flex flex-col items-center justify-center p-6 text-center">
        <Utensils className="w-16 h-16 text-stone-300 mb-4" />
        <h1 className="text-xl font-bold text-stone-850">Restaurant not found</h1>
        <p className="text-stone-500 text-sm mt-2">The menu you're looking for doesn't exist.</p>
        <a href="/" className="mt-6 flex items-center gap-2 bg-stone-900 text-white px-4 py-2 rounded-lg text-sm font-semibold">
          <Home className="w-4 h-4" /> Go Home
        </a>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50 font-sans antialiased text-stone-900 flex justify-center">
      <div className="w-full max-w-[480px] md:max-w-6xl bg-stone-50 min-h-screen relative pb-36 md:pb-12 md:px-6 md:flex md:gap-8 md:items-start md:pt-24">

        {/* ===== STICKY HEADER ===== */}
        <header className={`fixed top-0 inset-x-0 z-40 transition-all duration-300 ${headerShadow ? 'bg-stone-50/90 backdrop-blur-md border-b border-stone-200' : 'bg-transparent'}`}>
          <div className="max-w-[480px] md:max-w-6xl mx-auto px-5 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              {restaurant?.logoUrl ? (
                <BlurImage src={restaurant.logoUrl} width={100} className="h-9 w-9 rounded-full shadow-sm border border-stone-200 bg-white" alt="logo" />
              ) : (
                <div className="h-9 w-9 rounded-full bg-gradient-to-br from-amber-700 to-orange-900 flex items-center justify-center shadow-sm text-white">
                  <span>🍝</span>
                </div>
              )}
              <div className="text-left">
                <div className="flex items-center gap-1.5">
                  <p className="text-sm font-bold leading-tight text-stone-900 font-display pr-1">
                    {restaurant?.name ?? ''}
                  </p>
                  {isPreview && (
                    <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 text-[9px] font-bold uppercase tracking-wider">
                      Preview
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-stone-500 leading-tight">
                  Digital Menu{tableNumber ? ` · Table ${tableNumber}` : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setMobileMenuOpen(true)}
                className="relative h-9 w-9 rounded-full bg-stone-900 text-white flex items-center justify-center shadow-md hover:scale-105 active:scale-95 transition"
                aria-label="Open menu index"
              >
                <Menu className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        {/* ===== DESKTOP LEFT RAIL ===== */}
        {activeTab === 'menu' && !search && (
          <aside className="hidden md:block w-64 shrink-0 sticky top-24 h-[calc(100vh-8rem)] overflow-y-auto scrollbar-none pb-12 border-r border-stone-200/60 pr-6">
            <h3 className="font-bold text-lg mb-4 text-stone-900 font-display px-2">Menu Index</h3>
            <ul className="space-y-1">
              <li>
                <button onClick={() => scrollToCategory('all')} className={`w-full text-left px-4 py-3 rounded-xl text-sm font-semibold transition-colors ${activeCategory === 'all' ? 'bg-[#1a1a1a] text-white shadow-md' : 'text-stone-600 hover:bg-stone-100'}`}>All Items</button>
              </li>
              {categories.map(cat => {
                const isActive = activeCategory === cat.id;
                const filteredCount = filteredItems.filter(i => i.categoryId === cat.id).length;
                if (activeItems.filter(i => i.categoryId === cat.id).length === 0) return null;
                return (
                  <li key={cat.id}>
                    <button onClick={() => scrollToCategory(cat.id)} className={`w-full text-left px-4 py-3 rounded-xl text-sm font-semibold transition-colors flex justify-between items-center ${isActive ? 'bg-[#1a1a1a] text-white shadow-md' : 'text-stone-600 hover:bg-stone-100'}`}>
                      <span className="truncate pr-2">{cat.name}</span>
                      <span className={`text-xs shrink-0 font-bold ${isActive ? 'opacity-80' : 'opacity-40'}`}>{filteredCount}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>
        )}

        {/* ===== CENTER MAIN CONTENT ===== */}
        <div className="flex-1 min-w-0 max-w-[480px] mx-auto md:max-w-none md:mx-0 w-full">

        {/* ===== HERO COVER ===== */}
        {activeTab === 'menu' && restaurant && (
          <section className="relative pt-15 md:pt-0 text-left md:rounded-2xl md:overflow-hidden md:mb-6">
            <div className="relative h-[280px] overflow-hidden">
              <BlurImage
                src={restaurant.coverImageUrl || restaurant.logoUrl || 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&q=80&w=800'}
                width={1200}
                alt="Cover"
                className="w-full h-full"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-stone-950/85 via-stone-950/30 to-transparent" />
              <div className="absolute inset-0 bg-gradient-to-b from-stone-950/30 to-transparent" />

              <div className="absolute bottom-0 inset-x-0 p-5 text-white">
                <h1 className="text-3xl font-bold tracking-tight">
                  {restaurant.name}
                </h1>
                {restaurant.address && (
                  <p className="mt-1 text-xs text-stone-300 flex items-center gap-1 leading-relaxed">
                    <MapPin className="w-3 h-3 shrink-0 text-stone-400" />
                    <span className="truncate">{restaurant.address}</span>
                  </p>
                )}
                {restaurant.description && (
                  <p className="mt-1 text-xs text-stone-200 max-w-sm leading-relaxed truncate">
                    {restaurant.description}
                  </p>
                )}
              </div>
            </div>
          </section>
        )}

        {/* ===== SEARCH BAR ===== */}
        {activeTab === 'menu' && (
          <div className="px-4 py-2.5 bg-stone-50 sticky top-[60px] z-30">
            <div className="relative rounded-xl bg-white border border-stone-200 shadow-sm flex items-center">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400 pointer-events-none" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search dishes..."
                className="w-full bg-transparent rounded-xl pl-10 pr-9 py-2.5 text-sm focus:outline-none text-stone-900 placeholder:text-stone-400"
              />
              {search && (
                <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 transition-colors">
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* ===== FILTER PILLS ===== */}
        {activeTab === 'menu' && (
          <div className="sticky top-[113px] z-30 bg-stone-50 border-b border-stone-200/60 py-2.5 px-5">
            <div className="flex gap-2 overflow-x-auto scrollbar-none">
              <button
                onClick={() => setPriceSort(prev => prev === 'none' ? 'asc' : prev === 'asc' ? 'desc' : 'none')}
                className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1 border transition-all duration-150 ${priceSort !== 'none' ? 'bg-stone-900 border-stone-900 text-white' : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-100'}`}
              >
                <ArrowUpDown className="h-3 w-3" /> {priceSort === 'none' ? 'Price' : priceSort === 'asc' ? 'Price: Low' : 'Price: High'}
              </button>
              <button
                onClick={() => setVegFilter(vegFilter === 'veg' ? 'all' : 'veg')}
                className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 border transition-all duration-150 ${vegFilter === 'veg' ? 'bg-green-600 border-green-600 text-white' : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-100'}`}
              >
                <Leaf className="h-3 w-3" /> Veg
              </button>
              <button
                onClick={() => setVegFilter(vegFilter === 'nonveg' ? 'all' : 'nonveg')}
                className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 border transition-all duration-150 ${vegFilter === 'nonveg' ? 'bg-red-600 border-red-600 text-white' : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-100'}`}
              >
                <Flame className="h-3 w-3" /> Non-Veg
              </button>
              <button
                onClick={() => setPopularFilter(!popularFilter)}
                className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1 border transition-all duration-150 ${popularFilter ? 'bg-stone-900 border-stone-900 text-white' : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-100'}`}
              >
                <Sparkles className="h-3 w-3" /> Popular
              </button>
            </div>
          </div>
        )}

        {/* ===== CATEGORY NAV ===== */}
        {activeTab === 'menu' && !search && (
          <nav className="sticky top-[161px] z-30 bg-stone-50/95 backdrop-blur-sm border-b border-stone-200 py-2.5 px-5">
            <div ref={categoryTabsRef} className="flex items-center gap-1.5 overflow-x-auto scrollbar-none relative">
              <button
                data-active={activeCategory === 'all' ? 'true' : 'false'}
                onClick={() => scrollToCategory('all')}
                className={`shrink-0 px-4 py-2 rounded-full text-xs font-semibold transition-all border whitespace-nowrap ${activeCategory === 'all' ? 'bg-[#1a1a1a] border-[#1a1a1a] text-white shadow-sm' : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-100'}`}
              >
                All
              </button>
              {categories.map(cat => {
                const totalCount = activeItems.filter(i => i.categoryId === cat.id).length;
                if (totalCount === 0) return null;
                const filteredCount = filteredItems.filter(i => i.categoryId === cat.id).length;
                const isActive = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    data-active={isActive ? 'true' : 'false'}
                    onClick={() => scrollToCategory(cat.id)}
                    className={`shrink-0 px-4 py-2 rounded-full text-xs font-semibold transition-all border whitespace-nowrap ${isActive ? 'bg-[#1a1a1a] border-[#1a1a1a] text-white shadow-sm' : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-100'}`}
                  >
                    {cat.name} <span className="opacity-60 ml-0.5">{filteredCount}</span>
                  </button>
                );
              })}
            </div>
          </nav>
        )}

        {activeTab === 'menu' ? (
          <>
            {/* ===== DISHES CONTENT ===== */}
            <main className="px-5 pb-24 text-left">
              {loading ? (
                <div className="grid grid-cols-1 gap-4 pt-10">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <ItemCardSkeleton key={i} />
                  ))}
                </div>
              ) : deferredSearch ? (
                filteredItems.length === 0 ? (
                  <div className="text-center py-20 bg-white border border-stone-200 rounded-2xl mt-6 px-4">
                    <Search className="w-10 h-10 text-stone-300 mx-auto mb-3" />
                    <p className="text-stone-500 text-sm">No dishes match your search</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 pt-8">
                    {filteredItems.map(item => (
                      <ItemCard key={item.id} item={item} qty={getQty(item.id)} onAdd={addToCart} onRemove={removeFromCart} currency={restaurant?.currency ?? '₹'} categories={categories} />
                    ))}
                  </div>
                )
              ) : (
                categories.map((cat, ci) => {
                  const catTotal = activeItems.filter(i => i.categoryId === cat.id);
                  if (catTotal.length === 0) return null;

                  const catItems = filteredItems.filter(i => i.categoryId === cat.id);
                  return (
                    <section key={cat.id} id={cat.id} ref={el => { categoryRefs.current[cat.id] = el; }} className="pt-8 scroll-mt-[160px]">
                      <div className="mb-4">
                        <p className="text-[10px] uppercase tracking-[0.2em] text-amber-700 font-semibold mb-1">
                          {String(ci + 1).padStart(2, '0')} / Menu
                        </p>
                        <h2 className="text-2xl font-bold text-stone-900 font-display">
                          {cat.name}
                        </h2>
                      </div>
                      {catItems.length === 0 ? (
                        <div className="py-8 bg-stone-50 border border-stone-200 border-dashed rounded-xl text-center">
                          <p className="text-stone-500 text-sm font-medium">Items not found for this filter</p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 gap-4">
                          {catItems.map(item => (
                            <ItemCard key={item.id} item={item} qty={getQty(item.id)} onAdd={addToCart} onRemove={removeFromCart} currency={restaurant?.currency ?? '₹'} categories={categories} />
                          ))}
                        </div>
                      )}
                    </section>
                  );
                })
              )}

              {/* Footer info */}
              {restaurant && (
                <footer className="mt-14 pt-8 border-t border-stone-200">
                  <div className="grid grid-cols-1 gap-5 text-sm">
                    <div>
                      <div className="flex items-center gap-2 text-amber-700 mb-1.5">
                        <MapPin className="h-4 w-4" />
                        <span className="text-[10px] font-semibold uppercase tracking-wider">Address</span>
                      </div>
                      <p className="text-stone-850 font-medium text-xs">{restaurant.address || 'Address configured in dashboard.'}</p>
                    </div>
                    <div>
                      <div className="flex items-center gap-2 text-amber-700 mb-1.5">
                        <Clock className="h-4 w-4" />
                        <span className="text-[10px] font-semibold uppercase tracking-wider">Hours</span>
                      </div>
                      <p className="text-stone-850 font-medium text-xs">Open 11:00 AM — 11:00 PM · 7 Days</p>
                    </div>
                    <div>
                      <div className="flex items-center gap-2 text-amber-700 mb-1.5">
                        <Phone className="h-4 w-4" />
                        <span className="text-[10px] font-semibold uppercase tracking-wider">WhatsApp</span>
                      </div>
                      <p className="text-stone-850 font-medium text-xs">{restaurant.phone}</p>
                    </div>
                  </div>
                  <div className="mt-10 mb-4 text-center space-y-1">
                    <p className="text-[11px] text-stone-400">
                      © {new Date().getFullYear()} {restaurant.name}
                    </p>
                    <a href="/" target="_blank" rel="noopener noreferrer" className="inline-block text-[11px] font-semibold text-amber-600 hover:text-amber-700 transition-colors">
                      Want this for your restaurant? Get ScanMenu ✨
                    </a>
                  </div>
                </footer>
              )}
            </main>
          </>
        ) : (
          /* ===== ORDER HISTORY ===== */
          <div className="px-5 py-24 text-left">
            <div className="text-center mb-6">
              <h2 className="text-2xl font-bold text-stone-900 font-display">My Orders</h2>
              <p className="text-xs text-stone-500 mt-1">{tableNumber ? `Table ${tableNumber}` : 'Track your active orders'}</p>
            </div>
            {(() => {
              const allDisplayOrders = [
                ...activeOrders,
                ...historyOrders
              ].sort((a, b) => {
                const timeA = typeof a.createdAt?.seconds === 'number' ? a.createdAt.seconds : Date.now();
                const timeB = typeof b.createdAt?.seconds === 'number' ? b.createdAt.seconds : Date.now();
                return timeB - timeA;
              });

              const filteredDisplayOrders = allDisplayOrders.filter(order => !tableNumber || order.tableNumber === tableNumber || order.isParcel || order.tableNumber === 'Takeaway');

              if (filteredDisplayOrders.length === 0) {
                return (
                  <div className="text-center py-16 px-4 bg-white rounded-2xl border border-dashed border-stone-200 space-y-3">
                    <History className="w-9 h-9 text-stone-300 mx-auto" />
                    <p className="font-semibold text-sm text-stone-800">No active orders</p>
                    <p className="text-xs text-stone-500 max-w-[220px] mx-auto">Orders placed will appear here.</p>
                  </div>
                );
              }

              return (
                <div className="space-y-4 pb-20">
                  {filteredDisplayOrders.map(order => {
                    const isTrackerDismissed = JSON.parse(localStorage.getItem('scanmenu_dismissed_trackers') || '[]').includes(order.id);
                    const isDeliveredOrCompleted = order.status === 'delivered' || order.status === 'completed' || order.status === 'cancelled';
                    return order.orderType === 'delivery' ? (
                      <div key={order.id} className="space-y-3.5 pb-1">
                        {!isTrackerDismissed && !isDeliveredOrCompleted && (
                          <DeliveryTracker order={order} currency={restaurant?.currency || '₹'} />
                        )}
                        <div className="bg-white border border-stone-200 rounded-xl p-4 space-y-3.5 shadow-sm text-left">
                          {(isTrackerDismissed || isDeliveredOrCompleted) && (
                            <div className="flex justify-between items-center pb-2.5 border-b border-stone-100 mb-3">
                              <div className="text-left">
                                <p className="font-bold text-xs text-stone-900">Order: #{order.dailyOrderId || order.id.slice(0, 8)}</p>
                                <p className="text-[10px] text-stone-400 mt-0.5">
                                  Placed on: {(order as any).placedDateStr || (order.createdAt ? new Date(order.createdAt.seconds * 1000).toLocaleDateString() : '')}
                                </p>
                              </div>
                              <span className={`px-2.5 py-1 ${order.status === 'cancelled' ? 'bg-red-50 text-red-750 border-red-200' : 'bg-blue-50 text-blue-700 border-blue-200'} border rounded-full text-[10px] font-bold uppercase`}>
                                {order.status === 'cancelled' ? '✓ Cancelled' : '✓ Delivered'}
                              </span>
                            </div>
                          )}
                          <div className="text-xs text-stone-605 space-y-1.5">
                            {order.items.map((item: any, idx: number) => (
                              <div key={idx} className="flex justify-between">
                                <span>{item.name} <span className="opacity-70 font-semibold">x{item.qty}</span></span>
                                <span className="font-semibold text-stone-800">{formatCurrency(item.price * item.qty, restaurant?.currency ?? '₹')}</span>
                              </div>
                            ))}
                            {/* Cost Breakdown */}
                            <div className="pt-2.5 mt-2.5 border-t border-dashed border-stone-250 space-y-1.5 text-[11px] text-stone-500">
                              <div className="flex justify-between">
                                <span>Subtotal</span>
                                <span>{formatCurrency(order.subtotal ?? (order.totalAmount - (order.deliveryFee || 0) - (order.platformFee || 0) - (order.taxes || 0)), restaurant?.currency ?? '₹')}</span>
                              </div>
                              {!!order.taxes && (
                                <div className="flex justify-between">
                                  <span>Taxes (GST)</span>
                                  <span>{formatCurrency(order.taxes, restaurant?.currency ?? '₹')}</span>
                                </div>
                              )}
                              {!!order.platformFee && (
                                <div className="flex justify-between">
                                  <span>Platform Fee</span>
                                  <span>{formatCurrency(order.platformFee, restaurant?.currency ?? '₹')}</span>
                                </div>
                              )}
                              {!!order.deliveryFee && (
                                <div className="flex justify-between">
                                  <span>Delivery Fee</span>
                                  <span>{formatCurrency(order.deliveryFee, restaurant?.currency ?? '₹')}</span>
                                </div>
                              )}
                            </div>

                            <div className="flex justify-between font-bold text-stone-950 pt-2 border-t border-solid border-stone-200">
                              <span>Total Amount</span>
                              <span>{formatCurrency(order.totalAmount, restaurant?.currency ?? '₹')}</span>
                            </div>
                            {order.address && (
                              <div className="mt-3 pt-2.5 border-t border-dashed border-stone-200 text-[10px] text-stone-500 leading-normal">
                                <p className="font-bold text-stone-700">Delivery Address:</p>
                                <p className="font-semibold text-stone-605">{order.address.name} ({order.address.phone})</p>
                                <p>{order.address.address}, {order.address.street}</p>
                                {order.address.landmark && <p className="text-stone-400 italic">Landmark: {order.address.landmark}</p>}
                                <p>{order.address.town}</p>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div key={order.id} className="bg-white border border-stone-200 rounded-xl p-4 space-y-3 shadow-sm text-left">
                        <div className="flex items-start justify-between">
                          <div>
                            {(() => {
                              const rawName = (order.customerName || '').trim();
                              const hasCustomName = rawName.length > 0 && rawName.toLowerCase() !== 'user';
                              const orderLabel = `#${order.dailyOrderId || order.id.slice(0, 8)}`;
                              return hasCustomName ? (
                                <>
                                  <p className="font-bold text-sm text-stone-950">{rawName}</p>
                                  <p className="text-[10px] text-stone-500 mt-0.5">Order: {orderLabel}</p>
                                </>
                              ) : (
                                <p className="font-bold text-sm text-stone-950">Order {orderLabel}</p>
                              );
                            })()}
                            {order.createdAt && (
                              <p className="text-[10px] text-stone-400 mt-0.5">
                                Placed at: {new Date(order.createdAt.seconds * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </p>
                            )}
                          </div>
                          <div className="flex flex-col items-end gap-2">
                            <span className={`px-3 py-1 rounded-full text-[11px] font-semibold ${order.status === 'pending' ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                              order.status === 'accepted' ? 'bg-blue-50 text-blue-700 border border-blue-200' :
                                order.status === 'preparing' ? 'bg-stone-50 text-stone-750 border border-stone-200' :
                                  order.status === 'ready' ? 'bg-blue-50 text-blue-700 border border-blue-200' : 'bg-gray-100 text-gray-500'
                              }`}>
                              {order.status === 'pending' ? 'Pending' :
                                order.status === 'accepted' ? 'Accepted' :
                                  order.status === 'preparing' ? 'In Kitchen' :
                                    order.status === 'ready' ? 'Ready' : order.status}
                            </span>
                          </div>
                        </div>
                        <div className="text-xs text-stone-600 border-t border-stone-100 pt-2.5 space-y-1.5">
                          {order.items.map((item: any, idx: number) => (
                            <div key={idx} className="flex justify-between">
                              <span>{item.name} <span className="opacity-70 font-semibold">x{item.qty}</span></span>
                              <span className="font-semibold text-stone-800">{formatCurrency(item.price * item.qty, restaurant?.currency ?? '₹')}</span>
                            </div>
                          ))}
                          {/* Cost Breakdown */}
                          <div className="pt-2.5 mt-2.5 border-t border-dashed border-stone-250 space-y-1.5 text-[11px] text-stone-500">
                            <div className="flex justify-between">
                              <span>Subtotal</span>
                              <span>{formatCurrency(order.subtotal ?? (order.totalAmount - (order.deliveryFee || 0) - (order.platformFee || 0) - (order.taxes || 0)), restaurant?.currency ?? '₹')}</span>
                            </div>
                            {!!order.taxes && (
                              <div className="flex justify-between">
                                <span>Taxes (GST)</span>
                                <span>{formatCurrency(order.taxes, restaurant?.currency ?? '₹')}</span>
                              </div>
                            )}
                            {!!order.platformFee && (
                              <div className="flex justify-between">
                                <span>Platform Fee</span>
                                <span>{formatCurrency(order.platformFee, restaurant?.currency ?? '₹')}</span>
                              </div>
                            )}
                            {!!order.deliveryFee && (
                              <div className="flex justify-between">
                                <span>Delivery Fee</span>
                                <span>{formatCurrency(order.deliveryFee, restaurant?.currency ?? '₹')}</span>
                              </div>
                            )}
                          </div>

                          <div className="flex justify-between font-bold text-stone-950 pt-2 border-t border-solid border-stone-200">
                            <span>Total Amount</span>
                            <span>{formatCurrency(order.totalAmount, restaurant?.currency ?? '₹')}</span>
                          </div>
                        </div>
                        {((order.status === 'pending' || order.status === 'accepted' || order.status === 'preparing' || order.status === 'ready') ||
                          ((order.status === 'served' || order.status === 'completed' || order.status === 'delivered') && !order.ratingSubmitted)) && (
                          <div className="mt-4 space-y-3">
                            {(order.status === 'pending' || order.status === 'accepted' || order.status === 'preparing' || order.status === 'ready') && (
                              <button
                                onClick={() => {
                                  setSelectedOrderForExtra(order);
                                  setExtraItemsCart({});
                                  setExtraSearchQuery('');
                                }}
                                className="block w-full text-center bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold py-3 px-2 rounded-lg text-xs transition border border-stone-200"
                              >
                                + Add Extra Items
                              </button>
                            )}
                            {(order.status === 'served' || order.status === 'completed' || order.status === 'delivered') && !order.ratingSubmitted && (
                              <Link
                                to={`/${restaurantSlug}/rate/${order.id}`}
                                className="block text-center bg-amber-500 hover:bg-amber-600 text-white font-bold py-3 rounded-lg text-xs transition shadow-sm flex items-center justify-center gap-1.5"
                              >
                                <Star className="w-3.5 h-3.5 fill-white text-white" />
                                Leave a Rating
                              </Link>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        )}

        </div> {/* END CENTER MAIN CONTENT */}

        {/* ===== DESKTOP RIGHT CART ===== */}
        {activeTab === 'menu' && (
          <aside className="hidden md:flex w-[320px] shrink-0 sticky top-24 h-[calc(100vh-8rem)] flex-col bg-white rounded-2xl shadow-sm border border-stone-200 overflow-hidden">
            <div className="bg-stone-50 border-b border-stone-200 px-5 py-4">
              <h3 className="text-lg font-bold font-display text-stone-900">Your Order</h3>
              <p className="text-xs text-stone-500 font-medium mt-0.5">{cartCount} {cartCount === 1 ? 'item' : 'items'}</p>
            </div>
            
            {cartCount === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-stone-400">
                <ShoppingBag className="w-12 h-12 mb-3 opacity-20" />
                <p className="text-sm font-medium">Your cart is empty</p>
                <p className="text-xs mt-1">Add items from the menu to start your order.</p>
              </div>
            ) : (
              <>
                <div className="flex-1 overflow-y-auto p-2">
                  {cart.map(item => (
                    <div key={item.itemId} className="flex items-center p-3 border-b border-stone-100 last:border-0">
                      <div className="flex-1 min-w-0 pr-3">
                        <div className="flex items-start gap-1.5">
                          <div className="mt-1 shrink-0">
                            {item.isVeg ? (
                              <div className="w-2.5 h-2.5 border border-green-600 flex items-center justify-center rounded-[2px]"><div className="w-1 h-1 bg-green-600 rounded-full" /></div>
                            ) : (
                              <div className="w-2.5 h-2.5 border border-red-600 flex items-center justify-center rounded-[2px]"><div className="w-1 h-1 bg-red-600 rounded-full" /></div>
                            )}
                          </div>
                          <div>
                            <p className="text-xs font-bold text-stone-900 leading-tight">{item.name}</p>
                            <p className="text-[10px] font-medium text-stone-400 mt-0.5">{formatCurrency(item.price, restaurant?.currency ?? '₹')}</p>
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-2 shrink-0">
                        <span className="text-[13px] font-bold text-stone-900">{formatCurrency(item.price * item.qty, restaurant?.currency ?? '₹')}</span>
                        <div className="flex items-center gap-2 bg-white border border-stone-200 rounded-full p-0.5 min-h-[32px]">
                          <button onClick={() => removeFromCart(item.itemId)} className="w-7 h-7 rounded-full bg-stone-50 flex items-center justify-center text-stone-600 hover:bg-stone-200 transition-colors"><Minus className="h-3 w-3" /></button>
                          <span className="w-4 text-center text-xs font-bold text-stone-900">{item.qty}</span>
                          <button onClick={() => addToCart({ id: item.itemId, name: item.name, price: item.price, isVeg: item.isVeg, imageUrl: item.imageUrl, qty: 1, categoryId: item.categoryId, categoryName: item.categoryName })} className="w-7 h-7 rounded-full bg-stone-900 flex items-center justify-center text-white hover:bg-stone-800 transition-colors"><Plus className="h-3 w-3" /></button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="bg-stone-50 p-4 border-t border-stone-200">
                  <div className="flex justify-between text-xs text-stone-500 mb-1">
                    <span>Subtotal</span><span>{formatCurrency(cartTotal, restaurant?.currency ?? '₹')}</span>
                  </div>
                  {(() => {
                    const cgst = restaurant?.tax?.cgstEnabled ? restaurant.tax.cgstPercent / 100 : 0;
                    const sgst = restaurant?.tax?.sgstEnabled ? restaurant.tax.sgstPercent / 100 : 0;
                    const taxRate = cgst + sgst;
                    const taxAmount = cartTotal * taxRate;
                    const grandTotal = cartTotal + taxAmount;
                    const hasTax = taxRate > 0;
                    return (
                      <>
                        {hasTax && (
                          <div className="flex justify-between text-xs text-stone-500 mb-2 pb-2 border-b border-stone-200/60">
                            <span>Taxes ({Math.round(taxRate * 100)}%)</span>
                            <span>{formatCurrency(taxAmount, restaurant?.currency ?? '₹')}</span>
                          </div>
                        )}
                        <div className="flex justify-between text-sm font-bold text-stone-900 mb-4">
                          <span>Total</span><span>{formatCurrency(hasTax ? grandTotal : cartTotal, restaurant?.currency ?? '₹')}</span>
                        </div>
                      </>
                    );
                  })()}
                  <button onClick={() => setCartOpen(true)} className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-bold shadow-lg shadow-amber-500/20 transition flex items-center justify-center gap-2">
                    Checkout <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </>
            )}
          </aside>
        )}


        {/* ===== CART DRAWER ===== */}
        {cartOpen && (
          <div className="fixed inset-0 z-[60] flex justify-center items-end">
            <div
              className="absolute inset-0 bg-stone-950/60 backdrop-blur-sm transition-opacity"
              onClick={() => setCartOpen(false)}
            />
            <div className="relative w-full h-auto max-h-[100dvh] max-w-[480px] bg-stone-50 shadow-2xl flex flex-col z-10 rounded-t-3xl overflow-hidden animate-[slideUp_0.3s_ease-out]">
              {/* Drawer Header */}
              <div className="bg-white shrink-0 border-b border-stone-200 pt-2 pb-2">
                <div className="w-10 h-1 bg-stone-200 rounded-full mx-auto mb-2" />
                <div className="flex items-center justify-between px-4">
                  <div className="text-left">
                    <h3 className="text-2xl font-bold text-stone-900 font-display leading-tight tracking-tight">
                      Your order
                    </h3>
                    <p className="text-sm text-stone-500 mt-1">
                      {cartCount} {cartCount === 1 ? 'item' : 'items'}
                    </p>
                  </div>
                  <button
                    onClick={() => setCartOpen(false)}
                    className="h-7 w-7 rounded-full bg-stone-100 hover:bg-stone-200 flex items-center justify-center text-stone-500 transition"
                    aria-label="Close cart"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Cart Items */}
              <div className="flex-1 min-h-0 overflow-y-auto bg-white px-4 py-1 space-y-0">
                {cart.map(item => (
                  <div
                    key={item.itemId}
                    className="flex items-center py-2.5 border-b border-stone-100 last:border-0"
                  >
                    {item.imageUrl ? (
                      <BlurImage
                        src={item.imageUrl}
                        width={400}
                        alt={item.name}
                        className="h-10 w-10 rounded-md shrink-0 mr-3 bg-stone-100"
                      />
                    ) : (
                      <div className="h-10 w-10 rounded-md bg-stone-100 flex items-center justify-center text-stone-300 shrink-0 mr-3">
                        <Utensils className="h-4 w-4" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0 pr-2">
                      <div className="flex items-start gap-1.5">
                        <div className="mt-[3px] shrink-0">
                          {item.isVeg ? (
                            <div className="w-3 h-3 border border-green-600 flex items-center justify-center rounded-[2px]">
                              <div className="w-1.5 h-1.5 bg-green-600 rounded-full" />
                            </div>
                          ) : (
                            <div className="w-3 h-3 border border-red-600 flex items-center justify-center rounded-[2px]">
                              <div className="w-1.5 h-1.5 bg-red-600 rounded-full" />
                            </div>
                          )}
                        </div>
                        <div>
                          <p className="text-[13px] font-bold text-stone-900 leading-tight">{item.name}</p>
                          <p className="text-[11px] font-medium text-stone-400 mt-0.5">
                            {formatCurrency(item.price, restaurant?.currency ?? '₹')} per unit
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => removeFromCart(item.itemId)}
                          className="h-[26px] w-[26px] rounded-full bg-stone-100 flex items-center justify-center text-stone-600 hover:bg-stone-200 transition-colors"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-3 text-center text-[13px] font-bold text-stone-900">{item.qty}</span>
                        <button
                          onClick={() => addToCart({ id: item.itemId, name: item.name, price: item.price, isVeg: item.isVeg, imageUrl: item.imageUrl, qty: 1, categoryId: item.categoryId, categoryName: item.categoryName })}
                          className="h-[26px] w-[26px] rounded-full bg-[#1a1814] flex items-center justify-center text-white hover:bg-black transition-colors"
                          >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <span className="text-[13px] font-bold text-stone-900 w-[45px] text-right">
                        {formatCurrency(item.price * item.qty, restaurant?.currency ?? '₹')}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Checkout details based on Mode */}
              {isDeliveryMode ? (
                <div className="bg-white px-4 py-3 border-t border-stone-100 space-y-3 overflow-y-auto max-h-[60dvh] shrink-0">
                  <DeliveryCheckout
                    restaurantId={restaurant?.id || ''}
                    restaurant={restaurant}
                    cartTotal={cartTotal}
                    cartItems={cart}
                    currency={restaurant?.currency || '₹'}
                    onPlaceOrder={handlePlaceDeliveryOrder}
                    placing={placing}
                  />
                </div>
              ) : (
                <>
                  {/* Special instructions + Customer name */}
                  <div className="bg-white px-4 py-3 border-t border-stone-100 space-y-3 shrink-0">
                    <div>
                      <label className="text-[10px] font-bold text-amber-700 uppercase tracking-wide">Special Request (Optional)</label>
                      <input
                        value={note}
                        onChange={e => setNote(e.target.value)}
                        placeholder="e.g., no spice, extra cheese, no onions"
                        className="w-full bg-white border border-stone-200 rounded-[6px] px-3 py-2 text-[13px] mt-1.5 focus:outline-none focus:border-[#c86214] focus:ring-1 focus:ring-[#c86214] text-stone-900"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-amber-700 uppercase tracking-wide">Your Name</label>
                      <input
                        value={customerName}
                        onChange={e => setCustomerName(e.target.value)}
                        placeholder="Enter your name"
                        className="w-full bg-white border border-stone-200 rounded-[6px] px-3 py-2 text-[13px] mt-1.5 focus:outline-none focus:border-[#c86214] focus:ring-1 focus:ring-[#c86214] text-stone-900"
                      />
                    </div>
                    <div 
                      onClick={() => setIsParcel(!isParcel)}
                      className="flex items-center justify-between py-1 pt-1.5 border-t border-stone-100 cursor-pointer select-none"
                    >
                      <span className="text-[13px] font-semibold text-stone-700">Takeaway this order</span>
                      <input
                        type="checkbox"
                        checked={isParcel}
                        onChange={e => {
                          e.stopPropagation();
                          setIsParcel(e.target.checked);
                        }}
                        onClick={e => {
                          // Prevent onClick from bubbling up and double-toggling
                          e.stopPropagation();
                        }}
                        className="w-4 h-4 text-amber-600 bg-white border-stone-300 rounded focus:ring-0 cursor-pointer accent-amber-500"
                      />
                    </div>
                  </div>

                  {/* Bill Details & Place Order */}
                  <div className="border-t border-stone-200 bg-white px-4 pt-3 pb-3 space-y-2 shrink-0">
                    {(() => {
                      const cgst = restaurant?.tax?.cgstEnabled ? restaurant.tax.cgstPercent / 100 : 0;
                      const sgst = restaurant?.tax?.sgstEnabled ? restaurant.tax.sgstPercent / 100 : 0;
                      const cgstAmount = Math.round(cartTotal * cgst * 100) / 100;
                      const sgstAmount = Math.round(cartTotal * sgst * 100) / 100;
                      const grandTotal = cartTotal + cgstAmount + sgstAmount;
                      const hasCGST = cgstAmount > 0;
                      const hasSGST = sgstAmount > 0;
                      const hasTax = hasCGST || hasSGST;
                      return (
                        <>
                          <div className="flex justify-between text-[13px] text-[#6b6560]">
                            <span>Subtotal</span>
                            <span>{formatCurrency(cartTotal, restaurant?.currency ?? '₹')}</span>
                          </div>
                          {hasCGST && (
                            <div className="flex justify-between text-[13px] text-[#6b6560]">
                              <span>CGST ({restaurant!.tax!.cgstPercent}%)</span>
                              <span>{formatCurrency(cgstAmount, restaurant?.currency ?? '₹')}</span>
                            </div>
                          )}
                          {hasSGST && (
                            <div className="flex justify-between text-[13px] text-[#6b6560]">
                              <span>SGST ({restaurant!.tax!.sgstPercent}%)</span>
                              <span>{formatCurrency(sgstAmount, restaurant?.currency ?? '₹')}</span>
                            </div>
                          )}
                          <div className="flex justify-between text-base font-bold text-[#1a1814] pt-2">
                            <span>Grand Total</span>
                            <span>{formatCurrency(hasTax ? grandTotal : cartTotal, restaurant?.currency ?? '₹')}</span>
                          </div>
                        </>
                      );
                    })()}
                    <div className="pt-3 space-y-2">
                      <p className="text-[10px] font-semibold text-stone-700 flex items-center gap-1.5 justify-center bg-black/[0.04] border border-black/[0.08] py-1.5 px-3 rounded-lg select-none">
                        <span>⚠️</span>
                        <span>No cancellations and changes in quantity once placed.</span>
                      </p>
                      {isDineIn && restaurant?.settings?.ordering?.qr === false ? (
                        <div className="w-full py-3.5 px-4 bg-red-50 border border-red-200 text-red-700 font-bold rounded-xl text-xs text-center select-none uppercase tracking-wide">
                          QR ordering is currently disabled
                        </div>
                      ) : (
                        <button
                          onClick={placeOrder}
                          disabled={placing}
                          className="w-full py-3.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-bold shadow-lg shadow-amber-500/20 transition disabled:opacity-60 flex items-center justify-center gap-2"
                        >
                          {placing && <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                          Place Order
                        </button>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* ===== FLOATING CONTROLS (Cart + Nav) ===== */}
        {restaurant && (
          <div className="fixed bottom-0 left-0 right-0 z-40 pointer-events-none flex flex-col justify-end max-w-[480px] mx-auto transition-all">
            {activeTab === 'menu' && cartCount > 0 && !cartOpen && (
              <div className="w-full animate-in">
                <button
                  onClick={() => setCartOpen(true)}
                  className="pointer-events-auto w-full bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white rounded-t-2xl px-5 py-3.5 flex items-center justify-between shadow-[0_-8px_30px_rgba(245,158,11,0.2)] transition-all active:scale-[0.99]"
                >
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <div className="h-8.5 w-8.5 rounded-xl bg-white/20 flex items-center justify-center">
                        <ShoppingBag className="h-4.5 w-4.5 text-white" />
                      </div>
                      <span className="absolute -top-1.5 -right-1.5 h-5 min-w-5 px-1 rounded-full bg-stone-900 text-white text-[9px] font-bold flex items-center justify-center shadow-sm border border-white/20">
                        {cartCount}
                      </span>
                    </div>
                    <div className="text-left">
                      <p className="text-[10px] text-orange-100 font-medium">Your order</p>
                      <p className="text-xs font-bold text-white">
                        {cartCount} {cartCount === 1 ? 'item' : 'items'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-black text-white">{formatCurrency(cartTotal, restaurant?.currency ?? '₹')}</p>
                    <div className="h-7 w-7 rounded-full bg-white/20 flex items-center justify-center">
                      <ChevronRight className="h-4 w-4 text-white animate-blink-arrow" />
                    </div>
                  </div>
                </button>
              </div>
            )}

            <div className="pointer-events-auto bg-white/95 backdrop-blur-md border-t border-stone-200 shadow-[0_-8px_30px_rgb(0,0,0,0.08)] w-full flex items-center justify-around pb-[env(safe-area-inset-bottom)]">
              <button
                onClick={() => setActiveTab('menu')}
                className={`flex flex-col items-center gap-1 py-3 px-6 transition-all ${activeTab === 'menu' ? 'text-[#d97706]' : 'text-stone-500 hover:text-stone-850'}`}
              >
                <Utensils className="w-5 h-5" />
                <span className="text-[10px] font-bold tracking-wide uppercase">Menu</span>
              </button>
              <button
                onClick={() => setActiveTab('history')}
                className={`flex flex-col items-center gap-1 py-3 px-6 relative transition-all ${activeTab === 'history' ? 'text-[#d97706]' : 'text-stone-500 hover:text-stone-850'}`}
              >
                <History className="w-5 h-5" />
                <span className="text-[10px] font-bold tracking-wide uppercase">My Orders</span>
                {activeOrders.length > 0 && (
                  <span className="absolute top-2.5 right-4 w-4 h-4 bg-amber-600 text-white text-[9px] rounded-full flex items-center justify-center font-bold border border-white animate-[pop_0.15s_ease-out]">
                    {activeOrders.length}
                  </span>
                )}
              </button>
            </div>
          </div>
        )}

        {/* ===== MENU INDEX DRAWER (SLIDES RIGHT TO LEFT) ===== */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-[70] flex justify-end items-stretch">
            <div
              className="absolute inset-0 bg-stone-950/60 backdrop-blur-sm transition-opacity"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative h-full w-[82vw] max-w-[340px] bg-white shadow-2xl flex flex-col z-10 rounded-l-3xl overflow-hidden animate-[slideInRight_0.28s_cubic-bezier(0.22,1,0.36,1)]">
              <div className="bg-white shrink-0 border-b border-stone-100 py-4 pt-[max(1rem,env(safe-area-inset-top))]">
                <div className="flex items-center justify-between px-5">
                  <h3 className="text-xl font-bold text-stone-900 font-display">Menu Index</h3>
                  <button
                    onClick={() => setMobileMenuOpen(false)}
                    aria-label="Close menu index"
                    className="h-8 w-8 rounded-full bg-stone-100 flex items-center justify-center text-stone-500 hover:bg-stone-200 transition-colors"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="flex-1 overflow-y-auto px-5 py-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
                <button
                  onClick={() => { setActiveTab('menu'); scrollToCategory('all'); setMobileMenuOpen(false); }}
                  className={`w-full text-left py-4 border-b border-stone-100 font-bold text-sm flex justify-between items-center ${activeCategory === 'all' ? 'text-amber-600' : 'text-stone-700'}`}
                >
                  All Items
                  {activeCategory === 'all' && <div className="w-2 h-2 rounded-full bg-amber-600" />}
                </button>
                {categories.map(cat => {
                  const isActive = activeCategory === cat.id;
                  const filteredCount = filteredItems.filter(i => i.categoryId === cat.id).length;
                  if (activeItems.filter(i => i.categoryId === cat.id).length === 0) return null;

                  return (
                    <button
                      key={cat.id}
                      onClick={() => { setActiveTab('menu'); scrollToCategory(cat.id); setMobileMenuOpen(false); }}
                      className={`w-full text-left py-4 border-b border-stone-100 font-bold text-sm flex justify-between items-center ${isActive ? 'text-amber-600' : 'text-stone-700'}`}
                    >
                      <span>{cat.name} <span className="opacity-50 ml-1.5 text-xs font-semibold">{filteredCount}</span></span>
                      {isActive && <div className="w-2 h-2 rounded-full bg-amber-600" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ===== ADD EXTRA ITEMS DRAWER ===== */}
        {selectedOrderForExtra && (
          <div className="fixed inset-0 z-[80] flex justify-center items-end">
            <div className="absolute inset-0 bg-stone-950/60 backdrop-blur-sm" onClick={() => !isUpdatingOrder && setSelectedOrderForExtra(null)} />
            <div className="relative w-full h-[85dvh] max-w-[480px] bg-stone-50 shadow-2xl flex flex-col z-10 rounded-t-3xl overflow-hidden animate-[slideUp_0.3s_ease-out]">
              <div className="bg-white shrink-0 border-b border-stone-200 pt-3 pb-3">
                <div className="w-10 h-1.5 bg-stone-200 rounded-full mx-auto mb-3" />
                <div className="flex items-center justify-between px-5 mb-3">
                  <div>
                    <h3 className="text-xl font-bold text-stone-900 font-display leading-tight">Add Extra Items</h3>
                    <p className="text-xs text-stone-500 font-medium">To Order #{selectedOrderForExtra.dailyOrderId || selectedOrderForExtra.id.slice(0, 8)}</p>
                  </div>
                  <button 
                    onClick={() => !isUpdatingOrder && setSelectedOrderForExtra(null)} 
                    disabled={isUpdatingOrder}
                    className="h-8 w-8 rounded-full bg-stone-100 flex items-center justify-center text-stone-500 hover:bg-stone-200 disabled:opacity-50"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                
                {/* Search Bar for Extra Items */}
                <div className="px-5">
                  <div className="relative flex-1 rounded-xl bg-stone-100 border border-stone-200 focus-within:bg-white focus-within:border-amber-400 focus-within:ring-2 focus-within:ring-amber-400/20 transition-all">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
                    <input
                      value={extraSearchQuery}
                      onChange={e => setExtraSearchQuery(e.target.value)}
                      placeholder="Search for extra items..."
                      className="w-full bg-transparent rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none text-stone-900 placeholder:text-stone-400"
                    />
                    {extraSearchQuery && (
                      <button onClick={() => setExtraSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600">
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-stone-50">
                {activeItems
                  .filter(i => extraSearchQuery ? i.name.toLowerCase().includes(extraSearchQuery.toLowerCase()) : true)
                  .map(item => {
                    if (item.isCombo && item.comboPrices && item.comboPrices.length > 0) {
                      return item.comboPrices.map(cp => {
                        const comboId = `${item.id}-combo-${cp.persons}p`;
                        const currentQty = extraItemsCart[comboId] || 0;
                        return (
                          <div key={comboId} className="flex items-center justify-between p-3 bg-white border border-stone-200 rounded-xl shadow-sm">
                            <div className="flex items-start gap-2 pr-2">
                              <span className={`mt-1 w-2.5 h-2.5 rounded-sm shrink-0 border flex items-center justify-center ${item.isVeg ? 'border-green-600' : 'border-red-600'}`}>
                                <span className={`w-1 h-1 rounded-full ${item.isVeg ? 'bg-green-600' : 'bg-red-600'}`} />
                              </span>
                              <div>
                                <p className="font-bold text-sm text-stone-900 leading-tight">{item.name} <span className="text-stone-500 font-medium">({cp.persons} Pax)</span></p>
                                <p className="text-xs font-semibold text-stone-500 mt-0.5">{formatCurrency(cp.price, restaurant?.currency ?? '₹')}</p>
                              </div>
                            </div>
                            {currentQty === 0 ? (
                              <button
                                onClick={() => setExtraItemsCart(prev => ({ ...prev, [comboId]: 1 }))}
                                className="px-4 py-1.5 rounded-full border border-stone-300 text-stone-850 hover:bg-stone-50 font-bold text-xs shrink-0"
                              >
                                + Add
                              </button>
                            ) : (
                              <div className="flex items-center gap-3 bg-stone-50 border border-stone-200 rounded-full px-2 py-1 shrink-0">
                                <button
                                  onClick={() => setExtraItemsCart(prev => ({ ...prev, [comboId]: prev[comboId] - 1 }))}
                                  className="w-6 h-6 rounded-full flex items-center justify-center text-stone-600 hover:bg-stone-200"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="font-bold text-stone-800 text-xs min-w-[16px] text-center">{currentQty}</span>
                                <button
                                  onClick={() => setExtraItemsCart(prev => ({ ...prev, [comboId]: prev[comboId] + 1 }))}
                                  className="w-6 h-6 rounded-full flex items-center justify-center text-stone-800 hover:bg-stone-200"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      });
                    } else {
                      const currentQty = extraItemsCart[item.id] || 0;
                      return (
                        <div key={item.id} className="flex items-center justify-between p-3 bg-white border border-stone-200 rounded-xl shadow-sm">
                          <div className="flex items-start gap-2 pr-2">
                            <span className={`mt-1 w-2.5 h-2.5 rounded-sm shrink-0 border flex items-center justify-center ${item.isVeg ? 'border-green-600' : 'border-red-600'}`}>
                              <span className={`w-1 h-1 rounded-full ${item.isVeg ? 'bg-green-600' : 'bg-red-600'}`} />
                            </span>
                            <div>
                              <p className="font-bold text-sm text-stone-900 leading-tight">{item.name}</p>
                              <p className="text-xs font-semibold text-stone-500 mt-0.5">{formatCurrency(item.price, restaurant?.currency ?? '₹')}</p>
                            </div>
                          </div>
                          {currentQty === 0 ? (
                            <button
                              onClick={() => setExtraItemsCart(prev => ({ ...prev, [item.id]: 1 }))}
                              className="px-4 py-1.5 rounded-full border border-stone-300 text-stone-850 hover:bg-stone-50 font-bold text-xs shrink-0"
                            >
                              + Add
                            </button>
                          ) : (
                            <div className="flex items-center gap-3 bg-stone-50 border border-stone-200 rounded-full px-2 py-1 shrink-0">
                              <button
                                onClick={() => setExtraItemsCart(prev => ({ ...prev, [item.id]: prev[item.id] - 1 }))}
                                className="w-6 h-6 rounded-full flex items-center justify-center text-stone-600 hover:bg-stone-200"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="font-bold text-stone-800 text-xs min-w-[16px] text-center">{currentQty}</span>
                              <button
                                onClick={() => setExtraItemsCart(prev => ({ ...prev, [item.id]: prev[item.id] + 1 }))}
                                className="w-6 h-6 rounded-full flex items-center justify-center text-stone-800 hover:bg-stone-200"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    }
                  })}
              </div>

              <div className="p-4 border-t border-stone-200 bg-white shrink-0">
                <button
                  onClick={handleAddExtraItemsToOrder}
                  disabled={isUpdatingOrder || Object.values(extraItemsCart).every(q => q === 0)}
                  className="w-full py-3.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold shadow-lg shadow-amber-500/20 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isUpdatingOrder && <Loader2 className="w-4 h-4 animate-spin" />}
                  Confirm Extra Items
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ===== AI MENU ASSISTANT ===== */}
        {restaurant && (isPreview || hasFirebase) && (
          <AiMenuAssistant
            restaurantSlug={restaurant.slug}
            restaurantName={restaurant.name}
            currency={restaurant.currency ?? '₹'}
            isDineIn={isDineIn}
            tableNumber={tableNumber}
            autoOrderEnabled={Boolean(restaurant.settings?.ai?.autoOrder)}
            cartItems={cart.map((c) => ({
              itemId: c.itemId,
              name: c.name,
              qty: c.qty,
              price: c.price,
            }))}
            defaultCustomerName={customerName}
            defaultNote={note}
            hasCartBar={activeTab === 'menu' && cartCount > 0 && !cartOpen}
            onPlaceDineInOrder={handleAiPlaceDineInOrder}
            onAddItemsToCart={handleAiAddItemsToCart}
          />
        )}
      </div>

      <style>{`
        @keyframes slideUp { 
          from { transform: translateY(100%); } 
          to { transform: translateY(0); } 
        }
        @keyframes slideInRight {
          from { transform: translateX(100%); }
          to { transform: translateX(0); }
        }
        @keyframes blinkArrow {
          0%, 100% { opacity: 1; transform: translateX(0); }
          50% { opacity: 0.4; transform: translateX(3px); }
        }
        .animate-blink-arrow {
          animation: blinkArrow 1.2s infinite ease-in-out;
        }
        .scrollbar-none::-webkit-scrollbar { display: none; }
        .scrollbar-none { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>
    </div>
  );
}

/* ===== ITEM CARD COMPONENT ===== */
const ItemCard = memo(function ItemCard({
  item,
  qty,
  onAdd,
  onRemove,
  currency,
  categories,
}: {
  item: MenuItem;
  qty: number;
  onAdd: (i: any) => void;
  onRemove: (id: string) => void;
  currency: string;
  categories: Category[];
}) {
  const isTop = isItemTopRated(item);
  const cart = useCartStore(state => state.cart);
  const addToCart = useCartStore(state => state.addToCart);
  const removeFromCart = useCartStore(state => state.removeFromCart);

  const cat = categories.find(c => c.id === item.categoryId);
  const categoryName = cat ? cat.name : 'Uncategorized';

  return (
    <article className={`bg-white rounded-xl border border-stone-200 p-3 flex gap-3 text-left ${!item.isAvailable ? 'opacity-65' : ''}`}>
      <div className="flex-1 min-w-0 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            {item.isVeg ? (
              <div className="flex items-center justify-center w-3.5 h-3.5 border border-green-600 rounded-sm">
                <div className="w-1.5 h-1.5 rounded-full bg-green-650" />
              </div>
            ) : (
              <div className="flex items-center justify-center w-3.5 h-3.5 border border-red-600 rounded-sm">
                <div className="w-1.5 h-1.5 rounded-full bg-red-600" />
              </div>
            )}
            {isTop && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[8px] font-bold uppercase tracking-wider text-amber-700 bg-amber-50 border border-amber-200">
                <Star className="w-2 h-2 fill-amber-500 text-amber-500" /> Signature
              </span>
            )}
          </div>
          <h3 className="text-base font-bold text-stone-900 leading-tight mb-1">{item.name}</h3>
          {!item.isCombo && (
            <p className="text-sm font-semibold text-stone-900 mb-1">{formatCurrency(item.price, currency)}</p>
          )}
          {item.description && (
            <p className="text-xs text-stone-500 leading-snug line-clamp-2">{item.description}</p>
          )}

          {item.isCombo && item.comboPrices && item.comboPrices.length > 0 && (
            <div className="mt-2.5 space-y-2 border-t border-stone-100 pt-2.5">
              {item.comboPrices.map((cp) => {
                const comboOptionId = `${item.id}-combo-${cp.persons}p`;
                const optionQty = cart.find(c => c.itemId === comboOptionId)?.qty ?? 0;

                const handleAddOption = () => {
                  addToCart({
                    id: comboOptionId,
                    name: `${item.name} (${cp.persons} Person${cp.persons > 1 ? 's' : ''})`,
                    price: cp.price,
                    isVeg: item.isVeg,
                    imageUrl: item.imageUrl,
                    qty: 1,
                    categoryId: item.categoryId,
                    categoryName: categoryName
                  });
                };

                const handleRemoveOption = () => {
                  removeFromCart(comboOptionId);
                };

                return (
                  <div key={cp.persons} className="flex items-center justify-between text-xs py-1">
                    <span className="font-medium text-stone-700">
                      {cp.persons} Pax <span className="text-stone-400 font-normal">({formatCurrency(cp.price, currency)})</span>
                    </span>
                    {optionQty === 0 ? (
                      <button
                        onClick={handleAddOption}
                        disabled={!item.isAvailable}
                        className="px-3 py-1 rounded-full border border-stone-300 text-stone-850 hover:bg-stone-50 font-bold transition-all text-[11px] disabled:opacity-50"
                      >
                        + Add
                      </button>
                    ) : (
                      <div className="flex items-center gap-2 bg-stone-50 border border-stone-200 rounded-full px-1.5 py-0.5">
                        <button
                          onClick={handleRemoveOption}
                          className="w-5 h-5 rounded-full flex items-center justify-center text-stone-600 hover:bg-stone-200"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="font-bold text-stone-800 text-[11px] min-w-[12px] text-center">{optionQty}</span>
                        <button
                          onClick={handleAddOption}
                          disabled={!item.isAvailable}
                          className="w-5 h-5 rounded-full flex items-center justify-center text-stone-800 hover:bg-stone-200 disabled:opacity-50"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
      <div className="w-[110px] shrink-0 flex flex-col items-center justify-center">
        <div className="w-full aspect-square rounded-xl bg-stone-100 overflow-hidden relative mb-2 shadow-sm border border-stone-100">
          {item.imageUrl ? (
            <BlurImage src={item.imageUrl} width={200} alt={item.name} className="w-full h-full" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-stone-300">
              <Utensils className="w-6 h-6" />
            </div>
          )}
        </div>
        <div className="w-full -mt-6 relative z-10">
          {item.isCombo ? null : (!item.isAvailable ? (
            <div className="w-full py-1.5 bg-stone-100 rounded-full text-center border border-stone-200 shadow-sm">
              <span className="text-[10px] font-bold text-stone-400">Sold out</span>
            </div>
          ) : qty === 0 ? (
            <button
              onClick={() => onAdd({ ...item, categoryId: item.categoryId, categoryName })}
              className="w-full py-2 rounded-full bg-stone-900 border border-stone-900 text-white text-xs font-bold shadow-md flex items-center justify-center gap-1 hover:bg-stone-850 uppercase tracking-wide transition-colors min-h-[40px]"
            >
              Add
              <Plus className="w-3 h-3" />
            </button>
          ) : (
            <div className="w-full flex items-center justify-between bg-white border border-stone-900 rounded-full p-1 shadow-md min-h-[40px]">
              <button
                onClick={() => onRemove(item.id)}
                className="w-9 h-9 rounded-full bg-stone-100 flex items-center justify-center text-stone-800 hover:bg-stone-200 transition-colors"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="text-sm font-bold text-stone-900 w-6 text-center">{qty}</span>
              <button
                onClick={() => onAdd({ ...item, categoryId: item.categoryId, categoryName })}
                className="w-9 h-9 rounded-full bg-stone-900 flex items-center justify-center text-white hover:bg-stone-800 transition-colors shadow-sm"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </article>
  );
});;

/* ===== SKELETON COMPONENT ===== */
function ItemCardSkeleton() {
  return (
    <article className="bg-white rounded-xl border border-stone-100 p-3 flex gap-3 animate-pulse shadow-sm">
      <div className="flex-1 min-w-0 flex flex-col justify-between">
        <div>
          <div className="w-16 h-4 bg-stone-200 rounded mb-2.5" />
          <div className="w-3/4 h-5 bg-stone-200 rounded mb-2.5" />
          <div className="w-1/4 h-4 bg-stone-200 rounded mb-3" />
          <div className="w-full h-2.5 bg-stone-100 rounded mb-1.5" />
          <div className="w-5/6 h-2.5 bg-stone-100 rounded" />
        </div>
      </div>
      <div className="w-[110px] shrink-0 flex flex-col items-center">
        <div className="w-full aspect-square rounded-xl bg-stone-200 mb-2" />
        <div className="w-full h-10 bg-stone-200 rounded-full -mt-6 relative z-10 border-2 border-white" />
      </div>
    </article>
  );
}
