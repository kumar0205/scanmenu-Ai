import { ConversationStep } from '../../utils/enums.js';
import * as menuRepository from '../../repositories/menuRepository.js';
import { formatCurrency } from '../../utils/formatter.js';
import { MAX_LIST_ROWS } from '../../utils/constants.js';

/**
 * SEARCH handler.
 * Triggered when customer types a non-numeric word at CATEGORY or ITEM step.
 * Returns matching items as an interactive list.
 */
export async function handle(session, searchTerm, restaurant) {
  const currency = restaurant.currency ?? '₹';
  const items    = await menuRepository.searchItems(session.restaurantId, searchTerm.trim());

  if (items.length === 0) {
    return {
      nextStep: ConversationStep.CATEGORY,
      sessionUpdate: {},
      message: {
        type: 'interactive',
        interactive: {
          type: 'button',
          body: { text: `🔍 No items found for "*${searchTerm}*".\n\nLet's browse the menu instead:` },
          action: {
            buttons: [
              { type: 'reply', reply: { id: 'action_menu', title: '🍕 Browse Menu' } },
            ],
          },
        },
      },
    };
  }

  const rows = items.slice(0, MAX_LIST_ROWS).map(item => ({
    id:          `item_${item.id}`,
    title:       item.name.slice(0, 24),
    description: `${formatCurrency(item.price, currency)}${item.isVeg ? ' 🟢' : ' 🔴'}`.slice(0, 72),
  }));

  return {
    nextStep: ConversationStep.ITEM,
    sessionUpdate: { selectedCategoryId: null },
    message: {
      type: 'interactive',
      interactive: {
        type: 'list',
        body: { text: `🔍 *Search results for "${searchTerm}":*` },
        action: {
          button: 'Select Item',
          sections: [{ title: 'Matching Items', rows }],
        },
      },
    },
  };
}
