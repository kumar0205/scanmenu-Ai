import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import { type User } from 'firebase/auth';
import { onAuthChange } from '../firebase/auth';
import { getRestaurantByOwnerId } from '../firebase/db';
import type { Restaurant } from '../types';
import { doc, getDoc, collection, getDocs, query, limit, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase/config';
import { previewStore } from '../lib/previewStore';
import { isPreviewRestaurantId } from '../lib/previewData';
import { isDemoWaiterSession, clearDemoWaiterSession } from '../firebase/staffAuth';

interface AuthContextType {
  user: User | null;
  userRole: string | null;
  restaurant: Restaurant | null;
  restaurantId: string | null;
  loading: boolean;
  setRestaurant: (r: Restaurant | null) => void;
  setDemoRole: (role: 'owner' | 'waiter') => void;
  isDemo: boolean;
  globalStartDate: string;
  globalEndDate: string;
  setGlobalDateRange: (start: string, end: string) => void;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  userRole: null,
  restaurant: null,
  restaurantId: null,
  loading: true,
  setRestaurant: () => {},
  setDemoRole: () => {},
  isDemo: false,
  globalStartDate: '',
  globalEndDate: '',
  setGlobalDateRange: () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [globalStartDate, setGlobalStartDate] = useState(() => {
    const now = new Date();
    const istTime = new Date(now.getTime() + (330 * 60000));
    return istTime.toISOString().split('T')[0];
  });
  const [globalEndDate, setGlobalEndDate] = useState(() => {
    const now = new Date();
    const istTime = new Date(now.getTime() + (330 * 60000));
    return istTime.toISOString().split('T')[0];
  });

  const setGlobalDateRange = (start: string, end: string) => {
    setGlobalStartDate(start);
    setGlobalEndDate(end);
  };
  const [user, setUser] = useState<User | null>(null);
  const [userRole, setUserRole] = useState<string | null>(() => localStorage.getItem('scanmenu_user_role'));
  const [restaurant, setRestaurant] = useState<Restaurant | null>(() => {
    const saved = localStorage.getItem('scanmenu_user_restaurant');
    try {
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  // Keep loading state until auth has initialized
  const [loading, setLoading] = useState(true);
  const [isDemo, setIsDemo] = useState(false);

  const handleSetRestaurant = (r: Restaurant | null) => {
    setRestaurant(r);
    if (isDemo || isPreviewRestaurantId(r?.id)) {
      if (r) {
        previewStore.updateRestaurant(r);
      }
      return;
    }
    if (r) {
      localStorage.setItem('scanmenu_user_restaurant', JSON.stringify(r));
    } else {
      localStorage.removeItem('scanmenu_user_restaurant');
    }
    if (r && userRole === 'superAdmin') {
      localStorage.setItem('scanmenu_superadmin_active_restaurant', r.id);
    }
  };

  const setDemoRole = (role: 'owner' | 'waiter') => {
    if (role === 'owner') {
      clearDemoWaiterSession();
    }
    setUserRole(role);
  };

  useEffect(() => {
    let isMounted = true;
    const unsub = onAuthChange(async (u) => {
      if (!isMounted) return;

      setUser(u);
      if (u && !u.isAnonymous) {
        setIsDemo(false);
        // If we already have cached values, we can immediately let the user in (no spinner)
        const cachedRole = localStorage.getItem('scanmenu_user_role');
        const cachedRest = localStorage.getItem('scanmenu_user_restaurant');
        if (cachedRole && cachedRest) {
          setLoading(false);
        }

        try {
          const userDoc = await getDoc(doc(db, 'users', u.uid));
          let role = 'owner';
          if (userDoc.exists()) {
            role = userDoc.data().role || 'owner';
          } else if (u.email === 'cjvkumarraja@gmail.com') {
            role = 'superAdmin';
          }

          if (isMounted) {
            setUserRole(role);
            localStorage.setItem('scanmenu_user_role', role);
          }

          let r = null;
          if (role === 'superAdmin') {
            const savedId = localStorage.getItem('scanmenu_superadmin_active_restaurant');
            if (savedId) {
              const rDoc = await getDoc(doc(db, 'restaurants', savedId));
              if (rDoc.exists() && isMounted) {
                r = { id: rDoc.id, ...rDoc.data() } as Restaurant;
              }
            }
            if (!r) {
              const snap = await getDocs(query(collection(db, 'restaurants'), limit(1)));
              if (!snap.empty && isMounted) {
                const docSnap = snap.docs[0];
                r = { id: docSnap.id, ...docSnap.data() } as Restaurant;
                localStorage.setItem('scanmenu_superadmin_active_restaurant', r.id);
              }
            }
          } else if (role === 'waiter') {
            // Staff: restaurantId is stored in users/{uid}.restaurantId
            const staffRestaurantId = userDoc.exists() ? userDoc.data().restaurantId : null;
            if (staffRestaurantId) {
              const rDoc = await getDoc(doc(db, 'restaurants', staffRestaurantId));
              if (rDoc.exists() && isMounted) {
                r = { id: rDoc.id, ...rDoc.data() } as Restaurant;
              }
            }
          } else {
            r = await getRestaurantByOwnerId(u.uid);
          }

          if (isMounted) {
            setRestaurant(r);
            if (r) {
              localStorage.setItem('scanmenu_user_restaurant', JSON.stringify(r));
            } else {
              localStorage.removeItem('scanmenu_user_restaurant');
            }
          }
        } catch (err) {
          console.error("Error loading user context:", err);
        } finally {
          if (isMounted) {
            setLoading(false);
          }
        }
      } else {
        if (isMounted) {
          localStorage.removeItem('scanmenu_user_role');
          localStorage.removeItem('scanmenu_user_restaurant');
          setIsDemo(true);
          setUserRole(isDemoWaiterSession() ? 'waiter' : 'owner');
          setRestaurant(previewStore.getRestaurant());
          setLoading(false);
        }
      }
    });
    return () => {
      isMounted = false;
      unsub();
    };
  }, []);

  useEffect(() => {
    if (!restaurant?.id) return;
    let isMounted = true;
    if (isDemo || isPreviewRestaurantId(restaurant.id)) {
      const unsub = previewStore.subscribeRestaurant((updated) => {
        if (isMounted) {
          setRestaurant(updated);
        }
      });
      return () => {
        isMounted = false;
        unsub();
      };
    }

    const unsub = onSnapshot(doc(db, 'restaurants', restaurant.id), (docSnap) => {
      if (docSnap.exists() && isMounted) {
        const updated = { id: docSnap.id, ...docSnap.data() } as Restaurant;
        if (JSON.stringify(updated) !== localStorage.getItem('scanmenu_user_restaurant')) {
          setRestaurant(updated);
          localStorage.setItem('scanmenu_user_restaurant', JSON.stringify(updated));
        }
      }
    });
    return () => {
      isMounted = false;
      unsub();
    };
  }, [restaurant?.id, isDemo]);

  return (
    <AuthContext.Provider value={{ user, userRole, restaurant, restaurantId: restaurant?.id ?? null, loading, setRestaurant: handleSetRestaurant, setDemoRole, isDemo, globalStartDate, globalEndDate, setGlobalDateRange }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuthContext() {
  return useContext(AuthContext);
}
