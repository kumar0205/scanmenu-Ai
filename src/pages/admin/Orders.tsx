import { useState, useMemo } from 'react';
import { ClipboardList, ArrowUpDown, User, Phone, MapPin, ShoppingBag, Clock } from 'lucide-react';
import { AdminHeader } from '../../components/layout/AdminHeader';
import { Badge, statusBadge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Skeleton } from '../../components/ui/Skeleton';
import { useAuthContext } from '../../context/AuthContext';
import { useI18n } from '../../context/I18nContext';
import { useOrders } from '../../hooks/useOrders';
import { updateOrderStatus } from '../../firebase/db';
import { doc, setDoc, Timestamp } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { isStaticDemoOrderId } from '../../lib/demoSeedData';
import { formatTimeAgo, formatCurrency } from '../../utils/formatters';
import { useNow } from '../../hooks/useNow';
import { PlaceOrderModal } from '../../components/admin/PlaceOrderModal';
import { Modal } from '../../components/ui/Modal';
import { DeliveryIcon } from '../../components/ui/DeliveryIcon';
import { DineInIcon } from '../../components/ui/DineInIcon';
import toast from 'react-hot-toast';
import type { Order } from '../../types';
import { motion, AnimatePresence } from 'framer-motion';
import clsx from 'clsx';

const NORMAL_TABS = ['all', 'pending', 'accepted', 'completed', 'parcel', 'extra'] as const;
const DELIVERY_TABS = ['all', 'pending', 'accepted', 'out_for_delivery', 'delivered', 'cancelled'] as const;
type StatusTab = typeof NORMAL_TABS[number] | typeof DELIVERY_TABS[number];

