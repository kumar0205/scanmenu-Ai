import { ConversationStep } from '../utils/enums.js';
import { isValidQty, isValidAddress, isSearchQuery } from '../utils/validators.js';
import * as sessionService  from '../services/sessionService.js';
import * as orderService    from '../services/orderService.js';
import * as customerRepository from '../repositories/customerRepository.js';
import * as restaurantRepository from '../repositories/restaurantRepository.js';
import * as menuRepository  from '../repositories/menuRepository.js';
import * as orderRepository from '../repositories/orderRepository.js';
import * as sessionRepository from '../repositories/sessionRepository.js';

// Step handlers
import * as welcome        from '../services/conversation/welcome.js';
import * as resume         from '../services/conversation/resume.js';
import * as category       from '../services/conversation/category.js';
import * as item           from '../services/conversation/item.js';
import * as quantity       from '../services/conversation/quantity.js';
import * as cart           from '../services/conversation/cart.js';
import * as deliveryPlace  from '../services/conversation/deliveryPlace.js';
import * as address        from '../services/conversation/address.js';
import * as payment        from '../services/conversation/payment.js';
import * as confirm        from '../services/conversation/confirm.js';
import * as tracking       from '../services/conversation/tracking.js';
import * as search         from '../services/conversation/search.js';

import { log, logError } from '../utils/logger.js';
import { typingDelay }   from '../utils/delay.js';

const stepHandlers = {
  [ConversationStep.WELCOME]:        welcome,
  [ConversationStep.RESUME]:         resume,
  [ConversationStep.CATEGORY]:       category,
  [ConversationStep.ITEM]:           item,
  [ConversationStep.QUANTITY]:       quantity,
  [ConversationStep.CART]:           cart,
  [ConversationStep.DELIVERY_PLACE]: deliveryPlace,
  [ConversationStep.ADDRESS]:        address,
  [ConversationStep.PAYMENT]:        payment,
  [ConversationStep.CONFIRM]:        confirm,
  [ConversationStep.TRACKING]:       tracking,
};

/**
 * Main conversation orchestrator.
 * Returns the message object to send back to the customer.
 */
