import { ConversationStep } from '../../utils/enums.js';
import * as orderService from '../../services/orderService.js';
import { formatCartLines, formatCurrency } from '../../utils/formatter.js';

/**
 * CART step handler.
 * Shows cart summary with Add More / Checkout buttons.
 */
export async function handle(session, _input, restaurant) {
  const currency = restaurant.currency ?? '₹';

  // Resolve cart items to get live prices
  const resolvedItems = await orderService.resolveCart(session.restaurantId, session.cart);

  if (!resolvedItems || resolvedItems.length === 0) {
    return {
      nextStep: ConversationStep.CATEGORY,
      sessionUpdate: {},
      message: {
        type: 'text',
        text: { body: '🛒 Your cart is empty. Let\'s browse the menu!' },
      },
    };
  }

  const subtotal = orderService.computeSubtotal(resolvedItems);
  const cartText = formatCartLines(resolvedItems, currency);

  return {
    nextStep: ConversationStep.CART,
    sessionUpdate: {},
    message: {
      type: 'interactive',
      interactive: {
        type: 'button',
        body: {
          text:
            `🛒 *Your Cart*\n` +
            `─────────────────\n` +
            `${cartText}\n` +
            `─────────────────\n` +
            `Subtotal: *${formatCurrency(subtotal, currency)}*`,
        },
        action: {
          buttons: [
            { type: 'reply', reply: { id: 'cart_add_more', title: '➕ Add More'  } },
            { type: 'reply', reply: { id: 'cart_checkout', title: '🛍️ Checkout' } },
          ],
        },
      },
    },
  };
}
