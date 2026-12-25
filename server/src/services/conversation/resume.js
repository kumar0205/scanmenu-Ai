import { ConversationStep } from '../../utils/enums.js';
import { formatCurrency } from '../../utils/formatter.js';

/**
 * RESUME step handler.
 * Shown when a session expired with items still in the cart.
 */
export async function handle(session, _input, restaurant) {
  const currency = restaurant.currency ?? '₹';
  const cartPreview = (session.cart ?? [])
    .map(c => `• ${c.qty}× item`)
    .join('\n') || 'Previous items';

  return {
    nextStep: ConversationStep.RESUME,
    sessionUpdate: {},
    message: {
      type: 'interactive',
      interactive: {
        type: 'button',
        body: {
          text:
            `👋 Welcome back!\n\n` +
            `You have an incomplete order with ${session.cart?.length ?? 0} item(s).\n\n` +
            `Would you like to continue?`,
        },
        action: {
          buttons: [
            { type: 'reply', reply: { id: 'resume_yes',   title: '✅ Continue Order' } },
            { type: 'reply', reply: { id: 'resume_fresh', title: '🔄 Start Fresh'    } },
          ],
        },
      },
    },
  };
}

/**
 * Handle resume button response.
 * Returns the next step to navigate to.
 */
export function resolveResumeChoice(buttonId) {
  if (buttonId === 'resume_yes')   return ConversationStep.CART;
  if (buttonId === 'resume_fresh') return ConversationStep.WELCOME;
  return ConversationStep.WELCOME;
}