export async function handleMessage({ phone, restaurantId, input, inputType, profileName }) {
  // Load restaurant
  const restaurant = await restaurantRepository.get(restaurantId);
  if (!restaurant) throw new Error(`Restaurant ${restaurantId} not found`);

  // Load session (with expiry check)
  const { session } = await sessionService.loadWithExpiryCheck(phone, restaurantId);

  // Save customer name from WhatsApp profile if available
  if (profileName && !session.customerName) {
    await sessionRepository.update(phone, restaurantId, { customerName: profileName });
    await customerRepository.upsert(phone, { name: profileName });
    session.customerName = profileName;
  }

  log('incoming', { phone, step: session.currentStep, input, inputType });

  // ── Global: "hi" / "menu" / "start" always resets to WELCOME ─────────────
  const lower = input?.toLowerCase?.().trim() ?? '';
  if (['hi', 'hello', 'hey', 'start', 'menu', 'hlo', 'hai'].includes(lower)) {
    const result = await welcome.handle(session, input, restaurant);
    await sessionService.updateStep(phone, restaurantId, ConversationStep.WELCOME);
    return result.message;
  }

  // ── Route by current step ─────────────────────────────────────────────────
  const step = session.currentStep ?? ConversationStep.WELCOME;

  // --- RESUME ---
  if (step === ConversationStep.RESUME) {
    const nextStep = resume.resolveResumeChoice(input);
    await sessionService.updateStep(phone, restaurantId, nextStep);
    const handler = stepHandlers[nextStep] ?? welcome;
    const result  = await handler.handle({ ...session, currentStep: nextStep }, input, restaurant);
    await applySessionUpdate(phone, restaurantId, result.sessionUpdate, result.nextStep);
    return result.message;
  }

  // --- WELCOME: handle button choices ---
  if (step === ConversationStep.WELCOME) {
    if (input === 'action_menu') {
      const result = await category.handle(session, input, restaurant);
      await sessionService.updateStep(phone, restaurantId, ConversationStep.CATEGORY);
      return result.message;
    }
    if (input === 'action_track') {
      const result = await tracking.handle(session, input, restaurant);
      await applySessionUpdate(phone, restaurantId, result.sessionUpdate, result.nextStep);
      return result.message;
    }
    if (input === 'action_contact') {
      return buildContactMessage(restaurant);
    }
    // Unknown input at WELCOME → show welcome again
    const result = await welcome.handle(session, input, restaurant);
    return result.message;
  }

  // --- CATEGORY: user picked a category from list ---
  if (step === ConversationStep.CATEGORY) {
    if (inputType === 'list_reply' && input.startsWith('cat_')) {
      const catId     = input.replace('cat_', '');
      const categories = await menuRepository.getCategories(restaurantId);
      const cat        = categories.find(c => c.id === catId);
      await sessionService.updateStep(phone, restaurantId, ConversationStep.ITEM, {
        selectedCategoryId:   catId,
        selectedCategoryName: cat?.name ?? '',
      });
      const result = await item.handle({ ...session, selectedCategoryId: catId }, input, restaurant);
      return result.message;
    }
    // Free text at CATEGORY → search
    if (isSearchQuery(input)) {
      const result = await search.handle(session, input, restaurant);
      await applySessionUpdate(phone, restaurantId, result.sessionUpdate, result.nextStep);
      return result.message;
    }
    const result = await category.handle(session, input, restaurant);
    return result.message;
  }

  // --- ITEM: user picked an item from list ---
  if (step === ConversationStep.ITEM) {
    if (inputType === 'list_reply' && input.startsWith('item_')) {
      const itemId = input.replace('item_', '');
      await sessionService.updateStep(phone, restaurantId, ConversationStep.QUANTITY, {
        selectedItemId: itemId,
      });
      const result = await quantity.handle({ ...session, selectedItemId: itemId }, input, restaurant);
      return result.message;
    }
    if (isSearchQuery(input)) {
      const result = await search.handle(session, input, restaurant);
      await applySessionUpdate(phone, restaurantId, result.sessionUpdate, result.nextStep);
      return result.message;
    }
    const result = await item.handle(session, input, restaurant);
    return result.message;
  }

  // --- QUANTITY: user entered a number ---
  if (step === ConversationStep.QUANTITY) {
    if (!isValidQty(input)) {
      return { type: 'text', text: { body: '⚠️ Please reply with a number between 1 and 20.' } };
    }
    const qty     = parseInt(input, 10);
    const newCart = await sessionService.addToCart(
      phone, restaurantId, session.cart ?? [], session.selectedItemId, qty
    );
    await sessionService.updateStep(phone, restaurantId, ConversationStep.CART, { cart: newCart });
    const result  = await cart.handle({ ...session, cart: newCart }, input, restaurant);
    return result.message;
  }

  // --- CART: Add More or Checkout ---
  if (step === ConversationStep.CART) {
    if (input === 'cart_add_more') {
      const result = await category.handle(session, input, restaurant);
      await sessionService.updateStep(phone, restaurantId, ConversationStep.CATEGORY);
      return result.message;
    }
    if (input === 'cart_checkout') {
      const result = await deliveryPlace.handle(session, input, restaurant);
      const nextSt = result.nextStep;
      await sessionService.updateStep(phone, restaurantId, nextSt);
      return result.message;
    }
    const result = await cart.handle(session, input, restaurant);
    return result.message;
  }

  // --- DELIVERY_PLACE ---
  if (step === ConversationStep.DELIVERY_PLACE) {
    if (inputType === 'list_reply' && input.startsWith('place_')) {
      // parse "place_{index}_{name}"
      const parts  = input.split('_');
      const index  = parseInt(parts[1], 10);
      const places = restaurant.settings?.delivery?.places ?? restaurant.deliveryPlaces ?? [];
      const place  = places[index];
      if (place) {
        const fee = place.fee ?? place.deliveryFee ?? 0;
        await sessionService.updateStep(phone, restaurantId, ConversationStep.ADDRESS, {
          selectedPlace: place.name,
          deliveryFee:   fee,
        });
        // Show address prompt
        const result = await address.handle(session, input, restaurant);
        return result.message;
      }
    }
    // Show delivery place list again
    const result = await deliveryPlace.handle(session, input, restaurant);
    return result.message;
  }

  // --- ADDRESS ---
  if (step === ConversationStep.ADDRESS) {
    if (!isValidAddress(input)) {
      return { type: 'text', text: { body: '⚠️ Please enter a valid delivery address (at least 5 characters).' } };
    }
    await sessionService.updateStep(phone, restaurantId, ConversationStep.PAYMENT, {
      deliveryAddress: input.trim(),
    });
    const result = await payment.handle(session, input, restaurant);
    return result.message;
  }

  // --- PAYMENT ---
  if (step === ConversationStep.PAYMENT) {
    const method = input === 'pay_upi' ? 'upi' : 'cash';
    await sessionService.updateStep(phone, restaurantId, ConversationStep.CONFIRM, {
      paymentMethod: method,
    });
    const result = await confirm.handle({ ...session, paymentMethod: method }, input, restaurant);
    return result.message;
  }

  // --- CONFIRM ---
  if (step === ConversationStep.CONFIRM) {
    if (input === 'confirm_no') {
      await sessionService.updateStep(phone, restaurantId, ConversationStep.WELCOME);
      const result = await welcome.handle(session, input, restaurant);
      return result.message;
    }
    if (input === 'confirm_yes') {
      return await placeOrderFlow(phone, restaurantId, session, restaurant);
    }
    // Ambiguous — show confirm again
    const result = await confirm.handle(session, input, restaurant);
    return result.message;
  }

  // --- TRACKING ---
  if (step === ConversationStep.TRACKING) {
    if (input === 'track_reorder') {
      const customer = await customerRepository.get(phone);
      if (customer?.recentOrders?.length) {
        const lastItems = customer.recentOrders[0].items;
        await sessionService.updateStep(phone, restaurantId, ConversationStep.CART, {
          cart: lastItems,
        });
        const result = await cart.handle({ ...session, cart: lastItems }, input, restaurant);
        return result.message;
      }
      // No history — go to menu
      const result = await category.handle(session, input, restaurant);
      await sessionService.updateStep(phone, restaurantId, ConversationStep.CATEGORY);
      return result.message;
    }
    if (input === 'track_menu' || input === 'action_menu') {
      const result = await category.handle(session, input, restaurant);
      await sessionService.updateStep(phone, restaurantId, ConversationStep.CATEGORY);
      return result.message;
    }
    if (input === 'action_contact') {
      return buildContactMessage(restaurant);
    }
    const result = await tracking.handle(session, input, restaurant);
    return result.message;
  }

  // ── Fallback ──────────────────────────────────────────────────────────────
  const result = await welcome.handle(session, input, restaurant);
  await sessionService.updateStep(phone, restaurantId, ConversationStep.WELCOME);
  return result.message;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

async function placeOrderFlow(phone, restaurantId, session, restaurant) {
  const resolvedItems = await orderService.resolveCart(restaurantId, session.cart);
  if (!resolvedItems || resolvedItems.length === 0) {
    await sessionService.updateStep(phone, restaurantId, ConversationStep.CATEGORY);
    return { type: 'text', text: { body: '😔 Some items are no longer available. Please rebuild your cart.' } };
  }

  const subtotal = orderService.computeSubtotal(resolvedItems);
  const total    = subtotal + (session.deliveryFee ?? 0);

  const { orderId, dailyOrderId } = await orderService.placeOrder({
    session, restaurant, resolvedItems, subtotal, total,
  });

  // Update session
  await sessionService.updateStep(phone, restaurantId, ConversationStep.TRACKING, {
    activeOrderId: orderId,
    cart:          [],
  });

  return {
    type: 'text',
    text: {
      body:
        `🎉 *Order Placed!*\n\n` +
        `Order *#${dailyOrderId}* has been received.\n\n` +
        `We'll notify you as it progresses. Reply *MENU* anytime to reorder.`,
    },
  };
}

async function applySessionUpdate(phone, restaurantId, sessionUpdate, nextStep) {
  if (sessionUpdate && Object.keys(sessionUpdate).length > 0) {
    await sessionRepository.update(phone, restaurantId, sessionUpdate);
  }
  if (nextStep) {
    await sessionService.updateStep(phone, restaurantId, nextStep);
  }
}

function buildContactMessage(restaurant) {
  const phone    = restaurant.phone ?? restaurant.contactPhone ?? '';
  const address  = restaurant.address ?? '';
  const website  = restaurant.website ?? '';
  const hours    = restaurant.hours ?? restaurant.openingHours ?? '';
  const mapsLink = address
    ? `https://maps.google.com/?q=${encodeURIComponent(address)}`
    : '';

  let body = `📞 *${restaurant.name}*\n\n`;
  if (phone)    body += `📱 Phone: ${phone}\n`;
  if (address)  body += `📍 Address: ${address}\n`;
  if (hours)    body += `🕐 Hours: ${hours}\n`;
  if (website)  body += `🌐 ${website}\n`;
  if (mapsLink) body += `🗺️ ${mapsLink}`;

  return { type: 'text', text: { body: body.trim() } };
}