export default function Orders() {
  const { restaurantId, restaurant, globalStartDate, globalEndDate } = useAuthContext();
  const { t } = useI18n();

  const dateGapDays = useMemo(() => {
    if (!globalStartDate || !globalEndDate) return 0;
    const start = new Date(globalStartDate);
    const end = new Date(globalEndDate);
    const diffTime = Math.abs(end.getTime() - start.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  }, [globalStartDate, globalEndDate]);

  const isRangeInvalid = dateGapDays > 30;

  const { orders, loading } = useOrders(restaurantId, isRangeInvalid ? undefined : globalStartDate, isRangeInvalid ? undefined : globalEndDate);
  const [activeTab, setActiveTab] = useState<StatusTab>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'dinein' | 'delivery'>('all');
  const [sortOrder, setSortOrder] = useState<'latest' | 'oldest'>('oldest');
  const [isPlaceOrderOpen, setIsPlaceOrderOpen] = useState(false);
  const [selectedOrderDetails, setSelectedOrderDetails] = useState<Order | null>(null);
  const currency = restaurant?.currency ?? '₹';
  useNow(1000); // tick every second to keep formatTimeAgo live

  const filtered = orders.filter(o => {
    if (typeFilter !== 'all') {
      const isDeliveryOrder = o.orderType === 'delivery';
      if (typeFilter === 'delivery' && !isDeliveryOrder) return false;
      if (typeFilter === 'dinein' && isDeliveryOrder) return false;
    }
    if (activeTab !== 'all') {
      if (typeFilter === 'delivery') {
        if (activeTab === 'pending') {
          if (o.status !== 'pending') return false;
        } else if (activeTab === 'accepted') {
          if (o.status !== 'accepted' && o.status !== 'preparing' && o.status !== 'ready') return false;
        } else if (activeTab === 'out_for_delivery') {
          if (o.status !== 'out_for_delivery') return false;
        } else if (activeTab === 'delivered') {
          if (o.status !== 'delivered' && o.status !== 'completed') return false;
        } else if (activeTab === 'cancelled') {
          if (o.status !== 'cancelled') return false;
        }
      } else {
        if (activeTab === 'pending') {
          if (o.status !== 'pending') return false;
        } else if (activeTab === 'accepted') {
          if (o.status !== 'accepted' && o.status !== 'preparing' && o.status !== 'ready' && o.status !== 'out_for_delivery') return false;
        } else if (activeTab === 'extra') {
          if (o.status === 'completed' || o.status === 'served' || o.status === 'delivered' || o.status === 'cancelled') return false;
          if (!o.items.some(i => i.isExtra)) return false;
        } else if (activeTab === 'parcel') {
          if (!o.isParcel) return false;
        } else if (activeTab === 'completed') {
          if (o.status !== 'completed' && o.status !== 'served' && o.status !== 'delivered') return false;
        } else {
          if (o.status !== activeTab) return false;
        }
      }
    }
    return true;
  });

  const pendingCount = orders.filter(o => {
    const isDeliveryOrder = o.orderType === 'delivery';
    if (typeFilter === 'delivery' && !isDeliveryOrder) return false;
    if (typeFilter === 'dinein' && isDeliveryOrder) return false;
    return o.status === 'pending';
  }).length;

  const acceptedCount = orders.filter(o => {
    const isDeliveryOrder = o.orderType === 'delivery';
    if (typeFilter === 'delivery' && !isDeliveryOrder) return false;
    if (typeFilter === 'dinein' && isDeliveryOrder) return false;
    if (typeFilter === 'delivery') {
      return (o.status === 'accepted' || o.status === 'preparing' || o.status === 'ready');
    }
    return (o.status === 'accepted' || o.status === 'preparing' || o.status === 'ready' || o.status === 'out_for_delivery');
  }).length;

  const outForDeliveryCount = orders.filter(o => {
    const isDeliveryOrder = o.orderType === 'delivery';
    if (typeFilter === 'delivery' && !isDeliveryOrder) return false;
    return o.status === 'out_for_delivery';
  }).length;

  const sortedFiltered = [...filtered].sort((a, b) => {
    const timeA = typeof a.createdAt?.toMillis === 'function' ? a.createdAt.toMillis() : Date.now();
    const timeB = typeof b.createdAt?.toMillis === 'function' ? b.createdAt.toMillis() : Date.now();
    return sortOrder === 'latest' ? timeB - timeA : timeA - timeB;
  });

  async function advance(order: Order) {
    const isDelivery = order.orderType === 'delivery';

    const next: Record<string, Order['status']> = isDelivery ? {
      pending: 'accepted',
      accepted: 'preparing',
      preparing: 'ready',
      ready: 'out_for_delivery',
      out_for_delivery: 'delivered'
    } : {
      pending: 'accepted',
      accepted: 'preparing',
      preparing: 'ready',
      ready: 'served'
    };
    const s = next[order.status];
    if (!s || !restaurantId) return;
    try {
      if (isStaticDemoOrderId(order.id)) {
        const now = Timestamp.now();
        const nextTimeline = { ...(order.timeline || { orderedAt: order.createdAt }) };
        if (s === 'accepted') nextTimeline.acceptedAt = now;
        else if (s === 'preparing') nextTimeline.preparingAt = now;
        else if (s === 'ready') nextTimeline.readyAt = now;
        else if (s === 'out_for_delivery') nextTimeline.pickedUpAt = now;
        else if (s === 'delivered' || s === 'served' || s === 'completed') nextTimeline.deliveredAt = now;
        const { id: _id, ...orderData } = order;
        await setDoc(
          doc(db, 'restaurants', restaurantId, 'orders', order.id),
          { ...orderData, status: s, timeline: nextTimeline, updatedAt: now },
          { merge: true }
        );
      } else {
        await updateOrderStatus(restaurantId, order.id, s);
      }
      toast.success(t('orders.updateStatus'));
    } catch (err) {
      console.error('Failed to update order status:', err);
      const code = (err as { code?: string })?.code;
      const msg = err instanceof Error ? err.message : '';
      toast.error(code ? `Failed to update order status (${code})` : msg ? `Failed to update order status: ${msg}` : 'Failed to update order status');
    }
  }

  async function cancel(order: Order) {
    if (!restaurantId) return;
    if (!window.confirm('Are you sure you want to cancel this order?')) return;
    try {
      if (isStaticDemoOrderId(order.id)) {
        const { id: _id, ...orderData } = order;
        await setDoc(
          doc(db, 'restaurants', restaurantId, 'orders', order.id),
          { ...orderData, status: 'cancelled', updatedAt: Timestamp.now() },
          { merge: true }
        );
      } else {
        await updateOrderStatus(restaurantId, order.id, 'cancelled');
      }
      toast.success(t('orders.updateStatus'));
      setSelectedOrderDetails(null);
    } catch (err) {
      console.error('Failed to cancel order:', err);
      toast.error('Failed to cancel order');
    }
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className="bg-[#F8FAFC] dark:bg-premium-bg min-h-screen text-left text-slate-900 dark:text-premium-text transition-colors duration-200"
    >
      <AdminHeader title={t('header.title.orders')} showStoreToggle={false} showProfile={false}>
        <div className="flex items-center gap-1.5 sm:gap-2">
          <Button
            size="sm"
            onClick={() => setIsPlaceOrderOpen(true)}
            className="shadow-premium text-xs sm:text-sm px-2 sm:px-4"
          >
            <span className="hidden sm:inline">+ Place Order</span>
            <span className="sm:hidden">+ Order</span>
          </Button>
        </div>
      </AdminHeader>

      <div className="p-3 sm:p-6 lg:p-8 space-y-4 sm:space-y-6 lg:space-y-8 max-w-[1600px] mx-auto">
        {/* Filters */}
        <div className="flex flex-col xl:flex-row gap-4 items-start xl:items-center justify-between bg-white dark:bg-premium-card border border-slate-200 dark:border-premium-border rounded-[16px] p-4 shadow-sm dark:shadow-premium">
          <div className="flex flex-wrap gap-2 select-none">
            {(typeFilter === 'delivery' ? DELIVERY_TABS : NORMAL_TABS).map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab as any)}
                className={clsx(
                  'px-3.5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition duration-150 relative border',
                  activeTab === tab
                    ? tab === 'extra' || tab === 'parcel'
                      ? 'bg-premium-warning/15 text-premium-warning border-premium-warning/30'
                      : 'bg-premium-primary/15 text-premium-primary border-premium-primary/30'
                    : 'bg-slate-50 dark:bg-premium-bg border-slate-200 dark:border-premium-border text-slate-500 dark:text-premium-muted hover:text-slate-950 dark:hover:text-premium-text hover:border-slate-300 dark:hover:border-premium-muted/30'
                )}
              >
                {tab === 'all' ? 'All' 
                  : tab === 'extra' ? 'Extra' 
                  : tab === 'parcel' ? 'Takeaway' 
                  : tab === 'out_for_delivery' ? 'Out for Delivery'
                  : tab === 'delivered' ? 'Delivered'
                  : tab === 'cancelled' ? 'Cancelled'
                  : t(`orders.status.${tab}`)}
                {tab === 'pending' && pendingCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-premium-danger text-white text-[10px] rounded-full flex items-center justify-center font-bold shadow-sm">{pendingCount}</span>
                )}
                {tab === 'accepted' && acceptedCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-premium-warning text-premium-bg text-[10px] rounded-full flex items-center justify-center font-bold shadow-sm">{acceptedCount}</span>
                )}
                {tab === 'out_for_delivery' && outForDeliveryCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-premium-warning text-premium-bg text-[10px] rounded-full flex items-center justify-center font-bold shadow-sm">{outForDeliveryCount}</span>
                )}
              </button>
            ))}
          </div>

          <div className="flex gap-3 items-center flex-wrap w-full xl:w-auto">
            {/* Type Filter */}
            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value as 'all' | 'dinein' | 'delivery');
                setActiveTab('all');
              }}
              className="bg-slate-50 dark:bg-premium-bg border border-slate-200 dark:border-premium-border text-slate-700 dark:text-premium-text hover:text-slate-950 dark:hover:text-premium-text text-xs font-bold rounded-xl px-4 py-2.5 focus:outline-none focus:border-premium-primary cursor-pointer transition select-none h-[38px]"
            >
              <option value="all" className="bg-white dark:bg-premium-sidebar text-slate-900 dark:text-premium-text">All Types</option>
              <option value="dinein" className="bg-white dark:bg-premium-sidebar text-slate-900 dark:text-premium-text">Dine-In</option>
              <option value="delivery" className="bg-white dark:bg-premium-sidebar text-slate-900 dark:text-premium-text">Delivery</option>
            </select>

            {/* Sort Order */}
            <button
              onClick={() => setSortOrder(prev => prev === 'latest' ? 'oldest' : 'latest')}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-slate-50 dark:bg-premium-bg text-slate-600 dark:text-premium-muted hover:text-slate-950 dark:hover:text-premium-text border border-slate-200 dark:border-premium-border transition h-[38px]"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              {sortOrder === 'latest' ? 'Latest First' : 'Oldest First'}
            </button>
          </div>
        </div>

        {isRangeInvalid ? (
          <div className="text-center py-24 bg-white dark:bg-premium-card border border-premium-danger/20 rounded-2xl text-slate-400 dark:text-premium-muted space-y-3 shadow-sm bg-premium-danger/[0.02]">
            <ClipboardList className="w-12 h-12 text-premium-danger mx-auto animate-bounce" />
            <p className="text-sm font-bold text-premium-danger">Not Available</p>
            <p className="text-xs text-slate-500 dark:text-premium-muted">
              Maximum 30 days gap is allowed. Selected range has {dateGapDays} days.
            </p>
          </div>
        ) : loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-56 bg-white dark:bg-premium-card border border-slate-200 dark:border-premium-border rounded-2xl animate-pulse" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-24 bg-white dark:bg-premium-card border border-slate-200 dark:border-premium-border rounded-2xl text-slate-400 dark:text-premium-muted space-y-3 shadow-sm">
            <ClipboardList className="w-12 h-12 text-slate-200 dark:text-premium-border mx-auto" />
            <p className="text-sm font-semibold">{t('orders.noOrders')}</p>
          </div>
        ) : (
          <motion.div 
            layout
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch"
          >
            <AnimatePresence mode="popLayout">
              {sortedFiltered.map(order => (
                <motion.div
                  key={order.id}
                  layout
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.2 }}
                  className="h-full"
                >
                  <OrderCard 
                    order={order} 
                    allOrders={orders}
                    currency={currency}
                    onAdvance={advance}
                    onCancel={cancel}
                    onShowDetails={setSelectedOrderDetails}
                    t={t}
                  />
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        )}

        {/* Details Dialog */}
        {(() => {
          const openOrder = selectedOrderDetails 
            ? orders.find(o => o.id === selectedOrderDetails.id) || selectedOrderDetails
            : null;

          if (!openOrder) return null;

          return (
            <Modal 
              open={!!selectedOrderDetails} 
              onClose={() => {
                setSelectedOrderDetails(null);
              }}
              title={`Order Details #${openOrder.dailyOrderId || openOrder.id.slice(0, 8)}`}
              className="max-w-md"
            >
              <div className="space-y-5 text-left text-sm select-none">
                {/* Status & Channel */}
                <div className="flex justify-between items-center border-b border-slate-100 dark:border-premium-border/40 pb-3.5">
                  <div className="space-y-0.5">
                    <p className="text-[10px] text-slate-400 dark:text-premium-muted font-bold uppercase tracking-wider">Channel & Type</p>
                    <p className="text-slate-900 dark:text-premium-text font-extrabold text-sm flex items-center gap-1.5 mt-0.5">
                      {openOrder.orderType === 'delivery' ? (
                        <span className="inline-flex items-center gap-1.5">
                          <DeliveryIcon className="w-4 h-4 shrink-0" />
                          <span>Online Delivery</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5">
                          <DineInIcon className="w-4 h-4 shrink-0" />
                          <span>{`Dine-In (Table ${openOrder.tableNumber})`}</span>
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    <div className="flex items-center gap-1.5">
                      <Badge variant={statusBadge(openOrder.status)}>
                        {t(`orders.status.${openOrder.status}`)}
                      </Badge>
                    </div>
                    <span className="text-[10px] text-slate-400 dark:text-premium-muted/80 font-mono flex items-center gap-1">
                      <Clock className="w-3 h-3 text-slate-400" />
                      {new Date(openOrder.createdAt?.toMillis ? openOrder.createdAt.toMillis() : Date.now()).toLocaleString()}
                    </span>
                  </div>
                </div>

                {/* Customer Details */}
                <div className="bg-slate-50 dark:bg-premium-bg/40 border border-slate-100 dark:border-premium-border/30 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center gap-1.5 border-b border-slate-200/50 dark:border-premium-border/20 pb-2">
                    <User className="w-4 h-4 text-premium-primary" />
                    <h4 className="text-slate-900 dark:text-premium-text font-extrabold text-xs uppercase tracking-wider">Customer Info</h4>
                  </div>
                  <div className="grid grid-cols-2 gap-4 text-xs">
                    <div>
                      <span className="text-slate-400 dark:text-premium-muted font-bold block mb-0.5">Name</span>
                      <span className="text-slate-900 dark:text-premium-text font-bold">{openOrder.customerName || 'Guest'}</span>
                    </div>
                    {openOrder.customerPhone && (
                      <div>
                        <span className="text-slate-400 dark:text-premium-muted font-bold block mb-0.5">Phone</span>
                        <a href={`tel:${openOrder.customerPhone}`} className="text-premium-primary hover:underline font-bold flex items-center gap-1 mt-0.5">
                          <Phone className="w-3.5 h-3.5 text-premium-primary" />
                          {openOrder.customerPhone}
                        </a>
                      </div>
                    )}
                  </div>
                </div>

                {/* Delivery Address Details */}
                {openOrder.orderType === 'delivery' && openOrder.address && (
                  <div className="bg-slate-50 dark:bg-premium-bg/40 border border-slate-100 dark:border-premium-border/30 rounded-2xl p-4 space-y-3">
                    <div className="flex items-center gap-1.5 border-b border-slate-200/50 dark:border-premium-border/20 pb-2">
                      <MapPin className="w-4 h-4 text-premium-primary" />
                      <h4 className="text-slate-900 dark:text-premium-text font-extrabold text-xs uppercase tracking-wider">Delivery Address</h4>
                    </div>
                    <div className="text-xs space-y-1">
                      <p className="text-slate-900 dark:text-premium-text font-bold">{openOrder.address.name} ({openOrder.address.phone})</p>
                      <p className="text-slate-600 dark:text-premium-muted leading-relaxed mt-1">{openOrder.address.address}, {openOrder.address.street}</p>
                      {openOrder.address.landmark && (
                        <p className="text-slate-500 dark:text-premium-muted/70 italic mt-1 bg-amber-50 dark:bg-premium-bg/30 px-2 py-1 rounded border border-amber-100 dark:border-premium-border/20 w-fit">
                          Landmark: {openOrder.address.landmark}
                        </p>
                      )}
                      <p className="text-slate-600 dark:text-premium-muted mt-1 font-semibold">{openOrder.address.town}</p>
                    </div>
                  </div>
                )}

                {/* Items List */}
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5">
                    <ShoppingBag className="w-4 h-4 text-premium-primary" />
                    <h4 className="text-slate-900 dark:text-premium-text font-extrabold text-xs uppercase tracking-wider">Ordered Items</h4>
                  </div>
                  <div className="border border-slate-100 dark:border-premium-border/30 rounded-2xl p-4 space-y-3 bg-slate-50 dark:bg-premium-bg/40">
                    {openOrder.items.map((item, i) => (
                      <div key={i} className="flex justify-between items-center text-xs pb-2 border-b border-slate-200/50 dark:border-premium-border/10 last:border-b-0 last:pb-0">
                        <div className="flex items-center gap-2">
                          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${item.isVeg ? 'bg-[#22c55e]' : 'bg-premium-danger'}`} />
                          <span className="text-slate-900 dark:text-premium-text font-bold">
                            {item.qty}x {item.name}
                            {item.isExtra && (
                              <span className="ml-2 px-1.5 py-0.5 rounded text-[8px] font-extrabold bg-premium-warning/15 text-premium-warning border border-premium-warning/30 uppercase tracking-wide">
                                Extra
                              </span>
                            )}
                          </span>
                        </div>
                        <span className="text-slate-900 dark:text-premium-text font-bold">{currency}{item.price * item.qty}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Note / Special request */}
                {openOrder.note && (
                  <div className="bg-amber-500/5 border border-amber-500/20 rounded-2xl p-4 text-xs space-y-1">
                    <span className="text-amber-500 font-extrabold uppercase tracking-wider block text-[10px]">Special Instructions</span>
                    <p className="text-slate-800 dark:text-premium-text font-medium leading-relaxed">{openOrder.note}</p>
                  </div>
                )}

                {/* Price breakdown */}
                <div className="border-t border-slate-100 dark:border-premium-border/40 pt-4 space-y-2 text-xs">
                  <div className="flex justify-between text-slate-500 dark:text-premium-muted font-semibold">
                    <span>Subtotal</span>
                    <span className="font-bold text-slate-800 dark:text-premium-text">{currency}{openOrder.subtotal ?? openOrder.totalAmount}</span>
                  </div>
                  {openOrder.taxes !== undefined && openOrder.taxes > 0 && (
                    <div className="flex justify-between text-slate-500 dark:text-premium-muted font-semibold">
                      <span>Taxes (CGST + SGST)</span>
                      <span className="font-bold text-slate-800 dark:text-premium-text">{currency}{openOrder.taxes}</span>
                    </div>
                  )}
                  {openOrder.platformFee !== undefined && openOrder.platformFee > 0 && (
                    <div className="flex justify-between text-slate-500 dark:text-premium-muted font-semibold">
                      <span>Platform Fee</span>
                      <span className="font-bold text-slate-800 dark:text-premium-text">{currency}{openOrder.platformFee}</span>
                    </div>
                  )}
                  {openOrder.deliveryFee !== undefined && openOrder.deliveryFee > 0 && (
                    <div className="flex justify-between text-slate-500 dark:text-premium-muted font-semibold">
                      <span>Delivery Fee</span>
                      <span className="font-bold text-slate-800 dark:text-premium-text">{currency}{openOrder.deliveryFee}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center font-bold text-slate-900 dark:text-premium-text pt-3 border-t border-slate-100 dark:border-premium-border/40">
                    <span className="text-xs uppercase tracking-wider">Grand Total</span>
                    <span className="text-lg font-extrabold text-premium-primary">{formatCurrency(openOrder.totalAmount, currency)}</span>
                  </div>
                </div>

                {/* Action buttons inside modal */}
                <div className="flex flex-col gap-2 pt-3 border-t border-slate-200 dark:border-premium-border">
                  <div className="space-y-2 w-full">
                    <div className="flex gap-3 w-full">
                      <Button 
                        size="md" 
                        variant="outline" 
                        className="flex-1"
                        onClick={() => {
                          setSelectedOrderDetails(null);
                        }}
                      >
                        Close
                      </Button>
                    </div>

                    {openOrder.status !== 'cancelled' && (
                      <Button
                        size="md"
                        variant="danger"
                        className="w-full font-bold"
                        onClick={() => {
                          cancel(openOrder);
                        }}
                      >
                        🚫 Cancel Order
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </Modal>
          );
        })()}
      </div>
      <PlaceOrderModal open={isPlaceOrderOpen} onClose={() => setIsPlaceOrderOpen(false)} />
    </motion.div>
  );
}

interface OrderCardProps {
  order: Order;
  allOrders: Order[];
  currency: string;
  onAdvance: (o: Order) => void;
  onCancel: (o: Order) => void;
  onShowDetails: (o: Order) => void;
  t: (key: string) => string;
}

function OrderCard({ order, allOrders, currency, onAdvance, onCancel, onShowDetails, t }: OrderCardProps) {
  const getOrderNumber = () => {
    if (order.dailyOrderId) return order.dailyOrderId;
    
    const orderTimeMs = typeof order.createdAt?.toMillis === 'function' ? order.createdAt.toMillis() : Date.now();
    const orderDate = new Date(orderTimeMs);
    orderDate.setHours(0, 0, 0, 0);
    const todayStart = orderDate.getTime();
    const tomorrowStart = todayStart + 86400000;

    const sameDayOrders = allOrders.filter(o => {
      const t = typeof o.createdAt?.toMillis === 'function' ? o.createdAt.toMillis() : Date.now();
      return t >= todayStart && t < tomorrowStart;
    }).sort((a, b) => {
      const tA = typeof a.createdAt?.toMillis === 'function' ? a.createdAt.toMillis() : Date.now();
      const tB = typeof b.createdAt?.toMillis === 'function' ? b.createdAt.toMillis() : Date.now();
      return tA - tB;
    });

    const idx = sameDayOrders.findIndex(o => o.id === order.id);
    return idx !== -1 ? idx + 1 : order.id.slice(-4);
  };

  return (
    <div className="bg-white dark:bg-premium-card border border-slate-200 dark:border-premium-border rounded-[16px] p-5 h-full flex flex-col gap-4 text-left shadow-sm dark:shadow-premium hover:border-premium-primary/20 transition duration-200">
      <div className="flex justify-between items-start gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="admin-num text-[14px] font-semibold text-slate-900 dark:text-premium-text whitespace-nowrap shrink-0 flex items-center gap-1">
              {order.orderType === 'delivery' ? (
                <DeliveryIcon className="w-4 h-4 shrink-0" />
              ) : (
                <DineInIcon className="w-4 h-4 shrink-0" />
              )}
              <span>#{getOrderNumber()}</span>
              {order.orderType !== 'delivery' && !(order.isParcel || order.tableNumber === 'Takeaway') && (
                <span className="admin-row-text text-slate-500 dark:text-premium-muted text-[13px] ml-1">· Table {order.tableNumber}</span>
              )}
            </p>
            {order.items.some(i => i.isExtra) && (
              <Badge variant="amber" className="text-[9px] py-0.5 px-1.5 leading-tight uppercase font-extrabold tracking-wider animate-pulse whitespace-nowrap shrink-0">
                Extra Added
              </Badge>
            )}
            {order.isParcel && (
              <Badge variant="amber" className="text-[9px] py-0.5 px-1.5 leading-tight uppercase font-extrabold tracking-wider whitespace-nowrap shrink-0">
                Takeaway
              </Badge>
            )}
            {order.orderSource === 'whatsapp' && (
              <Badge variant="green" className="text-[9px] py-0.5 px-1.5 leading-tight uppercase font-extrabold tracking-wider whitespace-nowrap shrink-0">
                💬 WhatsApp
              </Badge>
            )}
            {order.orderSource === 'domain' && (
              <Badge variant="gray" className="text-[9px] py-0.5 px-1.5 leading-tight uppercase font-extrabold tracking-wider whitespace-nowrap shrink-0">
                🌐 Website
              </Badge>
            )}
          </div>
          {order.customerName && !order.customerName.toLowerCase().includes('walk-in') && !order.customerName.toLowerCase().includes('walk in') && (
            <p className="text-slate-500 dark:text-premium-muted text-xs mt-1.5 truncate font-semibold">{order.customerName}</p>
          )}
        </div>
        <div className="flex flex-col items-end gap-1 shrink-0 select-none">
          <Badge variant={statusBadge(order.status)} className="shrink-0 whitespace-nowrap">{t(`orders.status.${order.status}`)}</Badge>
          <span className="admin-num text-[13px] font-normal text-slate-500 dark:text-premium-muted shrink-0 whitespace-nowrap mt-1">{formatTimeAgo(order.createdAt)}</span>
        </div>
      </div>

      <div className="space-y-2">
        {order.items.map((item, i) => (
          <div key={i} className="flex items-center gap-2">
            <span className={`w-2.5 h-2.5 rounded-sm shrink-0 ${item.isVeg ? 'bg-[#22c55e]' : 'bg-premium-danger'}`} />
            <span className="admin-row-text text-slate-700 dark:text-slate-200 flex-1">
              {item.qty}x {item.name}
              {item.isExtra && (
                <span className="admin-badge ml-1.5 px-1.5 py-0.5 rounded text-[11px] bg-premium-warning/15 text-premium-warning border border-premium-warning/30 uppercase tracking-wide">
                  Extra
                </span>
              )}
            </span>
            <span className="admin-num text-[13px] font-semibold text-slate-700 dark:text-slate-200 shrink-0">{currency}{item.price * item.qty}</span>
          </div>
        ))}
      </div>

      {order.note && (
        <div 
          onClick={() => toast(`Request: "${order.note}"`, { icon: '💬', id: `note-${order.id}` })}
          className="bg-premium-warning/[0.04] border border-premium-warning/20 rounded-xl p-3 cursor-pointer hover:bg-premium-warning/[0.08] transition"
        >
          <p className="text-premium-warning text-[13px] font-semibold flex items-center gap-1.5 min-w-0">
            <span className="shrink-0 whitespace-nowrap">Special Request:</span>
            <span className="admin-row-text text-[13px] text-slate-600 dark:text-premium-muted truncate min-w-0">{order.note}</span>
          </p>
        </div>
      )}

      <div className="mt-auto space-y-3 pt-1">
        <div className="flex items-center justify-between border-t border-slate-100 dark:border-premium-border/40 pt-3 select-none">
          <span className="text-slate-500 dark:text-premium-muted text-xs font-semibold uppercase tracking-wider">{t('orders.total')}</span>
          <span className="admin-num text-[14px] font-semibold text-slate-900 dark:text-premium-text">{formatCurrency(order.totalAmount, currency)}</span>
        </div>

        <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-premium-border/40 select-none">
        <Button 
          size="sm" 
          variant="outline" 
          className="flex-grow min-w-[80px]" 
          onClick={() => onShowDetails(order)}
        >
          Details
        </Button>

        {order.status === 'pending' && (
          <>
            <Button size="sm" className="flex-grow" onClick={() => onAdvance(order)}>
              Accept
            </Button>
            <Button size="sm" variant="ghost" className="text-premium-danger hover:bg-premium-danger/10" onClick={() => onCancel(order)}>
              Reject
            </Button>
          </>
        )}
        {order.status === 'accepted' && (
          <>
            <Button size="sm" variant="outline" className="flex-grow border-premium-warning/40 text-premium-warning hover:bg-premium-warning/10 bg-transparent" onClick={() => onAdvance(order)}>
              Start Cooking
            </Button>
            <Button size="sm" variant="ghost" className="text-premium-danger hover:bg-premium-danger/10" onClick={() => onCancel(order)}>
              Reject
            </Button>
          </>
        )}
        {order.status === 'preparing' && (
          <>
            <Button size="sm" variant="outline" className="flex-grow border-premium-success/40 text-premium-success hover:bg-premium-success/10 bg-transparent" onClick={() => onAdvance(order)}>
              {t('orders.status.ready')}
            </Button>
            <Button size="sm" variant="ghost" className="text-premium-danger hover:bg-premium-danger/10" onClick={() => onCancel(order)}>
              {t('orders.status.cancelled')}
            </Button>
          </>
        )}
        {order.status === 'ready' && (
          <Button size="sm" className="flex-grow" onClick={() => onAdvance(order)}>
            {order.orderType === 'delivery' ? 'Handover' : 'Serve'}
          </Button>
        )}
        {order.status === 'out_for_delivery' && (
          <Button size="sm" className="flex-grow" onClick={() => onAdvance(order)}>
            Delivered
          </Button>
        )}
        </div>
      </div>
    </div>
  );
}
