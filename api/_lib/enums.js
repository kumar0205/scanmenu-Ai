/**
 * ConversationStep enum — shared with server/src/utils/enums.js
 * Duplicated here to avoid cross-package imports in Vercel serverless.
 */
export const ConversationStep = Object.freeze({
  WELCOME:        'WELCOME',
  RESUME:         'RESUME',
  CATEGORY:       'CATEGORY',
  ITEM:           'ITEM',
  QUANTITY:       'QUANTITY',
  CART:           'CART',
  DELIVERY_PLACE: 'DELIVERY_PLACE',
  ADDRESS:        'ADDRESS',
  PAYMENT:        'PAYMENT',
  CONFIRM:        'CONFIRM',
  TRACKING:       'TRACKING',
});

export const SESSION_TTL_MS = 30 * 60 * 1000;
export const MAX_LIST_ROWS  = 10;
