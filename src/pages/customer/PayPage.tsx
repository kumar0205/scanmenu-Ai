import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, onSnapshot, Timestamp } from 'firebase/firestore';
import { db, auth } from '../../firebase/config';
import { signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { formatCurrency } from '../../utils/formatters';
import {
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
  Smartphone,
  QrCode,
  ShieldCheck,
  Star,
  Gift,
  ExternalLink,
  Copy,
  Check,
  Clock,
} from 'lucide-react';
import toast from 'react-hot-toast';
import QRCode from 'qrcode';
import { useRestaurant } from '../../hooks/useRestaurant';
import { submitRating, updateOrder } from '../../firebase/db';
import { isPreviewRestaurant } from '../../lib/previewData';
import type { Order } from '../../types';

export default function PayPage() {
  const { restaurantSlug, orderId } = useParams<{ restaurantSlug: string; orderId: string }>();
  const navigate = useNavigate();
  const { restaurant, loading: rLoading } = useRestaurant(restaurantSlug);

  const [order, setOrder] = useState<Order | null>(null);
  const [oLoading, setOLoading] = useState(true);
  const [qrCodeUrl, setQrCodeUrl] = useState('');
  const [copiedUpi, setCopiedUpi] = useState(false);

  const [confirmingPayment, setConfirmingPayment] = useState(false);
  const [currentUserUid, setCurrentUserUid] = useState<string | null>(null);
  const [authInitialized, setAuthInitialized] = useState(false);

  // Rating state (shown once order payment is confirmed)
  const [stars, setStars] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
  const [reward, setReward] = useState<'discount' | 'dessert' | null>(null);
  const [submittedRating, setSubmittedRating] = useState(false);
  const [submittingRating, setSubmittingRating] = useState(false);
  const [alreadyRated, setAlreadyRated] = useState(false);

  const getMenuUrl = (tab?: string) => {
    const table = localStorage.getItem('scanmenu_last_table');
    const token = localStorage.getItem('scanmenu_last_token');
    const params = new URLSearchParams();
    if (tab) params.set('tab', tab);
    if (table) params.set('table', table);
    if (token) params.set('p', token);
    const qs = params.toString();
    return `/${restaurantSlug}${qs ? `?${qs}` : ''}`;
  };

  useEffect(() => {
    const hasFirebase =
      !!import.meta.env.VITE_FIREBASE_API_KEY &&
      import.meta.env.VITE_FIREBASE_API_KEY !== 'placeholder';
    if (!hasFirebase) {
      setAuthInitialized(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, (u) => {
      if (!u) {
        signInAnonymously(auth)
          .then((cred) => {
            setCurrentUserUid(cred.user.uid);
            setAuthInitialized(true);
          })
          .catch(() => setAuthInitialized(true));
      } else {
        setCurrentUserUid(u.uid);
        setAuthInitialized(true);
      }
    });
    return () => unsub();
  }, []);

  // Subscribe live to the placed order so extra items / payment status sync in real time
  useEffect(() => {
    if (!restaurant?.id || !orderId) return;
    setOLoading(true);
    const orderRef = doc(db, 'restaurants', restaurant.id, 'orders', orderId);
    const unsub = onSnapshot(
      orderRef,
      (snap) => {
        if (snap.exists()) {
          const data = { id: snap.id, ...snap.data() } as Order;
          setOrder(data);
          if (data.ratingSubmitted) setAlreadyRated(true);
        } else {
          setOrder(null);
        }
        setOLoading(false);
      },
      (err) => {
        console.error('PayPage order listener error:', err);
        setOLoading(false);
      }
    );
    return () => unsub();
  }, [restaurant?.id, orderId]);

  const currency = restaurant?.currency ?? '₹';
  const upiId = restaurant?.payment?.upiId?.trim() || '';
  const upiType: 'merchant' | 'personal' = restaurant?.payment?.upiType || 'merchant';
  const merchantName = (restaurant?.payment?.upiName?.trim() || restaurant?.name || 'Restaurant').trim();
  const isPreview = isPreviewRestaurant(restaurant);

  // Amounts directly from order (already include tax/fees/extras)
  const totalAmount = Number(order?.totalAmount ?? order?.total ?? 0);
  const subtotal = Number(
    order?.subtotal ??
      Math.max(
        0,
        totalAmount - (order?.deliveryFee || 0) - (order?.platformFee || 0) - (order?.taxes || 0)
      )
  );
  const taxes = Number(order?.taxes || 0);
  const deliveryFee = Number(order?.deliveryFee || 0);
  const platformFee = Number(order?.platformFee || 0);
  const hasExtras = taxes > 0 || deliveryFee > 0 || platformFee > 0;

  // Build standard NPCI UPI deep link
  const orderLabel = order?.dailyOrderId
    ? `Order-${order.dailyOrderId}`
    : `Order-${(orderId || '').slice(0, 8)}`;

  const upiLink =
    upiId && order
      ? upiType === 'merchant'
        ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(merchantName)}&am=${totalAmount.toFixed(2)}&tn=${encodeURIComponent(orderLabel)}&cu=INR`
        : `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(merchantName)}&cu=INR`
      : '';

  // Regenerate QR code whenever upiLink changes (e.g., extra items added or merchant UPI updated)
  useEffect(() => {
    if (!upiLink) {
      setQrCodeUrl('');
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(upiLink, {
      margin: 1,
      width: 320,
      color: { dark: '#1A1814', light: '#FAFAF8' },
    })
      .then((url) => {
        if (!cancelled) setQrCodeUrl(url);
      })
      .catch(() => {
        if (!cancelled) toast.error('Failed to generate payment QR code.');
      });
    return () => {
      cancelled = true;
    };
  }, [upiLink]);

  const isDifferentUser =
    !isPreview &&
    Boolean(authInitialized && order?.customerId && currentUserUid && order.customerId !== currentUserUid);

  async function handleCopyUpi() {
    if (!upiId) return;
    try {
      await navigator.clipboard.writeText(upiId);
      setCopiedUpi(true);
      toast.success('UPI ID copied!');
      setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      toast.error('Failed to copy UPI ID');
    }
  }

  async function handleConfirmPayment() {
    if (!restaurant || !order) return;
    if (isDifferentUser) {
      toast.error('Please use the original device that placed this order.');
      return;
    }
    setConfirmingPayment(true);
    try {
      await updateOrder(restaurant.id, order.id, {
        paymentStatus: 'verifying',
        paymentMethod: 'upi',
        updatedAt: Timestamp.now(),
      });
      toast.success('Payment confirmation sent to the restaurant!');
    } catch (err) {
      console.error('Failed to confirm payment:', err);
      toast.error('Failed to send payment confirmation.');
    } finally {
      setConfirmingPayment(false);
    }
  }

  async function handleRatingSubmit() {
    if (!restaurant || !order || stars === 0) {
      toast.error('Please select a star rating');
      return;
    }
    setSubmittingRating(true);
    try {
      await submitRating(restaurant.id, {
        orderId: order.id,
        customerName: order.customerName,
        tableNumber: order.tableNumber,
        stars,
        comment,
        rewardClaimed: reward,
        verified: false,
        createdAt: Timestamp.now(),
      });
      await updateOrder(restaurant.id, order.id, { ratingSubmitted: true });
      setSubmittedRating(true);
      toast.success('Thank you for your feedback!');
    } catch (err) {
      console.error(err);
      toast.error('Failed to submit rating');
    } finally {
      setSubmittingRating(false);
    }
  }

  if (rLoading || oLoading) {
    return (
      <div className="min-h-screen bg-stone-50 flex flex-col items-center justify-center p-6 text-center">
        <div className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-xl flex flex-col items-center border border-stone-100">
          <div className="w-16 h-16 rounded-full bg-stone-200 animate-pulse mb-4" />
          <div className="h-6 w-48 bg-stone-200 rounded animate-pulse mb-1" />
          <div className="h-4 w-32 bg-stone-200 rounded animate-pulse mb-6" />
          <div className="w-full aspect-square max-w-[200px] bg-stone-100 rounded-2xl animate-pulse mb-6" />
          <div className="w-full h-12 bg-stone-200 rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (!restaurant || !order) {
    return (
      <div className="min-h-screen bg-stone-50 flex flex-col items-center justify-center p-6 text-center">
        <AlertTriangle className="w-14 h-14 text-amber-500 mb-4" />
        <h1 className="font-bold text-xl text-stone-900">Order not found</h1>
        <p className="text-stone-500 text-sm mt-2 max-w-xs">
          We couldn&apos;t load this order for payment. Please return to the menu and try again.
        </p>
        <button
          onClick={() => navigate(getMenuUrl('history'))}
          className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-stone-900 hover:text-amber-600"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Orders
        </button>
      </div>
    );
  }

  const paymentStatus = order.paymentStatus || 'unpaid';

  return (
    <div className="min-h-screen bg-stone-50 text-stone-800 pb-12">
      <div className="max-w-[480px] mx-auto bg-white min-h-screen relative p-5 flex flex-col justify-between shadow-sm">
        <div className="space-y-4">
          {/* Header */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate(getMenuUrl('history'))}
              className="w-9 h-9 rounded-full bg-stone-100 hover:bg-stone-200 flex items-center justify-center text-stone-800 transition shrink-0"
              aria-label="Back to orders"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="flex flex-col text-left min-w-0">
              <span className="text-[10px] text-emerald-600 font-bold uppercase tracking-wider">
                UPI Secure Checkout
              </span>
              <h2 className="font-bold text-lg text-stone-900 leading-tight truncate">
                {restaurant.name}
              </h2>
            </div>
          </div>

          <div className="h-[1px] bg-stone-200" />

          {isDifferentUser && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-left flex gap-3 items-start">
              <AlertTriangle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-bold text-red-900">Device / Browser Mismatch</h4>
                <p className="text-[11px] text-red-700 mt-1 leading-normal">
                  Please confirm payment or submit feedback on the same device and browser that placed this order.
                </p>
              </div>
            </div>
          )}

          {paymentStatus === 'paid' ? (
            <div className="py-8 px-2 text-center space-y-5">
              <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-sm">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-bold text-2xl text-stone-900">Payment Confirmed</h3>
                <p className="text-stone-500 text-sm">
                  {order.dailyOrderId ? `Order #${order.dailyOrderId}` : 'Your order'}
                  {order.tableNumber ? ` · ${order.orderType === 'delivery' ? 'Delivery' : `Table ${order.tableNumber}`}` : ''} is marked paid.
                </p>
              </div>

              {/* Order Summary */}
              <div className="bg-stone-50 border border-stone-200 rounded-xl p-4 text-left">
                <p className="text-[11px] font-bold text-stone-500 uppercase tracking-wider">Order Summary</p>
                <div className="mt-2 divide-y divide-stone-200 text-xs">
                  {order.items.map((item, idx) => (
                    <div key={idx} className="flex justify-between py-1.5">
                      <span className="text-stone-800">
                        {item.name} <span className="text-stone-500">x{item.qty}</span>
                      </span>
                      <span className="font-semibold text-stone-900">
                        {formatCurrency(item.price * item.qty, currency)}
                      </span>
                    </div>
                  ))}
                  {hasExtras && (
                    <div className="flex justify-between pt-2 text-stone-600 text-[11px]">
                      <span>Subtotal</span>
                      <span className="font-semibold">{formatCurrency(subtotal, currency)}</span>
                    </div>
                  )}
                  {taxes > 0 && (
                    <div className="flex justify-between pt-1 text-stone-600 text-[11px]">
                      <span>Taxes (GST)</span>
                      <span>{formatCurrency(taxes, currency)}</span>
                    </div>
                  )}
                  {platformFee > 0 && (
                    <div className="flex justify-between pt-1 text-stone-600 text-[11px]">
                      <span>Platform Fee</span>
                      <span>{formatCurrency(platformFee, currency)}</span>
                    </div>
                  )}
                  {deliveryFee > 0 && (
                    <div className="flex justify-between pt-1 text-stone-600 text-[11px]">
                      <span>Delivery Fee</span>
                      <span>{formatCurrency(deliveryFee, currency)}</span>
                    </div>
                  )}
                  <div className="flex justify-between pt-2 mt-1 font-bold text-sm text-stone-900">
                    <span>Total Paid</span>
                    <span>{formatCurrency(totalAmount, currency)}</span>
                  </div>
                </div>
              </div>

              {/* Post-payment Rating */}
              {alreadyRated || submittedRating ? (
                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 text-center">
                  <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto mb-2" />
                  <p className="text-sm font-bold text-emerald-900">
                    {submittedRating ? 'Thank you for your rating!' : 'Feedback Already Submitted'}
                  </p>
                  <p className="text-xs text-emerald-700 mt-1">
                    {submittedRating ? 'Your feedback helps us serve you better.' : 'You have already rated this order.'}
                  </p>
                  {reward && (
                    <div className="mt-3 bg-white border border-emerald-200 rounded-xl p-3 text-left">
                      <p className="text-emerald-700 font-semibold text-[10px] uppercase tracking-wider">Your Reward Claimed</p>
                      <p className="text-stone-900 font-bold text-sm mt-1">
                        {reward === 'discount' ? `🎁 ${restaurant.rewards?.discountLabel}` : `🍰 ${restaurant.rewards?.dessertLabel}`}
                      </p>
                      <p className="text-stone-500 text-[10px] mt-0.5">Show this to your waiter to claim.</p>
                    </div>
                  )}
                  {restaurant.googleReviewUrl && (
                    <a
                      href={restaurant.googleReviewUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center gap-2 bg-emerald-600 text-white font-semibold px-4 py-2.5 rounded-xl text-xs hover:bg-emerald-700 transition-colors mt-3 w-full shadow-sm"
                    >
                      Leave a Google Review <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                </div>
              ) : (
                <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm text-center">
                  <h4 className="text-sm font-bold text-stone-900 mb-3">How was your experience?</h4>
                  <div className="flex items-center justify-center gap-2.5 mb-2">
                    {Array.from({ length: 5 }).map((_, i) => {
                      const filled = i < (hover || stars);
                      return (
                        <button
                          key={i}
                          disabled={isDifferentUser}
                          onMouseEnter={() => !isDifferentUser && setHover(i + 1)}
                          onMouseLeave={() => !isDifferentUser && setHover(0)}
                          onClick={() => !isDifferentUser && setStars(i + 1)}
                          className="transition-transform hover:scale-110 focus:outline-none disabled:opacity-50"
                        >
                          <Star className={`w-8 h-8 ${filled ? 'text-amber-500 fill-amber-500' : 'text-stone-200'}`} />
                        </button>
                      );
                    })}
                  </div>

                  {stars > 0 && (
                    <div className="mt-4 space-y-3">
                      <textarea
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        disabled={isDifferentUser}
                        placeholder="Tell us more... (optional)"
                        rows={3}
                        className="w-full bg-stone-50 border border-stone-200 rounded-xl px-4 py-3 text-xs text-stone-900 focus:outline-none focus:ring-1 focus:ring-emerald-500 resize-none disabled:opacity-60"
                      />

                      {restaurant.rewards?.active && stars >= 4 && (
                        <div className="text-left">
                          <div className="flex items-center gap-1.5 mb-2">
                            <Gift className="w-4 h-4 text-emerald-600" />
                            <p className="text-stone-900 font-bold text-xs">Choose your reward!</p>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => setReward(reward === 'discount' ? null : 'discount')}
                              className={`border rounded-xl p-2.5 text-center transition-all ${
                                reward === 'discount' ? 'border-emerald-500 bg-emerald-50 shadow-sm' : 'border-stone-200 hover:border-emerald-200'
                              }`}
                            >
                              <p className="text-base mb-0.5">💰</p>
                              <p className="text-stone-900 font-bold text-[10px] truncate">{restaurant.rewards.discountLabel}</p>
                              <p className="text-stone-400 text-[9px]">Next order</p>
                            </button>
                            <button
                              type="button"
                              onClick={() => setReward(reward === 'dessert' ? null : 'dessert')}
                              className={`border rounded-xl p-2.5 text-center transition-all ${
                                reward === 'dessert' ? 'border-emerald-500 bg-emerald-50 shadow-sm' : 'border-stone-200 hover:border-emerald-200'
                              }`}
                            >
                              <p className="text-base mb-0.5">🍰</p>
                              <p className="text-stone-900 font-bold text-[10px] truncate">{restaurant.rewards.dessertLabel}</p>
                              <p className="text-stone-400 text-[9px] truncate">{restaurant.rewards.dessertDescription}</p>
                            </button>
                          </div>
                        </div>
                      )}

                      <button
                        onClick={handleRatingSubmit}
                        disabled={submittingRating || isDifferentUser}
                        className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-3 rounded-xl transition-all disabled:opacity-60 flex items-center justify-center gap-2 text-xs shadow-sm"
                      >
                        {submittingRating && (
                          <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        )}
                        Submit Rating
                      </button>
                    </div>
                  )}
                </div>
              )}

              <button
                onClick={() => navigate(getMenuUrl('menu'))}
                className="w-full py-3 rounded-xl border border-stone-200 text-stone-700 hover:bg-stone-50 font-bold text-xs transition"
              >
                Back to Menu
              </button>
            </div>
          ) : (
            <div className="space-y-5 text-center">
              {/* Amount Header */}
              <div className="space-y-1 pt-2">
                <p className="text-[11px] text-stone-500 uppercase font-bold tracking-widest">
                  {order.dailyOrderId ? `Order #${order.dailyOrderId} · ` : ''}
                  {order.orderType === 'delivery' ? 'Delivery' : `Table ${order.tableNumber}`} · Total Payable
                </p>
                <h1 className="font-black text-5xl tracking-tight text-stone-900">
                  {formatCurrency(totalAmount, currency)}
                </h1>
                {hasExtras && (
                  <p className="text-[11px] text-stone-500 font-medium pt-1">
                    Subtotal {formatCurrency(subtotal, currency)}
                    {taxes > 0 ? ` + Tax ${formatCurrency(taxes, currency)}` : ''}
                    {deliveryFee > 0 ? ` + Delivery ${formatCurrency(deliveryFee, currency)}` : ''}
                    {platformFee > 0 ? ` + Fee ${formatCurrency(platformFee, currency)}` : ''}
                  </p>
                )}
              </div>

              {paymentStatus === 'verifying' ? (
                <div className="py-8 space-y-4">
                  <div className="w-16 h-16 bg-amber-50 text-amber-500 rounded-full flex items-center justify-center mx-auto shadow-sm animate-pulse">
                    <Clock className="w-8 h-8" />
                  </div>
                  <div className="space-y-2">
                    <h3 className="font-bold text-xl text-stone-900">Payment Pending Confirmation</h3>
                    <p className="text-stone-500 text-sm max-w-xs mx-auto">
                      We&apos;ve notified {restaurant.name} that you completed the payment. This page updates automatically once staff confirms it.
                    </p>
                  </div>
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-left max-w-xs mx-auto flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <p className="text-xs text-amber-900 leading-relaxed">
                      <strong>Taking more than 2 minutes?</strong> Please show your payment screen at the <strong>billing desk</strong> or to your <strong>waiter</strong> for instant confirmation.
                    </p>
                  </div>
                </div>
              ) : !upiId ? (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 text-center space-y-2 max-w-xs mx-auto">
                  <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto" />
                  <h3 className="font-bold text-sm text-amber-900">Merchant UPI Not Set Up Yet</h3>
                  <p className="text-xs text-amber-800 leading-relaxed">
                    Please pay at the counter or ask your waiter. Restaurant owners can add their Merchant UPI ID in <strong>Admin → Settings → Tax, Pay &amp; Rewards</strong>.
                  </p>
                </div>
              ) : (
                <>
                  {/* QR Code Card */}
                  <div className="bg-stone-50 border border-stone-200 rounded-2xl p-5 max-w-xs mx-auto shadow-sm space-y-3">
                    {qrCodeUrl ? (
                      <img src={qrCodeUrl} alt="Merchant UPI QR Code" className="w-full h-auto mx-auto rounded-lg" />
                    ) : (
                      <div className="w-56 h-56 bg-stone-200 rounded-lg animate-pulse mx-auto" />
                    )}

                    <div className="flex items-center justify-center gap-2 bg-white border border-stone-200 rounded-lg px-3 py-1.5">
                      <code className="text-[11px] font-bold text-stone-800 truncate">{upiId}</code>
                      <button
                        type="button"
                        onClick={handleCopyUpi}
                        className="text-emerald-600 hover:text-emerald-700 shrink-0"
                        aria-label="Copy UPI ID"
                      >
                        {copiedUpi ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>

                    <p className="text-[10px] text-stone-600 leading-relaxed font-bold flex items-center justify-center gap-1 uppercase tracking-wider">
                      <QrCode className="w-3.5 h-3.5 text-emerald-600" /> Scan via GPay / PhonePe / Paytm
                    </p>
                    {upiType !== 'merchant' && (
                      <p className="text-[10px] text-amber-700 font-bold uppercase tracking-wide">
                        * Enter {formatCurrency(totalAmount, currency)} manually after scanning
                      </p>
                    )}
                  </div>

                  {/* Direct UPI App Button */}
                  <div className="space-y-3">
                    <a
                      href={upiLink}
                      className="w-full bg-stone-900 hover:bg-stone-800 text-white font-bold py-3.5 px-4 rounded-xl shadow-md flex items-center justify-center gap-2.5 text-sm transition-all active:scale-[0.98]"
                    >
                      <Smartphone className="w-4 h-4" /> Pay directly via UPI Apps
                    </a>

                    {upiType !== 'merchant' ? (
                      <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-left max-w-xs mx-auto">
                        <p className="text-[10px] font-bold text-amber-800 flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                          MANUAL ENTRY REQUIRED
                        </p>
                        <p className="text-[10px] text-amber-700 mt-1 leading-normal font-medium">
                          Please <strong>manually enter {formatCurrency(totalAmount, currency)}</strong> in your UPI app when it opens.
                        </p>
                      </div>
                    ) : (
                      <p className="text-[10px] text-stone-500 leading-normal max-w-xs mx-auto">
                        Opens GPay, PhonePe, Paytm, or BHIM directly with <strong>{merchantName}</strong> and amount <strong>{formatCurrency(totalAmount, currency)}</strong> pre-filled.
                      </p>
                    )}
                  </div>

                  <div className="h-[1px] bg-stone-200" />

                  <div className="text-left space-y-2.5 px-1">
                    <h4 className="text-[11px] font-bold text-stone-500 uppercase tracking-widest">Payment Steps</h4>
                    <ol className="text-xs text-stone-700 space-y-1.5 list-decimal list-inside font-medium leading-relaxed">
                      <li>Scan the QR code or tap <strong>Pay directly via UPI Apps</strong>.</li>
                      <li>Verify <strong>{merchantName}</strong> and complete the payment with your UPI PIN.</li>
                      <li>Tap the green <strong>I have paid</strong> button below.</li>
                    </ol>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        {paymentStatus !== 'paid' && upiId && (
          <div className="space-y-3 pt-6 border-t border-stone-200 mt-6">
            {paymentStatus === 'verifying' ? (
              <div className="w-full bg-amber-50 border border-amber-200 text-amber-800 font-semibold py-3.5 px-4 rounded-xl flex items-center justify-center gap-2 text-sm text-center">
                <span className="w-4 h-4 border-2 border-amber-600 border-t-transparent rounded-full animate-spin shrink-0" />
                <span>Awaiting confirmation from restaurant...</span>
              </div>
            ) : (
              <button
                onClick={handleConfirmPayment}
                disabled={confirmingPayment || isDifferentUser}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3.5 px-4 rounded-xl shadow-md flex items-center justify-center gap-2 text-sm transition-all active:scale-[0.98] disabled:opacity-60 uppercase tracking-wider"
              >
                {confirmingPayment ? (
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-100" />
                )}
                I have paid
              </button>
            )}

            <div className="flex items-center justify-center gap-1.5 text-stone-500">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span className="text-[10px] font-bold uppercase tracking-wider">
                Direct Merchant UPI Transfer
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

