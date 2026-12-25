/**
 * Conversation step enum — drives the entire state machine.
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
