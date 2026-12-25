import { ConversationStep } from '../../utils/enums.js';
import * as menuRepository from '../../repositories/menuRepository.js';
import { formatCurrency } from '../../utils/formatter.js';
import { MAX_LIST_ROWS } from '../../utils/constants.js';

/**
 * ITEM step handler.
 * Shows items in the selected category as an interactive list.
 * categoryId is already stored in the session by conversationController.
 */
export async function handle(session, _input, restaurant) {
  const currency = restaurant.currency ?? '₹';
  const items    = await menuRepository.getItemsByCategory(session.restaurantId, session.selectedCategoryId);

  if (items.length === 0) {
    return {
      nextStep: ConversationStep.CATEGORY,
      sessionUpdate: {},
      message: {
        type: 'text',
        text: { body: '😔 No items available in this category. Please choose another.' },
      },
    };
  }

  const rows = items.slice(0, MAX_LIST_ROWS).map(item => ({
    id:          `item_${item.id}`,
    title:       item.name.slice(0, 24),
    description: `${formatCurrency(item.price, currency)}${item.isVeg ? ' 🟢' : ' 🔴'}`.slice(0, 72),
  }));

  const catName = items[0]?.categoryName ?? 'Items';

  return {
    nextStep: ConversationStep.ITEM,
    sessionUpdate: {},
    message: {
      type: 'interactive',
      interactive: {
        type: 'list',
        body: { text: `🍴 *${session.selectedCategoryName || 'Menu'}*\n\nChoose an item:` },
        action: {
          button: 'View Items',
          sections: [{ title: 'Available Items', rows }],
        },
      },
    },
  };
}
