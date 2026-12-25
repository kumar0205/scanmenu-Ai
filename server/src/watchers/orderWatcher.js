import { db } from '../config/firebase.js';
import { sendStatusNotification } from '../services/notifications/statusNotifier.js';
import { log, logError } from '../utils/logger.js';

// In-memory map: orderId → last known status
const statusMap = new Map();

/**
 * Start ONE global Firestore listener for all WhatsApp orders.
 * Uses collectionGroup so it covers all restaurants.
 */
export function startOrderWatcher() {
  log('info', { context: 'orderWatcher', message: 'Starting global WhatsApp order watcher' });

  const query = db.collectionGroup('orders')
    .where('orderSource', '==', 'whatsapp')
    .where('status', 'not-in', ['delivered', 'cancelled', 'completed', 'served']);

  query.onSnapshot(
    snapshot => {
      snapshot.docChanges().forEach(change => {
        const order = { id: change.doc.id, ...change.doc.data() };

        if (change.type === 'added') {
          // Seed the map — don't notify on first load
          statusMap.set(order.id, order.status);
          return;
        }

        if (change.type === 'modified') {
          const prevStatus = statusMap.get(order.id);
          const newStatus  = order.status;

          if (prevStatus && prevStatus !== newStatus) {
            log('info', {
              context: 'orderWatcher',
              orderId: order.id,
              from:    prevStatus,
              to:      newStatus,
              phone:   order.whatsappPhone,
            });
            sendStatusNotification(order).catch(err =>
              logError('orderWatcher.sendNotification', err)
            );
          }
          statusMap.set(order.id, newStatus);
        }

        if (change.type === 'removed') {
          statusMap.delete(order.id);
        }
      });
    },
    err => logError('orderWatcher.onSnapshot', err)
  );

  log('info', { context: 'orderWatcher', message: 'Watcher active' });
}
