/**
 * Vercel-safe Firebase Admin SDK singleton.
 * Uses environment variables set in Vercel project settings.
 * Does NOT import dotenv (Vercel injects env vars automatically).
 */
import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore, FieldValue, Timestamp } from 'firebase-admin/firestore';

let db;

function init() {
  if (db) return db;

  if (!getApps().length) {
    initializeApp({
      credential: cert({
        projectId:   process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        // Vercel stores newlines as literal \n in env vars
        privateKey:  process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
      }),
    });
  }

  db = getFirestore();
  return db;
}

export { FieldValue, Timestamp };
export function getDb() { return init(); }
