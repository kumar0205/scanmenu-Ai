import { ConversationStep } from '../../utils/enums.js';
import * as menuRepository from '../../repositories/menuRepository.js';
import { formatCurrency } from '../../utils/formatter.js';

/**
 * QUANTITY step handler.
 * Asks how many units of the selected item the customer wants.
 * selectedItemId is stored in session by conversationController.
 */
export async function handle(session, _input, restaurant) {
  const currency = restaurant.currency ?? '₹';
  const item     = await menuRepository.getItemById(session.restaurantId, session.selectedItemId);

  if (!item || !item.isAvailable) {
    return {
      nextStep: ConversationStep.ITEM,
      sessionUpdate: {},
      message: {
        type: 'text',
        text: { body: '😔 This item is no longer available. Please choose another.' },
      },
    };
  }

  const vegBadge = item.isVeg ? '🟢 Veg' : '🔴 Non-Veg';

  return {
    nextStep: ConversationStep.QUANTITY,
    sessionUpdate: {},
    message: {
      type: 'text',
      text: {
        body:
          `*${item.name}*\n` +
          `${vegBadge} · ${formatCurrency(item.price, currency)}\n\n` +
          (item.description ? `${item.description}\n\n` : '') +
          `How many would you like? Reply with a number (1–20).`,
      },
    },
  };
}
