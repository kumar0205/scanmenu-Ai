/**
 * Status → WhatsApp notification message map.
 */
export const STATUS_MESSAGES = {
  accepted: (order) =>
    `✅ *Order #${order.dailyOrderId} Accepted!*\n\nYour order has been confirmed. We'll start preparing shortly.`,

  preparing: (order) =>
    `👨‍🍳 *Cooking Started!*\n\nOrder #${order.dailyOrderId} is being freshly prepared.`,

  ready: (order) =>
    `🍽️ *Order Ready!*\n\nOrder #${order.dailyOrderId} is packed and waiting for the rider.`,

  out_for_delivery: (order) => {
    const riderLine = order.assignedRiderName
      ? `\nRider: *${order.assignedRiderName}*`
      : '';
    const etaLine = order.estimatedDeliveryTime
      ? `\nEst. time: ${order.estimatedDeliveryTime}`
      : '';
    return `🚴 *Picked Up & On the Way!*\n\nOrder #${order.dailyOrderId} is heading to you.${riderLine}${etaLine}`;
  },

  delivered: (order) =>
    `🎉 *Delivered!*\n\nOrder #${order.dailyOrderId} has arrived. Enjoy your meal ❤️\n\nReply *MENU* to order again.`,

  cancelled: (order) =>
    `❌ *Order Cancelled*\n\nOrder #${order.dailyOrderId} has been cancelled. Contact the restaurant if you need help.`,
};

/** Session TTL — 30 minutes */
export const SESSION_TTL_MS = 30 * 60 * 1000;

/** Max items that can be shown in a WhatsApp interactive list section */
export const MAX_LIST_ROWS = 10;

/** Max buttons in an interactive button message */
export const MAX_BUTTONS = 3;

/** Typing delay in ms — makes the bot feel natural */
export const TYPING_DELAY_MS = 800;
