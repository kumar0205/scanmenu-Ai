import * as routingRepository from '../repositories/routingRepository.js';
import * as messageController  from './messageController.js';
import * as conversationController from './conversationController.js';
import { normalisePhone } from '../utils/validators.js';
import { typingDelay }    from '../utils/delay.js';
import { log, logError }  from '../utils/logger.js';
import 'dotenv/config';

/**
 * GET /webhook — Meta webhook verification handshake.
 */
export function verifyWebhook(req, res) {
  const mode      = req.query['hub.mode'];
  const token     = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === process.env.WHATSAPP_VERIFY_TOKEN) {
    log('info', { context: 'webhook.verify', message: 'Webhook verified' });
    return res.status(200).send(challenge);
  }
  log('error', { context: 'webhook.verify', message: 'Verification failed', token });
  return res.sendStatus(403);
}

/**
 * POST /webhook — Process incoming WhatsApp messages.
 */
export async function processWebhook(req, res) {
  // Respond 200 immediately — Meta will retry if we don't
  res.sendStatus(200);

  try {
    const body = req.body;
    if (body.object !== 'whatsapp_business_account') return;

    for (const entry of (body.entry ?? [])) {
      for (const change of (entry.changes ?? [])) {
        if (change.field !== 'messages') continue;

        const value       = change.value;
        const phoneNumId  = value.metadata?.phone_number_id;
        const messages    = value.messages ?? [];
        const contacts    = value.contacts ?? [];

        for (const message of messages) {
          await processMessage(message, contacts, phoneNumId).catch(err =>
            logError('webhook.processMessage', err)
          );
        }
      }
    }
  } catch (err) {
    logError('webhook.processWebhook', err);
  }
}

// ── Internal ──────────────────────────────────────────────────────────────────

async function processMessage(message, contacts, phoneNumId) {
  const rawPhone   = message.from;
  const phone      = normalisePhone(rawPhone);
  const messageId  = message.id;
  const profileName = contacts?.[0]?.profile?.name ?? null;

  // Only handle text and interactive messages
  const msgType = message.type;
  if (!['text', 'interactive'].includes(msgType)) {
    log('info', { context: 'webhook', phone, msgType, message: 'Unsupported message type, ignoring' });
    return;
  }

  // Mark as read
  await messageController.markAsRead(messageId);

  // Extract input
  let input     = '';
  let inputType = 'text';

  if (msgType === 'text') {
    input     = message.text?.body?.trim() ?? '';
    inputType = 'text';
  } else if (msgType === 'interactive') {
    const iType = message.interactive?.type;
    if (iType === 'button_reply') {
      input     = message.interactive.button_reply?.id ?? '';
      inputType = 'button_reply';
    } else if (iType === 'list_reply') {
      input     = message.interactive.list_reply?.id ?? '';
      inputType = 'list_reply';
    }
  }

  // Resolve restaurantId from phoneNumberId
  const routing = await routingRepository.getByPhoneNumberId(phoneNumId);
  if (!routing || !routing.active) {
    log('info', { context: 'webhook', phoneNumId, message: 'No active restaurant for this number' });
    return;
  }

  const restaurantId = routing.restaurantId;

  log('incoming', { phone, restaurantId, inputType, input: input.slice(0, 80) });

  // Typing delay — feels natural
  await typingDelay();

  // Process through conversation controller
  const replyMessage = await conversationController.handleMessage({
    phone,
    restaurantId,
    input,
    inputType,
    profileName,
  });

  // Send reply
  await messageController.sendMessage(phone, replyMessage);
}
