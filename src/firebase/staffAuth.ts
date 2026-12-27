/**
 * staffAuth.ts — Spark-plan-compatible staff authentication
 *
 * Strategy:
 *   • Provisioning uses a secondary Firebase App instance so the owner's
 *     main auth session is never disrupted.
 *   • Login derives a deterministic 64-char password from the PIN so no
 *     server or Cloud Functions are required.
 *   • Firestore private/staffConfig stores chefUid + chefPinHash for the
 *     Settings "Active" indicator and for the users/{uid} role lookup.
 *
 * Security notes:
 *   • The derived password is SHA-256(pin + restaurantId + role + 'scanmenu'),
 *     which is 64 hex chars — strong enough that Firebase Auth brute-force
 *     protection kicks in long before a meaningful attack is possible.
 *   • Wrong PIN → wrong derived password → Firebase Auth rejects the sign-in.
 *   • Firebase Auth rate-limits failed sign-in attempts automatically.
 */

import {
  initializeApp,
  deleteApp,
  getApps,
  type FirebaseApp,
} from 'firebase/app';
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  deleteUser,
  signOut,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  query,
  where,
  limit,
  getDocs,
  serverTimestamp,
} from 'firebase/firestore';
import { auth, db } from './config';
import type { StaffConfig } from '../types';
import { PREVIEW_RESTAURANT_ID, isPreviewRestaurantId, isPreviewSlug } from '../lib/previewData';

const DEMO_WAITER_ACTIVE_KEY = 'scanmenu_preview_v1_waiter_active';
const DEMO_WAITER_PIN_HASH_KEY = 'scanmenu_preview_v1_waiter_pin_hash';
const DEMO_WAITER_SESSION_KEY = 'scanmenu_preview_v1_waiter_session';

export function hasDemoWaiterPin(): boolean {
  try {
    return (
      localStorage.getItem(DEMO_WAITER_ACTIVE_KEY) === 'true' &&
      Boolean(localStorage.getItem(DEMO_WAITER_PIN_HASH_KEY))
    );
  } catch {
    return false;
  }
}

export async function saveDemoWaiterPin(pin: string): Promise<string> {
  if (!/^\d{4,8}$/.test(pin)) {
    throw new Error('PIN must be 4 to 8 digits.');
  }
  const pinHash = await hashPin(pin);
  localStorage.setItem(DEMO_WAITER_ACTIVE_KEY, 'true');
  localStorage.setItem(DEMO_WAITER_PIN_HASH_KEY, pinHash);
  return pinHash;
}

export function setDemoWaiterSessionActive(): void {
  try {
    localStorage.setItem(DEMO_WAITER_SESSION_KEY, 'true');
  } catch {
    // Ignore storage errors
  }
}

export function isDemoWaiterSession(): boolean {
  try {
    return localStorage.getItem(DEMO_WAITER_SESSION_KEY) === 'true';
  } catch {
    return false;
  }
}

