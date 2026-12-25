import { db } from '../config/firebase.js';
import { MAX_LIST_ROWS } from '../utils/constants.js';

/** Fetch all active categories for a restaurant, sorted by order. */
export async function getCategories(restaurantId) {
  const snap = await db
    .collection('restaurants').doc(restaurantId)
    .collection('categories')
    .where('isActive', '==', true)
    .get();

  return snap.docs
    .map(d => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

/** Fetch all available items for a category, sorted by order. */
export async function getItemsByCategory(restaurantId, categoryId) {
  const snap = await db
    .collection('restaurants').doc(restaurantId)
    .collection('items')
    .where('categoryId', '==', categoryId)
    .where('isAvailable', '==', true)
    .get();

  return snap.docs
    .map(d => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

/** Fetch a single item by its ID. */
export async function getItemById(restaurantId, itemId) {
  const snap = await db
    .collection('restaurants').doc(restaurantId)
    .collection('items').doc(itemId)
    .get();
  if (!snap.exists) return null;
  return { id: snap.id, ...snap.data() };
}

/**
 * Fetch multiple items by their IDs (for cart resolution).
 * Returns a Map<itemId, itemData>.
 */
export async function getItemsByIds(restaurantId, itemIds) {
  const unique = [...new Set(itemIds)];
  const refs   = unique.map(id =>
    db.collection('restaurants').doc(restaurantId).collection('items').doc(id)
  );
  const snaps = await Promise.all(refs.map(r => r.get()));
  const map   = new Map();
  snaps.forEach(snap => {
    if (snap.exists) map.set(snap.id, { id: snap.id, ...snap.data() });
  });
  return map;
}

/**
 * Search items by name (client-side filter — works for menus up to ~500 items).
 * Returns up to MAX_LIST_ROWS results.
 */
export async function searchItems(restaurantId, term) {
  const snap = await db
    .collection('restaurants').doc(restaurantId)
    .collection('items')
    .where('isAvailable', '==', true)
    .get();

  const lower = term.toLowerCase().trim();
  return snap.docs
    .map(d => ({ id: d.id, ...d.data() }))
    .filter(item => item.name?.toLowerCase().includes(lower))
    .slice(0, MAX_LIST_ROWS);
}
