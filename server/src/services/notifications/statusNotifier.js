import { db, Timestamp } from '../../config/firebase.js';
import { STATUS_MESSAGES } from '../../utils/constants.js';
import { log, logError } from '../../utils/logger.js';
import { enqueue } from './retryQueue.js';
import { PHONE_NUMBER_ID } from '../../config/meta.js';

/**
 * Send a WhatsApp status notification for a changed order.
 * Called by the orderWatcher when status changes.
 */
export async function sendStatusNotification(order) {
  const phone    = order.whatsappPhone;
  const status   = order.status;
  const template = STATUS_MESSAGES[status];

  if (!phone || !template) return;

  const text = template(order);

  log('outgoing', {
    context:   'statusNotifier',
    phone,
    status,
    orderId:   order.id,
    dailyId:   order.dailyOrderId,
  });

  // For delivered orders, send an interactive button so they can reorder easily
  if (status === 'delivered') {
    const payload = buildReorderPayload(phone, text);
    try {
      await sendDirect(payload);
    } catch (err) {
      logError('statusNotifier.delivered', err);
      await enqueue(phone, payload);
    }
    return;
  }

  // All other statuses — plain text
  const payload = {
    messaging_product: 'whatsapp',
    to:   phone,
    type: 'text',
    text: { body: text },
  };

  try {
    await sendDirect(payload);
  } catch (err) {
    logError('statusNotifier', err);
    await enqueue(phone, payload);
  }
}

function buildReorderPayload(phone, text) {
  return {
    messaging_product: 'whatsapp',
    to:   phone,
    type: 'interactive',
    interactive: {
      type: 'button',
      body: { text },
      action: {
        buttons: [
          { type: 'reply', reply: { id: 'track_reorder', title: '🔄 Order Again' } },
          { type: 'reply', reply: { id: 'action_menu',   title: '🍕 View Menu'   } },
        ],
      },
    },
  };
}

async function sendDirect(payload) {
  const { metaPost } = await import('../../config/meta.js');
  await metaPost(`/${PHONE_NUMBER_ID}/messages`, payload);
}
