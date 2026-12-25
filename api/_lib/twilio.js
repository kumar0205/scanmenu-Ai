/**
 * Twilio-specific adapter.
 *
 * Twilio Sandbox only supports plain text — no interactive buttons or lists.
 * This module:
 *   1. Parses incoming Twilio webhook POST body (application/x-www-form-urlencoded)
 *   2. Normalizes the phone number
 *   3. Converts Meta-shaped message objects → plain text for Twilio
 *   4. Sends replies via Twilio REST API (server-side only)
 *
 * Credentials are read exclusively from process.env.
 * NEVER expose TWILIO_AUTH_TOKEN or TWILIO_ACCOUNT_SID to the browser.
 */

// ── Normalise phone ──────────────────────────────────────────────────────────

/**
 * Strip the "whatsapp:" prefix and normalise to E.164.
 * Input:  "whatsapp:+919876543210"  →  "+919876543210"
 * Input:  "+14155238886"            →  "+14155238886"
 */
export function normalisePhone(raw) {
  const stripped = (raw ?? '').replace(/^whatsapp:/, '').trim();
  const digits   = stripped.replace(/\D/g, '');
  if (stripped.startsWith('+')) return `+${digits}`;
  if (digits.startsWith('91') && digits.length === 12) return `+${digits}`;
  if (digits.length === 10) return `+91${digits}`;
  return `+${digits}`;
}

/**
 * Extract the Twilio destination number (the Sandbox number) from the "To" field.
 * Returns normalized E.164 — used as the routing key in whatsappNumbers/{key}.
 */
export function normaliseTo(raw) {
  return normalisePhone(raw ?? '');
}

// ── Message → plain text ─────────────────────────────────────────────────────

/**
 * Convert a Meta API-shaped message object to a plain text string for Twilio.
 *
 * Meta interactive messages (buttons, lists) are NOT supported by Twilio Sandbox.
 * We render them as numbered text menus so the user can reply with 1, 2, 3, etc.
 *
 * Supported Meta message shapes:
 *   { type: 'text', text: { body: '...' } }
 *   { type: 'interactive', interactive: { type: 'button', body, action: { buttons } } }
 *   { type: 'interactive', interactive: { type: 'list',   body, action: { sections } } }
 */
export function messageToText(msg) {
  if (!msg) return '⚠️ Sorry, an error occurred.';

  if (msg.type === 'text') {
    return msg.text?.body ?? '';
  }

  if (msg.type === 'interactive') {
    const interactive = msg.interactive;
    const bodyText    = interactive?.body?.text ?? '';

    if (interactive?.type === 'button') {
      const buttons = interactive?.action?.buttons ?? [];
      const lines   = buttons.map((b, i) => `${i + 1}. ${b.reply?.title ?? ''}`);
      return `${bodyText}\n\n${lines.join('\n')}`;
    }

    if (interactive?.type === 'list') {
      const sections = interactive?.action?.sections ?? [];
      const lines    = [];
      let   n        = 1;
      for (const section of sections) {
        for (const row of (section.rows ?? [])) {
          lines.push(`${n}. ${row.title}${row.description ? ' — ' + row.description : ''}`);
          n++;
        }
      }
      return `${bodyText}\n\n${lines.join('\n')}`;
    }

    return bodyText;
  }

  return '⚠️ Unsupported message type.';
}

/**
 * Map a numbered text reply (from Twilio Sandbox) back to a button/list ID.
 * The menu displayed to the customer was numbered 1, 2, 3 … so this lets
 * the conversation engine receive the correct button ID.
 *
 * @param {string} text   - raw message body from customer ("1", "2", "view menu", etc.)
 * @param {object} lastMsg - the last message the bot sent (Meta-shaped)
 * @returns {{ input: string, inputType: string }}
 */
export function resolveInput(text, lastMsg) {
  const trimmed = (text ?? '').trim();

  // If the last message had interactive elements, map numbers to IDs
  if (lastMsg?.type === 'interactive') {
    const n = parseInt(trimmed, 10);
    if (!isNaN(n) && n > 0) {
      const ids = extractIds(lastMsg);
      if (ids[n - 1]) {
        return { input: ids[n - 1], inputType: detectInputType(lastMsg) };
      }
    }
  }

  // Free text (search, address, quantity, etc.)
  return { input: trimmed, inputType: 'text' };
}

function extractIds(msg) {
  const interactive = msg?.interactive;
  if (!interactive) return [];
  if (interactive.type === 'button') {
    return (interactive.action?.buttons ?? []).map(b => b.reply?.id ?? '');
  }
  if (interactive.type === 'list') {
    return (interactive.action?.sections ?? [])
      .flatMap(s => (s.rows ?? []).map(r => r.id ?? ''));
  }
  return [];
}

function detectInputType(msg) {
  const t = msg?.interactive?.type;
  if (t === 'button') return 'button_reply';
  if (t === 'list')   return 'list_reply';
  return 'text';
}

// ── Twilio REST API ──────────────────────────────────────────────────────────

/**
 * Send a WhatsApp text message via Twilio REST API.
 * This runs SERVER-SIDE only. Credentials come from process.env.
 *
 * @param {string} to      - E.164 phone number of the recipient
 * @param {string} body    - plain text message body
 */
export async function sendTwilioMessage(to, body) {
  const accountSid  = process.env.TWILIO_ACCOUNT_SID;
  const authToken   = process.env.TWILIO_AUTH_TOKEN;
  const fromNumber  = process.env.TWILIO_WHATSAPP_NUMBER; // e.g. "whatsapp:+14155238886"

  if (!accountSid || !authToken || !fromNumber) {
    throw new Error('Twilio env vars not configured (TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN / TWILIO_WHATSAPP_NUMBER)');
  }

  const toWa   = `whatsapp:${to}`;
  const url    = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
  const params = new URLSearchParams({
    From: fromNumber,
    To:   toWa,
    Body: body,
  });

  const response = await fetch(url, {
    method:  'POST',
    headers: {
      'Content-Type':  'application/x-www-form-urlencoded',
      'Authorization': 'Basic ' + Buffer.from(`${accountSid}:${authToken}`).toString('base64'),
    },
    body: params.toString(),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Twilio API error ${response.status}: ${errText}`);
  }

  return response.json();
}

// ── TwiML response ───────────────────────────────────────────────────────────

/**
 * Build a minimal TwiML XML response body.
 * We use the REST API to send (above), so TwiML just needs to be empty 200.
 * Return this as the HTTP response body to Twilio.
 */
export function emptyTwiML() {
  return '<?xml version="1.0" encoding="UTF-8"?><Response></Response>';
}
