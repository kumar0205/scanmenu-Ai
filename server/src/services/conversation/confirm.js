import { ConversationStep } from '../../utils/enums.js';
import * as orderService from '../orderService.js';
import { formatOrderConfirm } from '../../utils/formatter.js';

/**
 * CONFIRM step handler.
 * Builds order summary from live prices and shows Confirm / Cancel buttons.
 */
export async function handle(session, _input, restaurant) {
  const currency = restaurant.currency ?? '₹';

  const resolvedItems = await orderService.resolveCart(session.restaurantId, session.cart);

  if (!resolvedItems || resolvedItems.length === 0) {
    return {
      nextStep: ConversationStep.CATEGORY,
      sessionUpdate: {},
      message: {
        type: 'text',
        text: { body: '🛒 Your cart is empty. Let\'s browse the menu first!' },
      },
    };
  }

  const subtotal    = orderService.computeSubtotal(resolvedItems);
  const deliveryFee = session.deliveryFee ?? 0;
  const total       = subtotal + deliveryFee;

  const estimatedDeliveryTime = restaurant.settings?.delivery?.estimatedTime ?? '30-45 mins';

  const summaryText = formatOrderConfirm({
    resolvedItems,
    subtotal,
    deliveryFee,
    total,
    address:       session.deliveryAddress,
    place:         session.selectedPlace,
    paymentMethod: session.paymentMethod,
    estimatedDeliveryTime,
    currency,
  });

  return {
    nextStep: ConversationStep.CONFIRM,
    sessionUpdate: { _resolvedSubtotal: subtotal, _resolvedTotal: total },
    message: {
      type: 'interactive',
      interactive: {
        type: 'button',
        body: { text: summaryText },
        action: {
          buttons: [
            { type: 'reply', reply: { id: 'confirm_yes', title: '✅ Confirm Order' } },
            { type: 'reply', reply: { id: 'confirm_no',  title: '❌ Cancel'         } },
          ],
        },
      },
    },
  };
}
