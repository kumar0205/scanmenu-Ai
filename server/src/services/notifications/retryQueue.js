import { db, Timestamp } from '../../config/firebase.js';
import { metaPost, PHONE_NUMBER_ID } from '../../config/meta.js';
import { log, logError } from '../../utils/logger.js';

const RETRY_INTERVAL_MS = 60_000; // check every 60s
const MAX_ATTEMPTS      = 3;

/**
 * Add a failed message to the retry queue in Firestore.
 */
export async function enqueue(phone, payload) {
  await db.collection('whatsappNotificationQueue').add({
    phone,
    payload,
    attempts:    0,
    maxAttempts: MAX_ATTEMPTS,
    status:      'pending',
    nextRetryAt: Timestamp.now(),
    createdAt:   Timestamp.now(),
  });
  log('retry', { context: 'retryQueue.enqueue', phone });
}

/**
 * Start the retry worker — polls Firestore every RETRY_INTERVAL_MS.
 */
export function startRetryWorker() {
  log('info', { context: 'retryQueue', message: 'Retry worker started' });
  setInterval(processQueue, RETRY_INTERVAL_MS);
}

async function processQueue() {
  try {
    const now  = Timestamp.now();
    const snap = await db.collection('whatsappNotificationQueue')
      .where('status',     '==', 'pending')
      .where('nextRetryAt', '<=', now)
      .limit(20)
      .get();

    if (snap.empty) return;
    log('info', { context: 'retryQueue', message: `Processing ${snap.size} queued messages` });

    const jobs = snap.docs.map(doc => ({ ref: doc.ref, data: doc.data() }));

    await Promise.allSettled(jobs.map(async ({ ref, data }) => {
      try {
        await metaPost(`/${PHONE_NUMBER_ID}/messages`, data.payload);
        await ref.update({ status: 'sent' });
        log('outgoing', { context: 'retryQueue.sent', phone: data.phone });
      } catch (err) {
        const attempts = (data.attempts ?? 0) + 1;
        if (attempts >= MAX_ATTEMPTS) {
          await ref.update({ status: 'failed', attempts });
          log('error', { context: 'retryQueue.failed', phone: data.phone, attempts });
        } else {
          const backoffMs = attempts * 60_000;
          await ref.update({
            attempts,
            nextRetryAt: Timestamp.fromMillis(Date.now() + backoffMs),
          });
        }
      }
    }));
  } catch (err) {
    logError('retryQueue.processQueue', err);
  }
}
