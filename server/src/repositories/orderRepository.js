import { db, FieldValue, Timestamp } from '../config/firebase.js';
import { toISTDateString } from '../utils/formatter.js';

/**
 * Create a WhatsApp order in Firestore using the exact same schema as
 * website/QR orders.
 *
 * @param {object} params
 * @param {object} params.session       - current WhatsApp session
 * @param {object} params.restaurant    - full restaurant document
 * @param {Array}  params.resolvedItems - [{itemId, name, price, qty, isVeg}]
 * @param {number} params.subtotal
 * @param {number} params.total
 * @returns {Promise<{orderId:string, dailyOrderId:number}>}
 */
export async function createOrder({ session, restaurant, resolvedItems, subtotal, total }) {
  const restaurantId = session.restaurantId;
  const orderRef     = db.collection('restaurants').doc(restaurantId).collection('orders').doc();
  const dateStr      = toISTDateString(new Date());

  // ── Atomic daily order counter ────────────────────────────────────────────
  const counterRef = db
    .collection('restaurants').doc(restaurantId)
    .collection('dailyCounters').doc(dateStr);

  const dailyOrderId = await db.runTransaction(async t => {
    const snap = await t.get(counterRef);
    const next = (snap.exists ? (snap.data().count ?? 0) : 0) + 1;
    t.set(counterRef, { count: next }, { merge: true });
    return next;
  });

  // ── Build order payload (same schema as website) ──────────────────────────
  const deliveryFee  = session.deliveryFee ?? restaurant.settings?.fees?.deliveryFee ?? 0;
  const platformFee  = restaurant.settings?.fees?.platformFee ?? 0;
  const taxes        = 0; // WhatsApp orders use flat pricing

  const orderPayload = {
    customerId:          session.phoneNumber,
    customerName:        session.customerName || 'WhatsApp Customer',
    customerPhone:       session.phoneNumber,
    tableId:             'WhatsApp',
    tableNumber:         'WhatsApp',
    items:               resolvedItems.map(i => ({
      itemId:     i.id,
      name:       i.name,
      price:      i.price,
      qty:        i.qty,
      isVeg:      i.isVeg ?? false,
      categoryId: i.categoryId ?? '',
    })),
    totalAmount:         total,
    subtotal,
    deliveryFee,
    platformFee,
    taxes,
    status:              'pending',
    note:                '',
    ratingSubmitted:     false,
    paymentStatus:       'unpaid',
    paymentMethod:       session.paymentMethod ?? 'cash',
    orderType:           'delivery',
    orderSource:         'whatsapp',
    whatsappPhone:       session.phoneNumber,
    address: {
      id:       'wa-address',
      title:    'WhatsApp Delivery',
      name:     session.customerName || 'Customer',
      phone:    session.phoneNumber,
      address:  session.deliveryAddress ?? '',
      street:   '',
      landmark: '',
      town:     session.selectedPlace ?? '',
      pincode:  '',
    },
    assignedRiderId:     null,
    assignedRiderName:   null,
    dailyOrderId,
    orderDate:           dateStr,
    createdAt:           FieldValue.serverTimestamp(),
    updatedAt:           FieldValue.serverTimestamp(),
    timeline: {
      orderedAt: Timestamp.now(),
    },
  };

  await orderRef.set(orderPayload);
  return { orderId: orderRef.id, dailyOrderId };
}

/** Fetch a single order document. */
export async function getOrder(restaurantId, orderId) {
  const snap = await db
    .collection('restaurants').doc(restaurantId)
    .collection('orders').doc(orderId)
    .get();
  if (!snap.exists) return null;
  return { id: snap.id, ...snap.data() };
}

/** Fetch the most recent WhatsApp order for a phone number. */
export async function getLatestOrderByPhone(restaurantId, phone) {
  const snap = await db
    .collection('restaurants').doc(restaurantId)
    .collection('orders')
    .where('whatsappPhone', '==', phone)
    .where('orderSource', '==', 'whatsapp')
    .orderBy('createdAt', 'desc')
    .limit(1)
    .get();
  if (snap.empty) return null;
  const d = snap.docs[0];
  return { id: d.id, ...d.data() };
}
