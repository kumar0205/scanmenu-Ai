import { db } from '../config/firebase.js';

/**
 * Resolve a Meta phoneNumberId to a restaurantId.
 * Collection: whatsappNumbers/{phoneNumberId}
 */
export async function getByPhoneNumberId(phoneNumberId) {
  const snap = await db.collection('whatsappNumbers').doc(String(phoneNumberId)).get();
  if (!snap.exists) return null;
  return snap.data(); // { restaurantId, businessName, active }
}

/**
 * Register a WhatsApp Business Number → Restaurant mapping.
 * Called once during setup.
 */
export async function register(phoneNumberId, restaurantId, businessName, phoneNumber) {
  await db.collection('whatsappNumbers').doc(String(phoneNumberId)).set({
    restaurantId,
    businessName,
    phoneNumber,
    active: true,
    createdAt: (await import('firebase-admin/firestore')).FieldValue.serverTimestamp(),
  });
}
