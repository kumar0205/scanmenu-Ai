import { ConversationStep } from '../../utils/enums.js';

/**
 * PAYMENT step handler.
 * Asks customer to choose their payment method.
 */
export async function handle(_session, _input, _restaurant) {
  return {
    nextStep: ConversationStep.PAYMENT,
    sessionUpdate: {},
    message: {
      type: 'interactive',
      interactive: {
        type: 'button',
        body: { text: '💳 *Choose your payment method:*' },
        action: {
          buttons: [
            { type: 'reply', reply: { id: 'pay_cash', title: '💵 Cash on Delivery' } },
            { type: 'reply', reply: { id: 'pay_upi',  title: '📱 UPI (on delivery)' } },
          ],
        },
      },
    },
  };
}
