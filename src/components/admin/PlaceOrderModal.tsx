import { useState, useEffect, useMemo } from 'react';
import { Search, Plus, Minus, Loader2, ShoppingBag, Trash2 } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { DineInIcon } from '../ui/DineInIcon';
import { useAuthContext } from '../../context/AuthContext';
import { useMenu } from '../../hooks/useMenu';
import { subscribeToTables } from '../../firebase/db';
import { db } from '../../firebase/config';
import {
  collection,
  doc,
  setDoc,
  updateDoc,
  runTransaction,
  serverTimestamp
} from 'firebase/firestore';
import toast from 'react-hot-toast';
import type { MenuItem, Table, OrderItem } from '../../types';
import { DEFAULT_PREVIEW_TABLES, isPreviewRestaurantId } from '../../lib/previewData';
import { getMinDailyOrderCounter } from '../../lib/demoSeedData';

interface PlaceOrderModalProps {
  open: boolean;
  onClose: () => void;
}

interface CartItem extends OrderItem {
  imageUrl?: string;
}

export function PlaceOrderModal({ open, onClose }: PlaceOrderModalProps) {
  const { user, restaurant, restaurantId } = useAuthContext();
  const { categories, items, loading: menuLoading } = useMenu(restaurantId);

  // Database lists
  const [tables, setTables] = useState<Table[]>([]);
  
  // Form States
  const [selectedTableType, setSelectedTableType] = useState<'dropdown' | 'takeaway' | 'custom'>('dropdown');
  const [selectedTableNumber, setSelectedTableNumber] = useState<string>('');
  const [customTableNumber, setCustomTableNumber] = useState<string>('');
  const [customerName, setCustomerName] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [autoAccept, setAutoAccept] = useState<boolean>(true);
  const [orderType, setOrderType] = useState<'dinein' | 'parcel' | 'delivery'>('dinein');
  const [deliveryName, setDeliveryName] = useState<string>('');
  const [deliveryPhone, setDeliveryPhone] = useState<string>('');
  const [deliveryAddress, setDeliveryAddress] = useState<string>('');
  const [deliveryStreet, setDeliveryStreet] = useState<string>('');
  const [deliveryLandmark, setDeliveryLandmark] = useState<string>('');
  const [deliveryTown, setDeliveryTown] = useState<string>('');
  const [placing, setPlacing] = useState<boolean>(false);

  // Menu Search/Filter States
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [activeCategoryId, setActiveCategoryId] = useState<string>('all');

  // Cart State
  const [cart, setCart] = useState<CartItem[]>([]);
  const [mobileTab, setMobileTab] = useState<'menu' | 'cart'>('menu');

  // Fetch Tables
  useEffect(() => {
    if (!restaurantId || !open) return;
    const isDemoRest = isPreviewRestaurantId(restaurantId);
    const tablesAlreadySeeded = Boolean(
      (restaurant as { demoSeeded?: { tables?: boolean } } | null)?.demoSeeded?.tables
    );
    const unsub = subscribeToTables(restaurantId, (loadedTables) => {
      const resolved =
        loadedTables.length > 0 || !isDemoRest || tablesAlreadySeeded
          ? loadedTables
          : DEFAULT_PREVIEW_TABLES;
      setTables(resolved);
      if (resolved.length > 0 && !selectedTableNumber) {
        setSelectedTableNumber(resolved[0].number);
      }
    });
    return unsub;
  }, [restaurantId, open, restaurant]);

  // Reset states when modal closes/opens
  useEffect(() => {
    if (open) {
      setCart([]);
      setCustomerName('');
      setNote('');
      setSearchTerm('');
      setActiveCategoryId('all');
      setCustomTableNumber('');
      setSelectedTableType('dropdown');
      setAutoAccept(true);
      setOrderType('dinein');
      setDeliveryName('');
      setDeliveryPhone('');
      setDeliveryAddress('');
      setDeliveryStreet('');
      setDeliveryLandmark('');
      setDeliveryTown('');
      setMobileTab('menu');
      if (tables.length > 0) {
        setSelectedTableNumber(tables[0].number);
      }
    }
  }, [open, tables]);

  // Derived Values
  const activeItems = useMemo(() => items.filter(i => i.isAvailable), [items]);
  
  const filteredItems = useMemo(() => {
    return activeItems.filter(item => {
      const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                            (item.description && item.description.toLowerCase().includes(searchTerm.toLowerCase()));
      const matchesCategory = activeCategoryId === 'all' || item.categoryId === activeCategoryId;
      return matchesSearch && matchesCategory;
    });
  }, [activeItems, searchTerm, activeCategoryId]);

  const cartTotal = useMemo(() => {
    return cart.reduce((total, item) => total + (item.price * item.qty), 0);
  }, [cart]);

  const taxDetails = useMemo(() => {
    const cgstRate = restaurant?.tax?.cgstEnabled ? (restaurant.tax.cgstPercent / 100) : 0;
    const sgstRate = restaurant?.tax?.sgstEnabled ? (restaurant.tax.sgstPercent / 100) : 0;
    const cgstAmount = Math.round(cartTotal * cgstRate * 100) / 100;
    const sgstAmount = Math.round(cartTotal * sgstRate * 100) / 100;

    const deliveryFeeVal = orderType === 'delivery'
      ? (restaurant?.settings?.delivery?.places?.find((p: any) => p.place.toLowerCase() === deliveryTown.toLowerCase())?.fee ?? restaurant?.settings?.fees?.deliveryFee ?? 40)
      : 0;

    const totalAmount = Math.round((cartTotal + deliveryFeeVal) * (1 + cgstRate + sgstRate) * 100) / 100;

    return {
      cgstAmount,
      sgstAmount,
      totalAmount,
      deliveryFee: deliveryFeeVal,
      cgstPercent: restaurant?.tax?.cgstPercent ?? 0,
      sgstPercent: restaurant?.tax?.sgstPercent ?? 0,
      cgstEnabled: restaurant?.tax?.cgstEnabled ?? false,
      sgstEnabled: restaurant?.tax?.sgstEnabled ?? false,
    };
  }, [cartTotal, restaurant, orderType, deliveryTown]);

  // Cart Mutations
  const updateQty = (item: MenuItem, change: number, comboPax?: number) => {
    const isCombo = item.isCombo && comboPax !== undefined;
    const id = isCombo ? `${item.id}-combo-${comboPax}p` : item.id;
    
    setCart(prev => {
      const existing = prev.find(c => c.itemId === id);
      if (existing) {
        const newQty = existing.qty + change;
        if (newQty <= 0) {
          return prev.filter(c => c.itemId !== id);
        }
        return prev.map(c => c.itemId === id ? { ...c, qty: newQty } : c);
      } else if (change > 0) {
        let name = item.name;
        let price = item.price;
        if (isCombo && item.comboPrices) {
          const cp = item.comboPrices.find(c => c.persons === comboPax);
          if (cp) {
            name = `${item.name} (${comboPax} Person${comboPax > 1 ? 's' : ''})`;
            price = cp.price;
          }
        }
        const category = categories.find(c => c.id === item.categoryId);
        return [
          ...prev,
          {
            itemId: id,
            name,
            price,
            qty: 1,
            isVeg: item.isVeg,
            imageUrl: item.imageUrl,
            categoryId: item.categoryId,
            categoryName: category ? category.name : 'Uncategorized'
          }
        ];
      }
      return prev;
    });
  };

  const removeItem = (itemId: string) => {
    setCart(prev => prev.filter(c => c.itemId !== itemId));
  };

  // Place Order Submitter
  const handlePlaceOrder = async () => {
    if (!restaurant || !restaurantId) return;
    if (cart.length === 0) {
      toast.error('Cart is empty. Please select at least one item.');
      return;
    }

    // Determine Table Number
    let tableNo = '';
    if (orderType === 'delivery') {
      tableNo = 'Delivery';
    } else if (orderType === 'parcel' || selectedTableType === 'takeaway') {
      tableNo = 'Takeaway';
    } else if (selectedTableType === 'custom') {
      tableNo = customTableNumber.trim();
      if (!tableNo) {
        toast.error('Please enter a custom table number.');
        return;
      }
    } else {
      tableNo = selectedTableNumber;
      if (!tableNo) {
        toast.error('Please select a table number.');
        return;
      }
    }

    let finalAddressObj: any = null;
    if (orderType === 'delivery') {
      if (!deliveryName.trim()) {
        toast.error('Please enter delivery recipient name.');
        return;
      }
      if (!deliveryPhone.trim()) {
        toast.error('Please enter delivery contact phone.');
        return;
      }
      if (!deliveryAddress.trim()) {
        toast.error('Please enter Door No / House No.');
        return;
      }
      if (!deliveryStreet.trim()) {
        toast.error('Please enter Street Name.');
        return;
      }
      if (!deliveryTown.trim()) {
        toast.error('Please select or enter Village / Town.');
        return;
      }

      finalAddressObj = {
        id: 'manual_' + Date.now().toString(36),
        title: 'Delivery',
        name: deliveryName.trim(),
        phone: deliveryPhone.trim(),
        address: deliveryAddress.trim(),
        street: deliveryStreet.trim(),
        landmark: deliveryLandmark.trim() || undefined,
        town: deliveryTown.trim(),
        pincode: ''
      };
    }

    const finalCustomerName = orderType === 'delivery'
      ? deliveryName.trim()
      : (customerName.trim() || `Table ${tableNo} Walk-in`);
    setPlacing(true);

    try {
      // Clean cart items to match schema (remove client imageUrl)
      const cleanedItems = cart.map(({ itemId, name, price, qty, isVeg, isExtra, categoryId, categoryName }) => ({
        itemId,
        name,
        price,
        qty,
        isVeg,
        ...(isExtra !== undefined ? { isExtra } : {}),
        ...(categoryId !== undefined ? { categoryId } : {}),
        ...(categoryName !== undefined ? { categoryName } : {})
      }));

      // Generate daily order number using IST timezone (UTC+5:30)
      const now = new Date();
      const istTime = new Date(now.getTime() + (330 * 60000));
      const orderDate = istTime.toISOString().split('T')[0];

      const counterRef = doc(db, 'restaurants', restaurantId, 'dailyCounters', orderDate);
      
      const dailyOrderId = await runTransaction(db, async (transaction) => {
        const counterDoc = await transaction.get(counterRef);
        const newCount = counterDoc.exists() ? (counterDoc.data().count || 0) + 1 : 1;
        transaction.set(counterRef, { count: newCount }, { merge: true });
        return newCount + getMinDailyOrderCounter(restaurantId, orderDate);
      });

      // Prepare order collection ref
      const orderRef = doc(collection(db, 'restaurants', restaurantId, 'orders'));

      // 1. Create order as pending
      await setDoc(orderRef, {
        customerId: user?.uid || restaurant.ownerId, // Authenticated user UID (or demo owner ID)
        customerName: finalCustomerName,
        tableId: tableNo,
        tableNumber: tableNo,
        items: cleanedItems,
        subtotal: cartTotal,
        taxes: taxDetails.cgstAmount + taxDetails.sgstAmount,
        totalAmount: taxDetails.totalAmount,
        status: 'pending',
        note: note || '',
        ratingSubmitted: false,
        dailyOrderId,
        orderDate,
        isParcel: orderType === 'parcel',
        orderType: orderType === 'delivery' ? 'delivery' : 'dinein',
        orderSource: 'domain',
        ...(finalAddressObj ? { address: finalAddressObj } : {}),
        ...(orderType === 'delivery' ? { deliveryFee: taxDetails.deliveryFee } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // 2. Perform admin overrides (owners have unrestricted updates under firebase.rules)
      const updates: Record<string, any> = {};
      let isUpdated = false;

      if (autoAccept) {
        updates.status = 'accepted';
        isUpdated = true;
      }

      if (isUpdated) {
        await updateDoc(orderRef, {
          ...updates,
          updatedAt: serverTimestamp()
        });
      }

      toast.success('Manual order placed successfully!');
      onClose();
    } catch (error: unknown) {
      console.error('Admin order placement error:', error);
      const msg = error instanceof Error ? error.message : 'Unknown error';
      toast.error(`Failed to place order: ${msg}`);
    } finally {
      setPlacing(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Place Manual Order"
      className="max-w-[96vw] w-full max-h-[96vh] flex flex-col"
      bodyClassName="flex-1 flex flex-col overflow-hidden p-0 min-h-0"
    >
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden min-h-0" style={{ height: 'calc(96vh - 72px)' }}>
        
        {/* Left Column: Menu Browsing */}
        <div className={`flex-1 flex flex-col border-r border-slate-200 dark:border-premium-border bg-slate-50/50 dark:bg-premium-bg/20 overflow-hidden ${
          mobileTab === 'menu' ? 'flex' : 'hidden md:flex'
        }`}>
          
          {/* Search & Categories */}
          <div className="p-4 space-y-3.5 bg-white dark:bg-premium-sidebar border-b border-slate-200 dark:border-premium-border shrink-0">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-premium-muted" />
              <Input
                type="text"
                placeholder="Search menu items..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-premium-bg border border-slate-200 dark:border-premium-border text-slate-900 dark:text-premium-text text-sm focus:outline-none"
              />
            </div>
            
            {/* Category horizontal scrolling pills */}
            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none select-none">
              <button
                onClick={() => setActiveCategoryId('all')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition-all ${
                  activeCategoryId === 'all'
                    ? 'bg-premium-primary border-premium-primary text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-premium-bg border-slate-200 dark:border-premium-border text-slate-600 dark:text-premium-muted hover:text-slate-900 dark:hover:text-premium-text'
                }`}
              >
                All Categories
              </button>
              {categories.map(cat => (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategoryId(cat.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition-all ${
                    activeCategoryId === cat.id
                      ? 'bg-premium-primary border-premium-primary text-white shadow-sm'
                      : 'bg-slate-100 dark:bg-premium-bg border-slate-200 dark:border-premium-border text-slate-655 dark:text-premium-muted hover:text-slate-900 dark:hover:text-premium-text'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          {/* Items Grid */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {menuLoading ? (
              <div className="flex flex-col items-center justify-center h-48 space-y-2">
                <Loader2 className="w-8 h-8 text-premium-primary animate-spin" />
                <span className="text-xs text-slate-400 dark:text-premium-muted">Loading menu items...</span>
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="text-center py-12 text-slate-400 dark:text-premium-muted text-sm">
                No items found matching criteria.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {filteredItems.map(item => {
                  const categoryName = categories.find(c => c.id === item.categoryId)?.name ?? '';
                  const inCartQty = item.isCombo ? 0 : (cart.find(c => c.itemId === item.id)?.qty ?? 0);

                  return (
                    <div
                      key={item.id}
                      className={`bg-white dark:bg-premium-card border rounded-2xl p-4 flex flex-col justify-between transition-all hover:shadow-md ${
                        inCartQty > 0 
                          ? 'border-premium-primary ring-1 ring-premium-primary bg-premium-primary/[0.02] dark:bg-premium-primary/[0.04]' 
                          : 'border-slate-200 dark:border-premium-border hover:border-slate-300 dark:hover:border-premium-border/80'
                      }`}
                    >
                      <div className="flex gap-3">
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            className="w-16 h-16 rounded-xl object-cover border border-slate-100 dark:border-premium-border/50 shrink-0"
                          />
                        ) : (
                          <div className="w-16 h-16 rounded-xl bg-slate-50 dark:bg-[#1a1a1a] border border-slate-200 dark:border-premium-border flex items-center justify-center text-slate-400 dark:text-premium-muted shrink-0 select-none">
                            <DineInIcon className="w-6 h-6" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${item.isVeg ? 'bg-[#22c55e]' : 'bg-premium-danger'}`} />
                            <h4 className="text-sm font-bold text-slate-900 dark:text-premium-text truncate">{item.name}</h4>
                          </div>
                          <p className="text-[10px] text-slate-400 dark:text-premium-muted uppercase tracking-wider font-semibold">{categoryName}</p>
                          <p className="text-xs text-premium-primary font-bold">
                            {restaurant?.currency ?? '₹'}{item.price}
                          </p>
                        </div>
                      </div>

                      {/* Add controls */}
                      <div className="mt-4 pt-2.5 border-t border-slate-100 dark:border-premium-border/20 flex justify-end">
                        {item.isCombo && item.comboPrices && item.comboPrices.length > 0 ? (
                          <div className="w-full space-y-2">
                            <span className="text-[10px] text-slate-400 dark:text-premium-muted font-bold block uppercase tracking-wider">Combo Offers</span>
                            {item.comboPrices.map(cp => {
                              const comboId = `${item.id}-combo-${cp.persons}p`;
                              const comboQty = cart.find(c => c.itemId === comboId)?.qty ?? 0;
                              return (
                                <div key={cp.persons} className="flex justify-between items-center text-xs bg-slate-55/10 dark:bg-premium-bg/30 p-2 rounded-xl border border-slate-200 dark:border-premium-border">
                                  <span className="text-slate-655 dark:text-premium-muted font-bold">{cp.persons} Pax ({restaurant?.currency ?? '₹'}{cp.price})</span>
                                  <div className="flex items-center gap-2">
                                    {comboQty > 0 ? (
                                      <>
                                        <button
                                          onClick={() => updateQty(item, -1, cp.persons)}
                                          className="w-5 h-5 rounded bg-slate-200 hover:bg-premium-danger hover:text-white dark:bg-premium-bg text-slate-700 dark:text-premium-text flex items-center justify-center transition-colors"
                                        >
                                          <Minus className="w-3 h-3" />
                                        </button>
                                        <span className="text-slate-900 dark:text-premium-text font-bold w-4 text-center">{comboQty}</span>
                                        <button
                                          onClick={() => updateQty(item, 1, cp.persons)}
                                          className="w-5 h-5 rounded bg-slate-200 hover:bg-premium-primary hover:text-white dark:bg-premium-bg text-slate-700 dark:text-premium-text flex items-center justify-center transition-colors"
                                        >
                                          <Plus className="w-3 h-3" />
                                        </button>
                                      </>
                                    ) : (
                                      <button
                                        onClick={() => updateQty(item, 1, cp.persons)}
                                        className="px-2 py-0.5 rounded-lg bg-transparent border border-premium-primary text-premium-primary hover:bg-premium-primary hover:text-white font-bold text-[10px] transition-all"
                                      >
                                        + Add
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <div>
                            {inCartQty > 0 ? (
                              <div className="flex items-center gap-2.5">
                                <button
                                  onClick={() => updateQty(item, -1)}
                                  className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-premium-danger hover:text-white dark:bg-[#1a1a1a] text-slate-700 dark:text-premium-text flex items-center justify-center transition-colors"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <span className="text-slate-900 dark:text-premium-text font-bold w-6 text-center text-sm">{inCartQty}</span>
                                <button
                                  onClick={() => updateQty(item, 1)}
                                  className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-premium-primary hover:text-white dark:bg-[#1a1a1a] text-slate-700 dark:text-premium-text flex items-center justify-center transition-colors"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <button
                                onClick={() => updateQty(item, 1)}
                                className="px-3 py-1 rounded-lg border border-premium-primary text-premium-primary hover:bg-premium-primary hover:text-white font-bold text-xs transition-all flex items-center gap-1"
                              >
                                <Plus className="w-3.5 h-3.5" /> Add Item
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Mobile Bottom Checkout Button */}
          {cart.length > 0 && (
            <div className="md:hidden p-3 bg-white dark:bg-premium-sidebar border-t border-slate-200 dark:border-premium-border shrink-0">
              <Button
                onClick={() => setMobileTab('cart')}
                className="w-full bg-premium-primary text-white hover:bg-premium-primary/90 font-bold text-xs uppercase tracking-wider py-2.5 flex items-center justify-center gap-1.5 border-none"
              >
                Proceed to Checkout ({cart.reduce((s, i) => s + i.qty, 0)} items)
              </Button>
            </div>
          )}
        </div>

        {/* Right Column: Checkout Info & Selected Items */}
        <div className={`w-full md:w-96 flex flex-col bg-white dark:bg-premium-sidebar border-l border-slate-200 dark:border-premium-border overflow-hidden shrink-0 ${
          mobileTab === 'cart' ? 'flex' : 'hidden md:flex'
        }`}>
          
          {/* Mobile Back Button */}
          <div className="md:hidden p-3 bg-white dark:bg-premium-sidebar border-b border-slate-200 dark:border-premium-border shrink-0">
            <button
              type="button"
              onClick={() => setMobileTab('menu')}
              className="text-xs font-semibold text-slate-500 dark:text-premium-muted hover:text-slate-900 dark:hover:text-premium-text flex items-center gap-1 bg-transparent border-none"
            >
              ← Back to Menu
            </button>
          </div>

          {/* Scrollable Upper Area (Customer Info & Cart Items) */}
          <div className="flex-1 overflow-y-auto">
            
            {/* Customer / Table Info */}
            <div className="p-5 border-b border-slate-100 dark:border-premium-border/40 space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-400 dark:text-premium-muted block mb-2 uppercase tracking-wider">Order Type</label>
                <div className="grid grid-cols-3 gap-1 bg-slate-50 dark:bg-premium-bg p-1 rounded-xl border border-slate-200/60 dark:border-premium-border">
                  <button
                    type="button"
                    onClick={() => {
                      setOrderType('dinein');
                      if (selectedTableType === 'takeaway') {
                        setSelectedTableType('dropdown');
                      }
                    }}
                    className={`py-1.5 px-2 text-xs font-bold rounded-lg transition-colors text-center ${
                      orderType === 'dinein' ? 'bg-premium-primary text-white font-bold shadow-sm' : 'text-slate-500 dark:text-premium-muted hover:text-slate-900 dark:hover:text-premium-text'
                    }`}
                  >
                    Dine-In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOrderType('parcel');
                      setSelectedTableType('takeaway');
                    }}
                    className={`py-1.5 px-2 text-xs font-bold rounded-lg transition-colors text-center ${
                      orderType === 'parcel' ? 'bg-premium-primary text-white font-bold shadow-sm' : 'text-slate-500 dark:text-premium-muted hover:text-slate-900 dark:hover:text-premium-text'
                    }`}
                  >
                    Takeaway
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOrderType('delivery');
                      setSelectedTableType('takeaway');
                    }}
                    className={`py-1.5 px-2 text-xs font-bold rounded-lg transition-colors text-center ${
                      orderType === 'delivery' ? 'bg-premium-primary text-white font-bold shadow-sm' : 'text-slate-500 dark:text-premium-muted hover:text-slate-900 dark:hover:text-premium-text'
                    }`}
                  >
                    Delivery
                  </button>
                </div>
              </div>

              {orderType === 'dinein' && (
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-400 dark:text-premium-muted block mb-1.5 uppercase tracking-wider">Select Table No</label>
                  <select
                    value={selectedTableNumber}
                    onChange={e => setSelectedTableNumber(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-premium-bg border border-slate-200 dark:border-premium-border text-slate-900 dark:text-premium-text text-sm rounded-xl px-3 py-2 focus:outline-none focus:border-premium-primary"
                  >
                    {tables.map(t => (
                      <option key={t.id} value={t.number} className="bg-white dark:bg-premium-sidebar text-slate-900 dark:text-premium-text">
                        Table {t.number}
                      </option>
                    ))}
                    {tables.length === 0 && (
                      <option value="" disabled className="bg-white dark:bg-premium-sidebar text-slate-900 dark:text-premium-text">No Tables Configured</option>
                    )}
                  </select>
                </div>
              )}

              {orderType === 'delivery' && (
                <div className="space-y-3.5 border-t border-slate-100 dark:border-premium-border/40 pt-3.5">
                  <h4 className="text-xs font-bold text-slate-900 dark:text-premium-text uppercase tracking-wider">Delivery Address Details</h4>
                  
                  <div className="grid grid-cols-2 gap-3">
                    <Input
                      type="text"
                      label="Recipient Name"
                      placeholder="Receiver's name"
                      value={deliveryName}
                      onChange={e => setDeliveryName(e.target.value)}
                      className="py-1.5"
                    />
                    <Input
                      type="tel"
                      label="Phone Number"
                      placeholder="10-digit number"
                      value={deliveryPhone}
                      onChange={e => setDeliveryPhone(e.target.value.replace(/\D/g, ''))}
                      className="py-1.5"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <Input
                      type="text"
                      label="Door No / House No"
                      placeholder="e.g. 4/12, Flat 101"
                      value={deliveryAddress}
                      onChange={e => setDeliveryAddress(e.target.value)}
                      className="py-1.5"
                    />
                    <Input
                      type="text"
                      label="Street Name"
                      placeholder="e.g. Temple Street"
                      value={deliveryStreet}
                      onChange={e => setDeliveryStreet(e.target.value)}
                      className="py-1.5"
                    />
                  </div>

                  <Input
                    type="text"
                    label="Landmark (Optional)"
                    placeholder="e.g. near Bus Stand"
                    value={deliveryLandmark}
                    onChange={e => setDeliveryLandmark(e.target.value)}
                    className="py-1.5"
                  />

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-400 dark:text-premium-muted block mb-1.5 uppercase tracking-wider">Village / Town</label>
                    {restaurant?.settings?.delivery?.places && restaurant.settings.delivery.places.length > 0 ? (
                      <select
                        value={deliveryTown}
                        onChange={e => setDeliveryTown(e.target.value)}
                        className="w-full bg-slate-55/10 dark:bg-premium-bg border border-slate-200 dark:border-premium-border text-slate-900 dark:text-premium-text text-sm rounded-xl px-3 py-2 focus:outline-none focus:border-premium-primary"
                      >
                        <option value="" className="bg-white dark:bg-premium-sidebar text-slate-900 dark:text-premium-text">Select Village/Town</option>
                        {restaurant.settings.delivery.places.map((p: any, idx: number) => (
                          <option key={idx} value={p.place} className="bg-white dark:bg-premium-sidebar text-slate-900 dark:text-premium-text">
                            {p.place} (+{restaurant?.currency || '₹'}{p.fee})
                          </option>
                        ))}
                      </select>
                    ) : (
                      <Input
                        type="text"
                        placeholder="e.g. Town Name"
                        value={deliveryTown}
                        onChange={e => setDeliveryTown(e.target.value)}
                        className="py-1.5"
                      />
                    )}
                  </div>
                </div>
              )}

              <Input
                type="text"
                label="Customer Name (Optional)"
                placeholder="e.g. John Doe"
                value={customerName}
                onChange={e => setCustomerName(e.target.value)}
                className="py-1.5"
              />

              <Input
                type="text"
                label="Special Request Note"
                placeholder="e.g. Make it spicy"
                value={note}
                onChange={e => setNote(e.target.value)}
                className="py-1.5"
              />
            </div>

            {/* Cart Header */}
            <div className="px-5 py-2.5 bg-slate-50 dark:bg-premium-bg/50 border-b border-slate-100 dark:border-premium-border/40 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-400 dark:text-premium-muted uppercase tracking-wider flex items-center gap-1.5">
                <ShoppingBag className="w-3.5 h-3.5 text-premium-primary" /> Cart Items ({cart.length})
              </span>
              {cart.length > 0 && (
                <button
                  onClick={() => setCart([])}
                  className="text-[10px] text-premium-danger hover:underline flex items-center gap-0.5 font-bold"
                >
                  Clear All
                </button>
              )}
            </div>

            {/* Cart List */}
            <div className="px-5 py-3 space-y-2">
              {cart.length === 0 ? (
                <div className="flex flex-col items-center justify-center text-center py-10 text-slate-400 dark:text-premium-muted">
                  <ShoppingBag className="w-8 h-8 mb-2 opacity-30" />
                  <p className="text-xs font-bold">Cart is empty.</p>
                  <p className="text-[10px] mt-1">Select items from the menu list.</p>
                </div>
              ) : (
                cart.map(item => (
                  <div key={item.itemId} className="flex items-center gap-2 bg-slate-50 dark:bg-premium-bg/40 border border-slate-100 dark:border-premium-border/40 rounded-xl p-2.5 text-xs">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${item.isVeg ? 'bg-[#22c55e]' : 'bg-premium-danger'}`} />
                        <p className="text-slate-900 dark:text-premium-text font-bold truncate leading-tight">{item.name}</p>
                      </div>
                      <p className="text-slate-550 dark:text-premium-muted font-bold mt-0.5">
                        {item.qty} × {restaurant?.currency ?? '₹'}{item.price}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-900 dark:text-premium-text font-bold text-right shrink-0">
                        {restaurant?.currency ?? '₹'}{item.price * item.qty}
                      </span>
                      <button
                        onClick={() => removeItem(item.itemId)}
                        className="p-1 rounded-lg text-slate-400 hover:text-premium-danger hover:bg-premium-danger/5 transition-colors"
                        aria-label="Remove item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

          </div>

          {/* Sticky Bottom Area (Overrides & Pricing) */}
          <div className="border-t border-slate-200 dark:border-premium-border bg-slate-50/50 dark:bg-premium-bg/25 shrink-0">
            
            {/* Quick Override Settings */}
            <div className="p-4 border-b border-slate-200/50 dark:border-premium-border/20 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="auto-accept" className="text-slate-655 dark:text-premium-muted font-bold cursor-pointer">Auto-Accept (Kitchen queue)</label>
                <input
                  id="auto-accept"
                  type="checkbox"
                  checked={autoAccept}
                  onChange={e => setAutoAccept(e.target.checked)}
                  className="w-4 h-4 text-premium-primary border-slate-300 dark:border-premium-border rounded focus:ring-0 cursor-pointer accent-premium-primary"
                />
              </div>
            </div>

            {/* Cart Pricing summary */}
            <div className="p-5 space-y-2 text-xs text-slate-500 dark:text-premium-muted">
              <div className="flex justify-between font-semibold">
                <span>Subtotal</span>
                <span className="text-slate-900 dark:text-premium-text font-bold">{restaurant?.currency ?? '₹'}{cartTotal}</span>
              </div>
              {orderType === 'delivery' && (
                <div className="flex justify-between font-semibold text-[11px]">
                  <span>Delivery Fee</span>
                  <span className="text-slate-900 dark:text-premium-text font-bold">{restaurant?.currency ?? '₹'}{taxDetails.deliveryFee}</span>
                </div>
              )}
              {taxDetails.cgstEnabled && (
                <div className="flex justify-between font-semibold text-[11px]">
                  <span>CGST ({taxDetails.cgstPercent}%)</span>
                  <span className="text-slate-900 dark:text-premium-text font-bold">{restaurant?.currency ?? '₹'}{taxDetails.cgstAmount}</span>
                </div>
              )}
              {taxDetails.sgstEnabled && (
                <div className="flex justify-between font-semibold text-[11px]">
                  <span>SGST ({taxDetails.sgstPercent}%)</span>
                  <span className="text-slate-900 dark:text-premium-text font-bold">{restaurant?.currency ?? '₹'}{taxDetails.sgstAmount}</span>
                </div>
              )}
              <div className="flex justify-between items-center text-sm font-bold text-slate-900 dark:text-premium-text border-t border-slate-200 dark:border-premium-border pt-3.5 mt-2">
                <span className="uppercase tracking-wider text-xs">Total Amount</span>
                <span className="text-lg font-extrabold text-premium-primary">{restaurant?.currency ?? '₹'}{taxDetails.totalAmount}</span>
              </div>

              <Button
                className="w-full mt-4 bg-premium-primary text-white hover:bg-premium-primary/95 font-bold text-xs uppercase tracking-wider py-2.5 flex items-center justify-center gap-1.5 border-none shadow-md shadow-premium-primary/10"
                onClick={handlePlaceOrder}
                disabled={placing || cart.length === 0}
              >
                {placing ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Placing...
                  </>
                ) : (
                  <>Place Order</>
                )}
              </Button>
            </div>

          </div>

        </div>

      </div>
    </Modal>
  );
}
