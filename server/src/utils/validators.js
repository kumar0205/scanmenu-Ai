/** Returns true if value is an integer between 1 and 20 */
export function isValidQty(value) {
  const n = parseInt(value, 10);
  return Number.isInteger(n) && n >= 1 && n <= 20;
}

/** Returns true if string is a non-empty address (min 5 chars) */
export function isValidAddress(value) {
  return typeof value === 'string' && value.trim().length >= 5;
}

/** Returns true if the string looks like it could be a search query (not a number) */
export function isSearchQuery(value) {
  return typeof value === 'string' && isNaN(parseInt(value, 10)) && value.trim().length >= 2;
}

/** Normalise a WhatsApp phone number to E.164 */
export function normalisePhone(phone) {
  const digits = String(phone).replace(/\D/g, '');
  if (digits.startsWith('91') && digits.length === 12) return `+${digits}`;
  if (digits.length === 10) return `+91${digits}`;
  return `+${digits}`;
}
