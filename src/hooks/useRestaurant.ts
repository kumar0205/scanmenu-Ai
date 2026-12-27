import { useState, useEffect } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase/config';
import { subscribeToRestaurantBySlug, subscribeToRestaurantByCustomDomain } from '../firebase/db';
import { DEFAULT_PREVIEW_RESTAURANT, PREVIEW_RESTAURANT_ID, isPreviewSlug } from '../lib/previewData';
import type { Restaurant } from '../types';

export function useRestaurant(slug: string | undefined) {
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    setLoading(true);
    setNotFound(false);

    let unsubscribe: () => void = () => {};
    let fallbackUnsub: (() => void) | null = null;

    if (slug) {
      // Always check Firestore first so global slug updates reflect across all browsers/devices
      unsubscribe = subscribeToRestaurantBySlug(slug, (r) => {
        if (r) {
          if (fallbackUnsub) {
            fallbackUnsub();
            fallbackUnsub = null;
          }
          setNotFound(false);
          setRestaurant(r);
          setLoading(false);
          return;
        }

        // Fall back to canonical demo restaurant doc when visiting the default demo slug
        if (isPreviewSlug(slug)) {
          if (!fallbackUnsub) {
            fallbackUnsub = onSnapshot(
              doc(db, 'restaurants', PREVIEW_RESTAURANT_ID),
              (snap) => {
                setNotFound(false);
                if (snap.exists()) {
                  const raw = snap.data() as Partial<Restaurant>;
                  setRestaurant({
                    ...DEFAULT_PREVIEW_RESTAURANT,
                    ...raw,
                    id: snap.id,
                    rewards: { ...DEFAULT_PREVIEW_RESTAURANT.rewards, ...(raw.rewards ?? {}) },
                    tax: { ...DEFAULT_PREVIEW_RESTAURANT.tax!, ...(raw.tax ?? {}) },
                  });
                } else {
                  setRestaurant(DEFAULT_PREVIEW_RESTAURANT);
                }
                setLoading(false);
              },
              () => {
                setNotFound(false);
                setRestaurant(DEFAULT_PREVIEW_RESTAURANT);
                setLoading(false);
              }
            );
          }
          return;
        }

        setNotFound(true);
        setRestaurant(null);
        setLoading(false);
      });
    } else {
      const hostname = window.location.hostname;
      unsubscribe = subscribeToRestaurantByCustomDomain(hostname, (r) => {
        if (!r) {
          setNotFound(true);
          setRestaurant(null);
        } else {
          setNotFound(false);
          setRestaurant(r);
        }
        setLoading(false);
      });
    }

    return () => {
      unsubscribe();
      if (fallbackUnsub) fallbackUnsub();
    };
  }, [slug]);

  return { restaurant, loading, notFound };
}
