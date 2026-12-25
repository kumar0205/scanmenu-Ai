import 'dotenv/config';

export const META_API_VERSION = 'v19.0';
export const META_BASE_URL = `https://graph.facebook.com/${META_API_VERSION}`;

export const PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID;
export const ACCESS_TOKEN    = process.env.WHATSAPP_ACCESS_TOKEN;
export const VERIFY_TOKEN    = process.env.WHATSAPP_VERIFY_TOKEN;

/**
 * POST a message payload to the Meta Cloud API.
 * Throws on non-2xx responses.
 */
export async function metaPost(path, body) {
  const url = `${META_BASE_URL}${path}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${ACCESS_TOKEN}`,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Meta API ${res.status}: ${text}`);
  }
  return res.json();
}
