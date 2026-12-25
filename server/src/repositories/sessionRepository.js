import { db, Timestamp } from '../config/firebase.js';
import { ConversationStep } from '../utils/enums.js';

function sessionRef(restaurantId, phone) {
  return db
    .collection('restaurants').doc(restaurantId)
    .collection('whatsapp')
    .doc('sessions')
    .collection('customers')
    .doc(phone);
}

/** Load a session document. Returns null if not found. */
export async function get(phone, restaurantId) {
  const snap = await sessionRef(restaurantId, phone).get();
  if (!snap.exists) return null;
  return snap.data();
}

/** Create a brand-new session. */
export async function create(phone, restaurantId) {
  const now = Timestamp.now();
  const data = {
    phoneNumber:       phone,
    restaurantId,
    currentStep:       ConversationStep.WELCOME,
    cart:              [],
    selectedCategoryId: null,
    selectedPlace:     null,
    deliveryFee:       0,
    deliveryAddress:   null,
    paymentMethod:     null,
    customerName:      null,
    activeOrderId:     null,
    language:          'en',
    lastInteraction:   now,
    createdAt:         now,
  };
  await sessionRef(restaurantId, phone).set(data);
  return data;
}

/** Partially update a session. Always bumps lastInteraction. */
export async function update(phone, restaurantId, fields) {
  await sessionRef(restaurantId, phone).set(
    { ...fields, lastInteraction: Timestamp.now() },
    { merge: true }
  );
}

/** Reset session back to WELCOME state, preserving phone/restaurantId/name/language. */
export async function reset(phone, restaurantId) {
  const existing = await get(phone, restaurantId);
  const now = Timestamp.now();
  const data = {
    phoneNumber:       phone,
    restaurantId,
    currentStep:       ConversationStep.WELCOME,
    cart:              [],
    selectedCategoryId: null,
    selectedPlace:     null,
    deliveryFee:       0,
    deliveryAddress:   null,
    paymentMethod:     null,
    customerName:      existing?.customerName ?? null,
    activeOrderId:     null,
    language:          existing?.language ?? 'en',
    lastInteraction:   now,
    createdAt:         existing?.createdAt ?? now,
  };
  await sessionRef(restaurantId, phone).set(data);
  return data;
}
