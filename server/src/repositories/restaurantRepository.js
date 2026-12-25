import { db } from '../config/firebase.js';

/** @returns {Promise<object|null>} */
export async function get(restaurantId) {
  const snap = await db.collection('restaurants').doc(restaurantId).get();
  if (!snap.exists) return null;
  return { id: snap.id, ...snap.data() };
}
