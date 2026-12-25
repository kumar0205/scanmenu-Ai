import { ConversationStep } from '../../utils/enums.js';
import * as orderRepository from '../../repositories/orderRepository.js';
import * as orderService    from '../orderService.js';
import { formatTracking, formatCurrency } from '../../utils/formatter.js';

/**
 * TRACKING step handler.
 * Shows rich order tracking with status pipeline, items, and total.
 */
export async function handle(session, _input, restaurant) {
  const currency = restaurant.currency ?? '₹';
  const orderId  = session.activeOrderId;

  if (!orderId) {
    return noOrderMessage(restaurant);
  }

  const order = await orderRepository.getOrder(session.restaurantId, orderId);
  if (!order) {
    return noOrderMessage(restaurant);
  }

  // Resolve items for display
  const resolvedItems = order.items
    ? order.items.map(i => ({ name: i.name, qty: i.qty, price: i.price }))
    : [];

  const estimatedDeliveryTime = restaurant.settings?.delivery?.estimatedTime ?? '30-45 mins';
  const trackingText = formatTracking({ order, resolvedItems, estimatedDeliveryTime, currency });

  const buttons = [
    { type: 'reply', reply: { id: 'track_reorder', title: '🔄 Order Again' } },
    { type: 'reply', reply: { id: 'track_menu',    title: '🍕 View Menu'   } },
  ];

  return {
    nextStep: ConversationStep.TRACKING,
    sessionUpdate: {},
    message: {
      type: 'interactive',
      interactive: {
        type: 'button',
        body: { text: trackingText },
        action: { buttons },
      },
    },
  };
}

function noOrderMessage(restaurant) {
  return {
    nextStep: ConversationStep.WELCOME,
    sessionUpdate: {},
    message: {
      type: 'interactive',
      interactive: {
        type: 'button',
        body: { text: `📦 No active order found.\n\nWould you like to place a new order at *${restaurant.name}*?` },
        action: {
          buttons: [
            { type: 'reply', reply: { id: 'action_menu',  title: '🍕 View Menu'   } },
            { type: 'reply', reply: { id: 'action_track', title: '📦 Track Order' } },
          ],
        },
      },
    },
  };
}
