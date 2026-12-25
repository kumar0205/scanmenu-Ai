import { db, Timestamp, FieldValue } from '../config/firebase.js';

const MAX_RECENT_ORDERS = 5;

/**
 * Upsert a customer profile document.
 * Document ID = phone number (E.164).
 */
export async function upsert(phone, fields) {
  const ref = db.collection('customers').doc(phone);
  await ref.set(
    { phoneNumber: phone, ...fields, updatedAt: Timestamp.now() },
    { merge: true }
  );
}

/** Get customer profile. Returns null if not found. */
export async function get(phone) {
  const snap = await db.collection('customers').doc(phone).get();
  if (!snap.exists) return null;
  return snap.data();
}

/**
 * Add an order to the customer's recentOrders list (capped at MAX_RECENT_ORDERS).
 * Also increments totalOrders.
 */
export async function recordOrder(phone, orderEntry) {
  const ref      = db.collection('customers').doc(phone);
  const snap     = await ref.get();
  const existing = snap.exists ? (snap.data().recentOrders ?? []) : [];

  // Prepend new, keep only latest MAX_RECENT_ORDERS
  const recentOrders = [orderEntry, ...existing].slice(0, MAX_RECENT_ORDERS);

  await ref.set({
    phoneNumber:      phone,
    recentOrders,
    lastRestaurantId: orderEntry.restaurantId,
    lastOrderId:      orderEntry.orderId,
    totalOrders:      FieldValue.increment(1),
    updatedAt:        Timestamp.now(),
    createdAt:        snap.exists ? snap.data().createdAt : Timestamp.now(),
  }, { merge: true });
}
