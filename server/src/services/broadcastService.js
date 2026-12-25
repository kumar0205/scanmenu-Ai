import { db } from '../config/firebase.js';
import { enqueue } from './notifications/retryQueue.js';
import { log, logError } from '../utils/logger.js';

/**
 * Broadcast a WhatsApp text message to all customers who have ordered
 * via WhatsApp from a given restaurant.
 *
 * NOTE: This is infrastructure-ready but NOT connected to any UI yet.
 * Rate-limits through the retry queue to avoid Meta API throttling.
 *
 * @param {string} restaurantId
 * @param {object} messagePayloadTemplate - Will have `to` field replaced per customer
 */
export async function broadcast(restaurantId, messagePayloadTemplate) {
  log('info', { context: 'broadcastService', restaurantId, action: 'broadcast_start' });

  // Collect unique WhatsApp phones from orders
  const snap = await db
    .collection('restaurants').doc(restaurantId)
    .collection('orders')
    .where('orderSource', '==', 'whatsapp')
    .select('whatsappPhone')
    .get();

  const phones = [...new Set(
    snap.docs.map(d => d.data().whatsappPhone).filter(Boolean)
  )];

  log('info', { context: 'broadcastService', restaurantId, recipientCount: phones.length });

  for (const phone of phones) {
    try {
      await enqueue(phone, { ...messagePayloadTemplate, to: phone });
    } catch (err) {
      logError('broadcastService.enqueue', err);
    }
  }

  log('info', { context: 'broadcastService', restaurantId, action: 'broadcast_queued', count: phones.length });
  return { queued: phones.length };
}
