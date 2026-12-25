import { metaPost, PHONE_NUMBER_ID } from '../config/meta.js';
import { log, logError } from '../utils/logger.js';

/**
 * Send a plain text message.
 */
export async function sendText(to, body) {
  return _send(to, { type: 'text', text: { body } });
}

/**
 * Send an interactive button message.
 * buttons: [{id, title}] — max 3
 */
export async function sendButtons(to, bodyText, buttons) {
  return _send(to, {
    type: 'interactive',
    interactive: {
      type: 'button',
      body: { text: bodyText },
      action: {
        buttons: buttons.map(b => ({
          type:  'reply',
          reply: { id: b.id, title: b.title },
        })),
      },
    },
  });
}

/**
 * Send an interactive list message.
 * sections: [{title, rows: [{id, title, description}]}]
 */
export async function sendList(to, bodyText, buttonLabel, sections) {
  return _send(to, {
    type: 'interactive',
    interactive: {
      type: 'list',
      body: { text: bodyText },
      action: { button: buttonLabel, sections },
    },
  });
}

/**
 * Send any pre-built message object from a step handler.
 * The message object should match Meta API shape (without messaging_product / to).
 */
export async function sendMessage(to, message) {
  return _send(to, message);
}

/**
 * Mark an incoming message as read (shows blue ticks to customer).
 */
export async function markAsRead(messageId) {
  try {
    await metaPost(`/${PHONE_NUMBER_ID}/messages`, {
      messaging_product: 'whatsapp',
      status:            'read',
      message_id:        messageId,
    });
  } catch (_) {
    // Non-critical — don't throw
  }
}

// ── Internal ──────────────────────────────────────────────────────────────────

async function _send(to, messageFields) {
  const payload = {
    messaging_product: 'whatsapp',
    to,
    ...messageFields,
  };
  log('outgoing', { to, type: messageFields.type });
  return metaPost(`/${PHONE_NUMBER_ID}/messages`, payload);
}
