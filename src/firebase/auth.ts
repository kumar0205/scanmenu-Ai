import { initializeApp, getApps, deleteApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  signInAnonymously as firebaseSignInAnonymously,
  sendPasswordResetEmail,
  type User,
} from 'firebase/auth';
import { doc, setDoc, Timestamp } from 'firebase/firestore';
import { auth, db } from './config';
import { getRestaurantBySlug, addTable } from './db';
import { generateSlug } from '../utils/formatters';

function getFirebaseConfig() {
  const defaultApp = getApps().find((a) => a.name === '[DEFAULT]');
  if (!defaultApp) throw new Error('Firebase is not initialized.');
  const opts = defaultApp.options;
  return {
    apiKey: opts.apiKey,
    authDomain: opts.authDomain,
    projectId: opts.projectId,
    storageBucket: opts.storageBucket,
    messagingSenderId: opts.messagingSenderId,
    appId: opts.appId,
  };
}

export async function signInAnonymouslyUser() {
  return firebaseSignInAnonymously(auth);
}

export async function signIn(email: string, password: string) {
  return signInWithEmailAndPassword(auth, email, password);
}

export async function signUp(email: string, password: string) {
  return createUserWithEmailAndPassword(auth, email, password);
}

export async function signOut() {
  return firebaseSignOut(auth);
}

export async function resetPassword(email: string) {
  return sendPasswordResetEmail(auth, email);
}

export function onAuthChange(callback: (user: User | null) => void) {
  return onAuthStateChanged(auth, callback);
}

/**
 * Super Admin only: creates a Firebase Auth owner account via a secondary app
 * instance (so the Super Admin stays signed in), then creates `users/{ownerUid}`
 * and `restaurants/{ownerUid}` plus starter tables.
 */
export async function createRestaurantWithOwner(data: {
  restaurantName: string;
  slug?: string;
  phone: string;
  address: string;
  ownerName: string;
  ownerEmail: string;
  ownerPhone?: string;
  ownerPassword: string;
  qrEnabled?: boolean;
  deliveryEnabled?: boolean;
}): Promise<{ uid: string; slug: string }> {
  const restaurantName = data.restaurantName.trim();
  const ownerName = data.ownerName.trim();
  const ownerEmail = data.ownerEmail.trim().toLowerCase();
  const ownerPhone = (data.ownerPhone || data.phone || '').trim();
  const phone = (data.phone || ownerPhone).trim();
  const address = data.address.trim();
  const password = data.ownerPassword;

  if (!restaurantName) throw new Error('Restaurant name is required.');
  if (!ownerName) throw new Error('Owner name is required.');
  if (!ownerEmail) throw new Error('Owner email is required.');
  if (!password || password.length < 6) {
    throw new Error('Owner password must be at least 6 characters.');
  }

  let slug = generateSlug(data.slug?.trim() || restaurantName);
  if (!slug) {
    throw new Error('A valid URL slug is required.');
  }
  const existing = await getRestaurantBySlug(slug);
  if (existing) {
    throw new Error(`Slug "${slug}" is already in use. Choose another slug.`);
  }

  let secondaryApp: FirebaseApp | undefined;
  let ownerUid = '';

  try {
    const appName = `superadmin-create-owner-${Date.now()}`;
    secondaryApp = initializeApp(getFirebaseConfig(), appName);
    const secondaryAuth = getAuth(secondaryApp);

    const cred = await createUserWithEmailAndPassword(secondaryAuth, ownerEmail, password);
    ownerUid = cred.user.uid;
    await firebaseSignOut(secondaryAuth);
  } finally {
    if (secondaryApp) {
      await deleteApp(secondaryApp).catch(() => {});
    }
  }

  const qrEnabled = data.qrEnabled ?? true;
  const deliveryEnabled = data.deliveryEnabled ?? true;

  await setDoc(doc(db, 'users', ownerUid), {
    restaurantId: ownerUid,
    email: ownerEmail,
    displayName: ownerName,
    phone: ownerPhone,
    role: 'owner',
    createdAt: Timestamp.now(),
  });

  await setDoc(doc(db, 'restaurants', ownerUid), {
    name: restaurantName,
    slug,
    logoUrl: '',
    phone,
    address,
    currency: '₹',
    googleReviewUrl: '',
    ownerId: ownerUid,
    ownerName,
    ownerEmail,
    ownerPhone,
    qrEnabled,
    deliveryEnabled,
    status: 'active',
    plan: 'free' as const,
    rewards: {
      active: false,
      discountPercent: 10,
      discountLabel: '10% Off',
      dessertLabel: 'Free Dessert',
      dessertDescription: 'On next order',
    },
    tax: {
      cgstEnabled: false,
      cgstPercent: 2.5,
      sgstEnabled: false,
      sgstPercent: 2.5,
    },
    settings: {
      ordering: {
        qr: qrEnabled,
        delivery: deliveryEnabled,
      },
      fees: {
        platformFee: 5,
        deliveryFee: 30,
      },
      delivery: {
        radius: 5,
        minimumOrder: 150,
        zones: [],
        estimatedDeliveryTime: '30-45 mins',
        places: [],
      },
    },
    createdAt: Timestamp.now(),
  });

  for (let i = 1; i <= 4; i++) {
    await addTable(ownerUid, { number: String(i), status: 'available', currentOrderId: null });
  }

  return { uid: ownerUid, slug };
}
