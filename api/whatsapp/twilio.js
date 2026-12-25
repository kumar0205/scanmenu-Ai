/**
 * Vercel Serverless Function: /api/whatsapp/twilio
 *
 * Receives incoming WhatsApp messages from Twilio Sandbox,
 * processes them through the ScanMenu conversation engine,
 * and replies via the Twilio REST API.
 *
 * IMPORTANT: In Vercel serverless, the function is terminated as soon as
 * res.send() is called. Therefore ALL processing must happen BEFORE the
 * response is sent. Twilio gives 15 seconds — our processing takes 1–3s.
 *
 * Architecture:
 *   Twilio WhatsApp Sandbox
 *     ↓ POST (application/x-www-form-urlencoded)
 *   This function
 *     ↓ normalise phone + resolve restaurant (Firestore)
 *     ↓ load session (Firestore)
 *     ↓ ScanMenu conversation engine
 *     ↓ convert Meta message → plain text
 *     ↓ send via Twilio REST API
 *     ↓ return empty TwiML 200 to Twilio
 *   Customer WhatsApp
 *
 * Security:
 *   - TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN never leave the server
 *   - Firebase Admin credentials never leave the server
 *   - Prices always come from Firestore — never trusted from the customer
 *   - restaurantId is resolved server-side from the Twilio receiving number
 *   - No credentials in logs
 */

import { normalisePhone, normaliseTo, messageToText, resolveInput, sendTwilioMessage, emptyTwiML } from '../_lib/twilio.js';
import { getRoutingByNumber } from '../_lib/firestore.js';
import { handleMessage }      from '../_lib/conversation.js';
import { log, logError }      from '../_lib/logger.js';

export default async function handler(req, res) {
  // ── Only accept POST ───────────────────────────────────────────────────────
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).send('Method Not Allowed');
  }

  // ── Parse Twilio webhook fields ────────────────────────────────────────────
  const body       = req.body ?? {};
  const rawFrom    = body.From  ?? '';  // "whatsapp:+919876543210"
  const rawTo      = body.To    ?? '';  // "whatsapp:+14155238886"
  const msgBody    = body.Body  ?? '';  // raw text from the customer
  const messageSid = body.MessageSid ?? '';

  if (!rawFrom || !rawTo) {
    logError('twilio.handler', new Error('Missing From or To in Twilio webhook'));
    res.setHeader('Content-Type', 'text/xml');
    return res.status(200).send(emptyTwiML());
  }

  const customerPhone = normalisePhone(rawFrom);  // "+919876543210"
  const twilioNumber  = normaliseTo(rawTo);        // "+14155238886"

  log('incoming', {
    provider: 'twilio',
    from:     customerPhone,
    to:       twilioNumber,
    sid:      messageSid,
    body:     msgBody.slice(0, 120),
  });

  // ── Process everything BEFORE responding ───────────────────────────────────
  // Vercel terminates the function immediately after res.send().
  // All Firestore + Twilio API calls must complete first.
  // Twilio's 15-second timeout gives us plenty of room (typical: 1–3s).
  try {
    // ── Resolve restaurant from Twilio number ──────────────────────────────
    const routing = await getRoutingByNumber(twilioNumber);
    if (!routing || !routing.active) {
      log('info', {
        context:     'twilio.routing',
        twilioNumber,
        message:     'No active restaurant mapping — add document to whatsappNumbers/' + twilioNumber,
      });
      await sendTwilioMessage(customerPhone, '⚠️ This WhatsApp number is not linked to a restaurant yet.');
      res.setHeader('Content-Type', 'text/xml');
      return res.status(200).send(emptyTwiML());
    }

    const restaurantId = routing.restaurantId;
    log('info', { context: 'twilio.routing', twilioNumber, restaurantId, businessName: routing.businessName });

    // ── Resolve numbered reply → button ID ────────────────────────────────
    const { input, inputType } = resolveInput(msgBody, null);

    // ── Run conversation engine ────────────────────────────────────────────
    const replyMsg = await handleMessage({
      phone:       customerPhone,
      restaurantId,
      input,
      inputType,
      profileName: null,
    });

    // ── Convert Meta message → plain text for Twilio ──────────────────────
    const replyText = messageToText(replyMsg);

    log('outgoing', {
      provider:   'twilio',
      to:         customerPhone,
      restaurant: restaurantId,
      textLen:    replyText.length,
    });

    // ── Send reply via Twilio REST API ────────────────────────────────────
    await sendTwilioMessage(customerPhone, replyText);

  } catch (err) {
    logError('twilio.handler', err);
    try {
      await sendTwilioMessage(customerPhone, '⚠️ Something went wrong. Please try again shortly.');
    } catch (_) { /* ignore secondary error */ }
  }

  // ── Respond to Twilio AFTER all processing is done ────────────────────────
  res.setHeader('Content-Type', 'text/xml');
  res.status(200).send(emptyTwiML());
}
