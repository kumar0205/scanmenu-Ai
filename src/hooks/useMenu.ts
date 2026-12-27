import { useState, useEffect } from 'react';
import { subscribeToCategories, subscribeToItems } from '../firebase/db';
import { useAuthContext } from '../context/AuthContext';
import {
  DEFAULT_PREVIEW_CATEGORIES,
  DEFAULT_PREVIEW_ITEMS,
  isPreviewRestaurantId,
} from '../lib/previewData';
import type { Category, MenuItem } from '../types';

export function useMenu(restaurantId: string | null) {
  const { restaurant } = useAuthContext();
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);

  const menuAlreadySeeded = Boolean(
    restaurant?.id === restaurantId &&
    (restaurant as { demoSeeded?: { menu?: boolean } } | null)?.demoSeeded?.menu
  );

  useEffect(() => {
    if (!restaurantId) return;

    const isDemoRest = isPreviewRestaurantId(restaurantId);
    let catsLoaded = false;
    let itemsLoaded = false;
    const check = () => { if (catsLoaded && itemsLoaded) setLoading(false); };

    const u1 = subscribeToCategories(restaurantId, (cats) => {
      // Show default demo categories only before the demo menu has been seeded in Firestore
      setCategories(
        cats.length > 0 || !isDemoRest || menuAlreadySeeded ? cats : DEFAULT_PREVIEW_CATEGORIES
      );
      catsLoaded = true;
      check();
    });
    const u2 = subscribeToItems(restaurantId, (its) => {
      // Show default demo items only before the demo menu has been seeded in Firestore
      setItems(
        its.length > 0 || !isDemoRest || menuAlreadySeeded ? its : DEFAULT_PREVIEW_ITEMS
      );
      itemsLoaded = true;
      check();
    });
    return () => { u1(); u2(); };
  }, [restaurantId, menuAlreadySeeded]);

  return { categories, items, loading };
}
