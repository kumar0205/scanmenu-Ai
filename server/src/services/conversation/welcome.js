import { ConversationStep } from '../../utils/enums.js';

/**
 * WELCOME step handler.
 * Sends the main menu with interactive buttons.
 */
export async function handle(_session, _input, restaurant) {
  return {
    nextStep: ConversationStep.WELCOME,
    sessionUpdate: {},
    message: {
      type: 'interactive',
      interactive: {
        type: 'button',
        body: { text: `👋 Welcome to *${restaurant.name}*!\n\nHow can we help you today?` },
        action: {
          buttons: [
            { type: 'reply', reply: { id: 'action_menu',    title: '🍕 View Menu'    } },
            { type: 'reply', reply: { id: 'action_track',   title: '📦 Track Order'  } },
            { type: 'reply', reply: { id: 'action_contact', title: '📞 Contact'       } },
          ],
        },
      },
    },
  };
}
