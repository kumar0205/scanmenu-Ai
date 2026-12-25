import type { Firestore, FieldValue as FirestoreFieldValue, Timestamp as FirestoreTimestamp } from 'firebase-admin/firestore';
export function getDb(): Firestore;
export const FieldValue: typeof FirestoreFieldValue;
export const Timestamp: typeof FirestoreTimestamp;

