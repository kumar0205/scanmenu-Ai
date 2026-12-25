/**
 * Firestore operations for session management.
 * Vercel-safe: uses getDb() lazy init, no file I/O.
 */
import { getDb, Timestamp } from './firebase.js';
import { ConversationStep, SESSION_TTL_MS } from './enums.js';

function sessionRef(restaurantId, phone) {
  return getDb()
    .collection('restaurants').doc(restaurantId)
    .collection('whatsapp')
    .doc('sessions')
    .collection('customers')
    .doc(phone);
}

export async function getSession(phone, restaurantId) {
  const snap = await sessionRef(restaurantId, phone).get();
  if (!snap.exists) return null;
  return snap.data();
}

export async function createSession(phone, restaurantId) {
  const now  = Timestamp.now();
  const data = {
    phoneNumber:        phone,
    restaurantId,
    currentStep:        ConversationStep.WELCOME,
    cart:               [],
    selectedCategoryId: null,
    selectedItemId:     null,
    selectedPlace:      null,
    deliveryFee:        0,
    deliveryAddress:    null,
    paymentMethod:      null,
    customerName:       null,
    activeOrderId:      null,
    language:           'en',
    lastInteraction:    now,
    createdAt:          now,
  };
  await sessionRef(restaurantId, phone).set(data);
  return data;
}

export async function updateSession(phone, restaurantId, fields) {
  await sessionRef(restaurantId, phone).set(
    { ...fields, lastInteraction: Timestamp.now() },
    { merge: true }
  );
}

export async function resetSession(phone, restaurantId) {
  const existing = await getSession(phone, restaurantId);
  const now      = Timestamp.now();
  const data     = {
    phoneNumber:        phone,
    restaurantId,
    currentStep:        ConversationStep.WELCOME,
    cart:               [],
    selectedCategoryId: null,
    selectedItemId:     null,
    selectedPlace:      null,
    deliveryFee:        0,
    deliveryAddress:    null,
    paymentMethod:      null,
    customerName:       existing?.customerName ?? null,
    activeOrderId:      null,
    language:           existing?.language ?? 'en',
    lastInteraction:    now,
    createdAt:          existing?.createdAt ?? now,
  };
  await sessionRef(restaurantId, phone).set(data);
  return data;
}

/**
 * Load session with expiry check.
 * Returns { session, wasExpired }.
 */
export async function loadSession(phone, restaurantId) {
  let session = await getSession(phone, restaurantId);

  if (!session) {
    session = await createSession(phone, restaurantId);
    return { session, wasExpired: false };
  }

  const lastMs  = session.lastInteraction?.toMillis?.() ?? 0;
  const ageMs   = Date.now() - lastMs;
  if (ageMs > SESSION_TTL_MS) {
    const hadCart = Array.isArray(session.cart) && session.cart.length > 0;
    const cart    = session.cart;
    session       = await resetSession(phone, restaurantId);
    if (hadCart) {
      await updateSession(phone, restaurantId, { currentStep: ConversationStep.RESUME, cart });
      session.currentStep = ConversationStep.RESUME;
      session.cart        = cart;
    }
    return { session, wasExpired: true };
  }

  return { session, wasExpired: false };
}
