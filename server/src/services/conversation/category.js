import { ConversationStep } from '../../utils/enums.js';
import * as menuRepository from '../../repositories/menuRepository.js';
import { MAX_LIST_ROWS } from '../../utils/constants.js';

/**
 * CATEGORY step handler.
 * Sends a WhatsApp interactive list of all active menu categories.
 */
export async function handle(session, _input, restaurant) {
  const categories = await menuRepository.getCategories(session.restaurantId);

  if (categories.length === 0) {
    return {
      nextStep: ConversationStep.WELCOME,
      sessionUpdate: {},
      message: { type: 'text', text: { body: '😔 The menu is currently empty. Please try again later.' } },
    };
  }

  const rows = categories.slice(0, MAX_LIST_ROWS).map(cat => ({
    id:          `cat_${cat.id}`,
    title:       cat.name.slice(0, 24),
    description: '',
  }));

  return {
    nextStep: ConversationStep.CATEGORY,
    sessionUpdate: {},
    message: {
      type: 'interactive',
      interactive: {
        type: 'list',
        body: { text: `🍽️ *${restaurant.name} Menu*\n\nChoose a category to explore:` },
        action: {
          button: 'Browse Categories',
          sections: [{ title: 'Menu Categories', rows }],
        },
      },
    },
  };
}
