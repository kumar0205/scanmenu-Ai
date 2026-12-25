/**
 * Format a number as currency.
 * @param {number} amount
 * @param {string} currency - symbol e.g. '₹'
 */
export function formatCurrency(amount, currency = '₹') {
  return `${currency}${Math.round(amount)}`;
}

/**
 * Build a text cart summary from resolved items.
 * resolvedItems: Array<{ name, price, qty }>
 * Returns multi-line string.
 */
export function formatCartLines(resolvedItems, currency = '₹') {
  return resolvedItems
    .map(i => `• ${i.qty}× ${i.name} — ${formatCurrency(i.price * i.qty, currency)}`)
    .join('\n');
}

/**
 * Build a compact order summary block for the CONFIRM step.
 */
export function formatOrderConfirm({ resolvedItems, subtotal, deliveryFee, total, address, place, paymentMethod, estimatedDeliveryTime, currency = '₹' }) {
  const itemLines = formatCartLines(resolvedItems, currency);
  const payLabel  = paymentMethod === 'upi' ? '📱 UPI (pay on delivery)' : '💵 Cash on Delivery';
  const addrLine  = [place, address].filter(Boolean).join(', ');
  const etaLine   = estimatedDeliveryTime ? `\n⏱️ Est. time: ${estimatedDeliveryTime}` : '';

  return (
    `📋 *Order Summary*\n` +
    `─────────────────\n` +
    `${itemLines}\n` +
    `─────────────────\n` +
    `Subtotal:    ${formatCurrency(subtotal, currency)}\n` +
    `Delivery:    ${formatCurrency(deliveryFee, currency)}\n` +
    `*Total:      ${formatCurrency(total, currency)}*\n` +
    `─────────────────\n` +
    `📍 ${addrLine}\n` +
    `${payLabel}${etaLine}\n\n` +
    `Confirm your order?`
  );
}

/**
 * Build a rich order tracking message.
 */
export function formatTracking({ order, resolvedItems, estimatedDeliveryTime, currency = '₹' }) {
  const statusEmoji = {
    pending:          '⏳',
    accepted:         '✅',
    preparing:        '👨‍🍳',
    ready:            '🍽️',
    out_for_delivery: '🚴',
    delivered:        '🎉',
    cancelled:        '❌',
  };

  const statusLabel = {
    pending:          'Pending',
    accepted:         'Accepted',
    preparing:        'Preparing',
    ready:            'Ready',
    out_for_delivery: 'Out for Delivery',
    delivered:        'Delivered',
    cancelled:        'Cancelled',
  };

  const pipeline = ['pending', 'accepted', 'preparing', 'ready', 'out_for_delivery', 'delivered'];
  const currentIdx = pipeline.indexOf(order.status);

  const stepsText = pipeline
    .map((s, i) => {
      const marker = i < currentIdx ? '✅' : i === currentIdx ? statusEmoji[s] + ' ←' : '◻️';
      return `${marker} ${statusLabel[s]}`;
    })
    .join('\n');

  const itemLines = resolvedItems.length
    ? '\n🛒 *Items:*\n' + resolvedItems.map(i => `• ${i.qty}× ${i.name}`).join('\n')
    : '';

  const etaLine = estimatedDeliveryTime && order.status !== 'delivered' && order.status !== 'cancelled'
    ? `\n⏱️ Est. time: ${estimatedDeliveryTime}`
    : '';

  return (
    `📦 *Order #${order.dailyOrderId || order.id?.slice(-6)}*\n` +
    `─────────────────\n` +
    `${stepsText}` +
    `${itemLines}\n` +
    `─────────────────\n` +
    `💰 Total: ${formatCurrency(order.totalAmount, currency)}${etaLine}`
  );
}

/**
 * Convert a Firestore Timestamp or Date to an IST date string "YYYY-MM-DD".
 */
export function toISTDateString(tsOrDate) {
  const d = tsOrDate?.toDate ? tsOrDate.toDate() : (tsOrDate instanceof Date ? tsOrDate : new Date());
  const ist = new Date(d.getTime() + 330 * 60000);
  return ist.toISOString().split('T')[0];
}
