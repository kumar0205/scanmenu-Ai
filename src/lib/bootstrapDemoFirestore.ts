import { collection, doc, getDoc, getDocs, writeBatch } from 'firebase/firestore';
import { db } from '../firebase/config';
import {
  DEFAULT_PREVIEW_CATEGORIES,
  DEFAULT_PREVIEW_ITEMS,
  DEFAULT_PREVIEW_TABLES,
  DEFAULT_PREVIEW_RESTAURANT,
  PREVIEW_RESTAURANT_ID,
  isPreviewRestaurantId,
} from './previewData';

/**
 * Ensures the canonical demo categories and menu items exist in Firestore
 * before performing the first mutation so adding/editing/deleting a single item
 * never hides the existing default demo menu.
 *
 * Uses `restaurants/preview-spice-restaurant.demoSeeded.menu` so that
 * intentionally deleting items later will never re-seed them.
 */
export async function ensureDemoMenuSeeded(restaurantId: string | null): Promise<void> {
  if (!restaurantId || !isPreviewRestaurantId(restaurantId)) return;

  const restRef = doc(db, 'restaurants', PREVIEW_RESTAURANT_ID);
  const restSnap = await getDoc(restRef);
  const restData = restSnap.exists() ? restSnap.data() : null;
  if (restData?.demoSeeded?.menu === true) return;

  const [catsSnap, itemsSnap] = await Promise.all([
    getDocs(collection(db, 'restaurants', restaurantId, 'categories')),
    getDocs(collection(db, 'restaurants', restaurantId, 'items')),
  ]);

  const existingCatIds = new Set(catsSnap.docs.map((d) => d.id));
  const existingCatNames = new Set(catsSnap.docs.map((d) => String(d.data().name || '').trim().toLowerCase()));
  const existingItemIds = new Set(itemsSnap.docs.map((d) => d.id));
  const existingItemNames = new Set(itemsSnap.docs.map((d) => String(d.data().name || '').trim().toLowerCase()));

  const batch = writeBatch(db);
  if (!restSnap.exists()) {
    const { id: _id, ...restPayload } = DEFAULT_PREVIEW_RESTAURANT;
    batch.set(restRef, { ...restPayload, demoSeeded: { menu: true } }, { merge: true });
  } else {
    batch.set(restRef, { demoSeeded: { menu: true } }, { merge: true });
  }

  for (const cat of DEFAULT_PREVIEW_CATEGORIES) {
    const { id, ...data } = cat;
    if (!existingCatIds.has(id) && !existingCatNames.has(cat.name.trim().toLowerCase())) {
      batch.set(doc(db, 'restaurants', restaurantId, 'categories', id), data, { merge: true });
    }
  }

  for (const item of DEFAULT_PREVIEW_ITEMS) {
    const { id, ...data } = item;
    if (!existingItemIds.has(id) && !existingItemNames.has(item.name.trim().toLowerCase())) {
      batch.set(doc(db, 'restaurants', restaurantId, 'items', id), data, { merge: true });
    }
  }

  await batch.commit();
}

/**
 * Ensures the canonical demo tables exist in Firestore before performing the
 * first mutation so adding/editing/deleting a single table never hides the
 * existing default demo tables.
 *
 * Uses `restaurants/preview-spice-restaurant.demoSeeded.tables` so that
 * intentionally deleting tables later will never re-seed them.
 */
export async function ensureDemoTablesSeeded(restaurantId: string | null): Promise<void> {
  if (!restaurantId || !isPreviewRestaurantId(restaurantId)) return;

  const restRef = doc(db, 'restaurants', PREVIEW_RESTAURANT_ID);
  const restSnap = await getDoc(restRef);
  const restData = restSnap.exists() ? restSnap.data() : null;
  if (restData?.demoSeeded?.tables === true) return;

  const tablesSnap = await getDocs(collection(db, 'restaurants', restaurantId, 'tables'));
  const existingTableIds = new Set(tablesSnap.docs.map((d) => d.id));
  const existingTableNumbers = new Set(
    tablesSnap.docs.map((d) => String(d.data().number || '').trim().toLowerCase())
  );

  const batch = writeBatch(db);
  if (!restSnap.exists()) {
    const { id: _id, ...restPayload } = DEFAULT_PREVIEW_RESTAURANT;
    batch.set(restRef, { ...restPayload, demoSeeded: { tables: true } }, { merge: true });
  } else {
    batch.set(restRef, { demoSeeded: { tables: true } }, { merge: true });
  }

  for (const table of DEFAULT_PREVIEW_TABLES) {
    const { id, ...data } = table;
    if (!existingTableIds.has(id) && !existingTableNumbers.has(table.number.trim().toLowerCase())) {
      batch.set(doc(db, 'restaurants', restaurantId, 'tables', id), data, { merge: true });
    }
  }

  await batch.commit();
}
