/**
 * Firestore data access for restaurant, menu, orders, and customers.
 * Vercel-safe: no file I/O, no dotenv.
 */
import { getDb, FieldValue, Timestamp } from './firebase.js';

// ── Restaurant ──────────────────────────────────────────────────────────────

export async function getRestaurant(restaurantId) {
  const snap = await getDb().collection('restaurants').doc(restaurantId).get();
  if (!snap.exists) return null;
  return { id: snap.id, ...snap.data() };
}

// ── Routing: Twilio number → restaurantId ───────────────────────────────────

/**
 * Look up restaurantId by the Twilio receiving number.
 * Document key: normalized E.164 number, e.g. "+14155238886"
 * Collection: whatsappNumbers
 * (Same collection used by Meta routing — we just use the Twilio number as the key.)
 */
export async function getRoutingByNumber(normalizedNumber) {
  const snap = await getDb().collection('whatsappNumbers').doc(normalizedNumber).get();
  if (!snap.exists) return null;
  return snap.data(); // { restaurantId, businessName, active }
}

// ── Menu ─────────────────────────────────────────────────────────────────────

export async function getCategories(restaurantId) {
  const snap = await getDb()
    .collection('restaurants').doc(restaurantId)
    .collection('categories')
    .where('isActive', '==', true)
    .get();
  return snap.docs
    .map(d => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

export async function getItemsByCategory(restaurantId, categoryId) {
  const snap = await getDb()
    .collection('restaurants').doc(restaurantId)
    .collection('items')
    .where('categoryId', '==', categoryId)
    .where('isAvailable', '==', true)
    .get();
  return snap.docs
    .map(d => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

export async function getItemById(restaurantId, itemId) {
  const snap = await getDb()
    .collection('restaurants').doc(restaurantId)
    .collection('items').doc(itemId)
    .get();
  if (!snap.exists) return null;
  return { id: snap.id, ...snap.data() };
}

export async function getItemsByIds(restaurantId, itemIds) {
  const unique = [...new Set(itemIds)];
  const refs   = unique.map(id =>
    getDb().collection('restaurants').doc(restaurantId).collection('items').doc(id)
  );
  const snaps = await Promise.all(refs.map(r => r.get()));
  const map   = new Map();
  snaps.forEach(snap => {
    if (snap.exists) map.set(snap.id, { id: snap.id, ...snap.data() });
  });
  return map;
}

export async function searchItems(restaurantId, term) {
  const snap = await getDb()
    .collection('restaurants').doc(restaurantId)
    .collection('items')
    .where('isAvailable', '==', true)
    .get();
  const lower = term.toLowerCase().trim();
  return snap.docs
    .map(d => ({ id: d.id, ...d.data() }))
    .filter(item => item.name?.toLowerCase().includes(lower))
    .slice(0, 10);
}

// ── Orders ────────────────────────────────────────────────────────────────────

function toISTDateString(d) {
  const ist = new Date(d.getTime() + 330 * 60000);
  return ist.toISOString().split('T')[0];
}

export async function createOrder({ session, restaurant, resolvedItems, subtotal, total }) {
  const restaurantId = session.restaurantId;
  const orderRef     = getDb().collection('restaurants').doc(restaurantId).collection('orders').doc();
  const dateStr      = toISTDateString(new Date());

  // Atomic daily counter
  const counterRef = getDb()
    .collection('restaurants').doc(restaurantId)
    .collection('dailyCounters').doc(dateStr);

  const dailyOrderId = await getDb().runTransaction(async t => {
    const snap = await t.get(counterRef);
    const next = (snap.exists ? (snap.data().count ?? 0) : 0) + 1;
    t.set(counterRef, { count: next }, { merge: true });
    return next;
  });

  const deliveryFee = session.deliveryFee ?? restaurant.settings?.fees?.deliveryFee ?? 0;
  const platformFee = restaurant.settings?.fees?.platformFee ?? 0;

  await orderRef.set({
    customerId:        session.phoneNumber,
    customerName:      session.customerName || 'WhatsApp Customer',
    customerPhone:     session.phoneNumber,
    tableId:           'WhatsApp',
    tableNumber:       'WhatsApp',
    items:             resolvedItems.map(i => ({
      itemId:     i.id,
      name:       i.name,
      price:      i.price,
      qty:        i.qty,
      isVeg:      i.isVeg ?? false,
      categoryId: i.categoryId ?? '',
    })),
    totalAmount:       total,
    subtotal,
    deliveryFee,
    platformFee,
    taxes:             0,
    status:            'pending',
    note:              '',
    ratingSubmitted:   false,
    paymentStatus:     'unpaid',
    paymentMethod:     session.paymentMethod ?? 'cash',
    orderType:         'delivery',
    orderSource:       'whatsapp',
    whatsappPhone:     session.phoneNumber,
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
    assignedRiderId:   null,
    assignedRiderName: null,
    dailyOrderId,
    orderDate:         dateStr,
    createdAt:         FieldValue.serverTimestamp(),
    updatedAt:         FieldValue.serverTimestamp(),
    timeline: { orderedAt: Timestamp.now() },
  });

  return { orderId: orderRef.id, dailyOrderId };
}

export async function getOrder(restaurantId, orderId) {
  const snap = await getDb()
    .collection('restaurants').doc(restaurantId)
    .collection('orders').doc(orderId)
    .get();
  if (!snap.exists) return null;
  return { id: snap.id, ...snap.data() };
}

// ── Customers ─────────────────────────────────────────────────────────────────

export async function upsertCustomer(phone, fields) {
  await getDb().collection('customers').doc(phone).set(
    { phoneNumber: phone, ...fields, updatedAt: Timestamp.now() },
    { merge: true }
  );
}

export async function getCustomer(phone) {
  const snap = await getDb().collection('customers').doc(phone).get();
  if (!snap.exists) return null;
  return snap.data();
}

export async function recordCustomerOrder(phone, orderEntry) {
  const ref      = getDb().collection('customers').doc(phone);
  const snap     = await ref.get();
  const existing = snap.exists ? (snap.data().recentOrders ?? []) : [];
  const recent   = [orderEntry, ...existing].slice(0, 5);
  await ref.set({
    phoneNumber:      phone,
    recentOrders:     recent,
    lastRestaurantId: orderEntry.restaurantId,
    lastOrderId:      orderEntry.orderId,
    totalOrders:      FieldValue.increment(1),
    updatedAt:        Timestamp.now(),
    createdAt:        snap.exists ? snap.data().createdAt : Timestamp.now(),
  }, { merge: true });
}
