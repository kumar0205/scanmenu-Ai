import * as orderRepository from '../repositories/orderRepository.js';
import * as menuRepository   from '../repositories/menuRepository.js';
import * as customerRepository from '../repositories/customerRepository.js';
import { toISTDateString }   from '../utils/formatter.js';

/**
 * Resolve cart items to full item data (live prices from Firestore).
 * cart: [{itemId, qty}]
 * Returns [{id, name, price, qty, isVeg, categoryId}] or null if any item missing.
 */
export async function resolveCart(restaurantId, cart) {
  if (!cart || cart.length === 0) return [];
  const itemIds  = cart.map(c => c.itemId);
  const itemMap  = await menuRepository.getItemsByIds(restaurantId, itemIds);

  const resolved = [];
  for (const cartEntry of cart) {
    const item = itemMap.get(cartEntry.itemId);
    if (!item || !item.isAvailable) return null; // item removed from menu
    resolved.push({
      id:         item.id,
      name:       item.name,
      price:      item.price,
      qty:        cartEntry.qty,
      isVeg:      item.isVeg ?? false,
      categoryId: item.categoryId ?? '',
    });
  }
  return resolved;
}

/**
 * Compute subtotal from resolved items.
 */
export function computeSubtotal(resolvedItems) {
  return resolvedItems.reduce((sum, i) => sum + i.price * i.qty, 0);
}

/**
 * Create the order and update the customer profile.
 */
export async function placeOrder({ session, restaurant, resolvedItems, subtotal, total }) {
  const { orderId, dailyOrderId } = await orderRepository.createOrder({
    session,
    restaurant,
    resolvedItems,
    subtotal,
    total,
  });

  // Record in customer profile
  await customerRepository.recordOrder(session.phoneNumber, {
    orderId,
    restaurantId: session.restaurantId,
    items:        session.cart,   // lean {itemId, qty}
    total,
    date:         toISTDateString(new Date()),
  });

  return { orderId, dailyOrderId };
}
