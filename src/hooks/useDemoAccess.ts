import { useState, useEffect } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase/config';

export const DEMO_LOCKED_MESSAGE =
  'Demo restaurant modify access is locked by Super Admin.';

/**
 * Live listener for Super Admin's global demo restaurant modify access flag.
 * Stored at Firestore `platform/settings.demoModifyAccess`.
 * Defaults to `false` (locked) when missing or unreachable.
 */
export function useDemoAccess() {
  const [demoModifyAccess, setDemoModifyAccess] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'platform', 'settings'),
      (snap) => {
        if (snap.exists()) {
          setDemoModifyAccess(snap.data().demoModifyAccess === true);
        } else {
          setDemoModifyAccess(false);
        }
        setLoading(false);
      },
      (err) => {
        console.warn('useDemoAccess listener error:', err);
        setDemoModifyAccess(false);
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  return { demoModifyAccess, loading };
}