export function clearDemoWaiterSession(): void {
  try {
    localStorage.removeItem(DEMO_WAITER_SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
}

export async function verifyDemoWaiterPin(pin: string): Promise<boolean> {
  try {
    const storedHash = localStorage.getItem(DEMO_WAITER_PIN_HASH_KEY);
    if (!storedHash) return false;
    const pinHash = await hashPin(pin);
    if (pinHash === storedHash) {
      localStorage.setItem(DEMO_WAITER_SESSION_KEY, 'true');
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Pure-JS SHA-256 fallback for insecure HTTP origins (e.g. mobile LAN testing). */
function sha256FallbackHex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const rotr = (n: number, b: number) => (n >>> b) | (n << (32 - b));
  const len = bytes.length;
  const bitLen = len * 8;
  const padLen = ((len + 9 + 63) & ~63);
  const padded = new Uint8Array(padLen);
  padded.set(bytes);
  padded[len] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(padLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
  let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
  const w = new Uint32Array(64);

  for (let i = 0; i < padLen; i += 64) {
    for (let j = 0; j < 16; j++) w[j] = view.getUint32(i + j * 4, false);
    for (let j = 16; j < 64; j++) {
      const s0 = rotr(w[j - 15], 7) ^ rotr(w[j - 15], 18) ^ (w[j - 15] >>> 3);
      const s1 = rotr(w[j - 2], 17) ^ rotr(w[j - 2], 19) ^ (w[j - 2] >>> 10);
      w[j] = (w[j - 16] + s0 + w[j - 7] + s1) >>> 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let j = 0; j < 64; j++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K[j] + w[j]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0;
      d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
  }
  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map(v => v.toString(16).padStart(8, '0'))
    .join('');
}

async function sha256Hex(input: string): Promise<string> {
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.subtle) {
    const data = new TextEncoder().encode(input);
    const hashBuffer = await globalThis.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return sha256FallbackHex(input);
}

/** Derives a strong, deterministic password from PIN + restaurantId + role. */
async function derivePassword(pin: string, restaurantId: string, role: 'waiter'): Promise<string> {
  return sha256Hex(`${pin}:${restaurantId}:${role}:scanmenu`);
}

/** SHA-256 hex of the PIN alone — stored in private/staffConfig for Settings UI. */
async function hashPin(pin: string): Promise<string> {
  return sha256Hex(pin);
}

/** Gets the Firebase config from the active (default) app so we can pass it to secondary. */
function getFirebaseConfig() {
  const app = getApps().find(a => a.name === '[DEFAULT]');
  if (!app) throw new Error('Firebase not initialised');
  const opts = app.options;
  return {
    apiKey: opts.apiKey,
    authDomain: opts.authDomain,
    projectId: opts.projectId,
    storageBucket: opts.storageBucket,
    messagingSenderId: opts.messagingSenderId,
    appId: opts.appId,
  };
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Provisions a Waiter Firebase Auth account.
 * Uses a secondary app instance so the owner's main session is never disrupted.
 * Each call generates a new unique email suffix, creating a fresh Firebase user.
 * This completely avoids the need for the old PIN when changing the PIN.
 */
export async function provisionStaffAccount(
  restaurantId: string,
  role: 'waiter',
  pin: string
): Promise<void> {
  const cleanRestaurantId = restaurantId.trim();
  if (!cleanRestaurantId) {
    throw new Error('Restaurant ID is missing. Please sign in again.');
  }
  if (!/^\d{4,8}$/.test(pin)) {
    throw new Error('PIN must be 4 to 8 digits.');
  }
  if (!auth.currentUser || auth.currentUser.isAnonymous) {
    throw new Error('Please sign in as the restaurant owner to create a waiter account.');
  }

  const safeIdForEmail = cleanRestaurantId.toLowerCase().replace(/[^a-z0-9-]/g, '') || 'rest';
  const randomSuffix = Math.random().toString(36).substring(2, 10);
  const email = `${role}-${safeIdForEmail}-${randomSuffix}@scanmenu.staff`;
  const password = await derivePassword(pin, cleanRestaurantId, role);
  const pinHash = await hashPin(pin);

  let secondaryApp: FirebaseApp | undefined;
  let createdUser: import('firebase/auth').User | null = null;
  let step = 'creating staff auth account';
  try {
    // Unique name avoids conflicts on repeated calls
    const appName = `staff-provision-${Date.now()}`;
    secondaryApp = initializeApp(getFirebaseConfig(), appName);
    const secondaryAuth = getAuth(secondaryApp);

    // Create the new Firebase Auth user (will never collide because of random suffix)
    const cred = await createUserWithEmailAndPassword(secondaryAuth, email, password);
    createdUser = cred.user;
    const uid = cred.user.uid;

    // Write Firestore docs while authenticated as the owner on the primary app
    step = 'saving staff role profile';
    await setDoc(
      doc(db, 'users', uid),
      {
        role,
        restaurantId: cleanRestaurantId,
        email,
        createdAt: serverTimestamp(),
      },
      { merge: true }
    );

    step = 'saving private staff config';
    const privateField = { waiterUid: uid, waiterPinHash: pinHash };
    await setDoc(
      doc(db, 'restaurants', cleanRestaurantId, 'private', 'staffConfig'),
      { ...privateField, updatedAt: serverTimestamp() },
      { merge: true }
    );

    step = 'updating restaurant staff reference';
    const publicField = { waiterEmail: email, waiterUid: uid };
    await updateDoc(
      doc(db, 'restaurants', cleanRestaurantId),
      publicField
    );

    await signOut(secondaryAuth).catch(() => {});
  } catch (err: unknown) {
    // Clean up orphaned Auth account if a later Firestore write failed
    if (createdUser) {
      await deleteUser(createdUser).catch(() => {});
    }
    const code = (err as { code?: string })?.code;
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[provisionStaffAccount] Failed while ${step}:`, err);
    if (code === 'auth/operation-not-allowed') {
      throw new Error('Email/Password sign-in is disabled in Firebase Console.');
    }
    if (code === 'permission-denied') {
      throw new Error(`Permission denied while ${step}. Check that you are signed in as the restaurant owner and Firestore rules are deployed.`);
    }
    throw new Error(code ? `Failed while ${step} (${code}): ${message}` : `Failed while ${step}: ${message}`);
  } finally {
    if (secondaryApp) {
      await deleteApp(secondaryApp).catch(() => {});
    }
  }
}

/**
 * Validates Restaurant Code (slug) + role + PIN, then signs into Firebase Auth.
 * Supports global Firestore demoWaiterPinHash AND local fallback for the demo restaurant.
 */
export async function validateAndSignInStaff(
  slug: string,
  role: 'waiter',
  pin: string
): Promise<{ isDemoWaiter: boolean }> {
  const cleanSlug = slug.trim().toLowerCase();

  // 1. Resolve slug → restaurantId from Firestore first (works globally even if demo slug was changed!)
  let snap;
  try {
    const q = query(
      collection(db, 'restaurants'),
      where('slug', '==', cleanSlug),
      limit(1)
    );
    snap = await getDocs(q);
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    // Fallback to local demo PIN only if slug query fails on the default preview slug
    if (isPreviewSlug(cleanSlug) && hasDemoWaiterPin()) {
      const ok = await verifyDemoWaiterPin(pin);
      if (!ok) throw new Error('Invalid PIN or Restaurant Code.');
      return { isDemoWaiter: true };
    }
    if (code === 'permission-denied' && isPreviewSlug(cleanSlug)) {
      throw new Error(
        'Waiter access is not set up for the demo restaurant yet. Set a Waiter PIN in Admin → Settings → Staff Access first.'
      );
    }
    if (code === 'permission-denied') {
      throw new Error(
        'Missing or insufficient permissions to look up this restaurant. Please deploy the latest Firestore rules.'
      );
    }
    throw err;
  }

  let restaurantDoc = snap.empty ? null : snap.docs[0];

  // Fallback to canonical demo restaurant doc when using the default demo slug
  if (!restaurantDoc && isPreviewSlug(cleanSlug)) {
    const demoSnap = await getDoc(doc(db, 'restaurants', PREVIEW_RESTAURANT_ID)).catch(() => null);
    if (demoSnap && demoSnap.exists()) {
      restaurantDoc = demoSnap as typeof snap.docs[0];
    } else if (hasDemoWaiterPin()) {
      const ok = await verifyDemoWaiterPin(pin);
      if (!ok) throw new Error('Invalid PIN or Restaurant Code.');
      return { isDemoWaiter: true };
    } else {
      throw new Error(
        'Waiter access is not set up for the demo restaurant yet. Set a Waiter PIN in Admin → Settings → Staff Access first.'
      );
    }
  }

  if (!restaurantDoc) {
    throw new Error('Restaurant not found. Check the Restaurant Code.');
  }

  const restaurantId = restaurantDoc.id;
  const restaurantData = restaurantDoc.data();

  // Check demo waiter PIN (Firestore global hash first, then local fallback)
  if (isPreviewRestaurantId(restaurantId)) {
    const remoteHash = typeof restaurantData.demoWaiterPinHash === 'string'
      ? restaurantData.demoWaiterPinHash
      : '';
    if (remoteHash) {
      const inputHash = await hashPin(pin);
      if (inputHash !== remoteHash) {
        throw new Error('Invalid PIN or Restaurant Code.');
      }
      setDemoWaiterSessionActive();
      return { isDemoWaiter: true };
    }
    if (hasDemoWaiterPin()) {
      const ok = await verifyDemoWaiterPin(pin);
      if (!ok) throw new Error('Invalid PIN or Restaurant Code.');
      return { isDemoWaiter: true };
    }
    if (!restaurantData.waiterEmail) {
      throw new Error(
        'Waiter access is not set up for the demo restaurant yet. Set a Waiter PIN in Admin → Settings → Staff Access first.'
      );
    }
  }

  // 2. Retrieve dynamic email from public restaurant document
  const email = restaurantData.waiterEmail as string | undefined;
  if (!email) {
    throw new Error('Waiter account is not set up yet.');
  }

  // 3. Derive deterministic credentials from PIN
  const password = await derivePassword(pin, restaurantId, role);

  // 4. Sign in — Firebase Auth rejects wrong PIN naturally (wrong password)
  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      throw new Error('Invalid PIN or Restaurant Code.');
    }
    throw err;
  }
  return { isDemoWaiter: false };
}

/**
 * Reads private/staffConfig to show whether the Waiter account
 * has been provisioned. Only works when the owner is signed in.
 */
export async function getStaffStatus(restaurantId: string): Promise<{
  waiterActive: boolean;
}> {
  try {
    const snap = await getDoc(
      doc(db, 'restaurants', restaurantId, 'private', 'staffConfig')
    );
    if (!snap.exists()) return { waiterActive: false };
    const data = snap.data() as StaffConfig;
    return {
      waiterActive: !!data.waiterUid && !!data.waiterPinHash,
    };
  } catch {
    return { waiterActive: false };
  }
}
