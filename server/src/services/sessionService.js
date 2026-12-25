import * as sessionRepository from '../repositories/sessionRepository.js';
import { ConversationStep } from '../utils/enums.js';
import { SESSION_TTL_MS } from '../utils/constants.js';

/**
 * Load a session, checking for expiry.
 * If the session is expired and had cart items, set step to RESUME.
 * Returns { session, wasExpired, hadCart }.
 */
export async function loadWithExpiryCheck(phone, restaurantId) {
  let session = await sessionRepository.get(phone, restaurantId);

  // No session yet — create fresh
  if (!session) {
    session = await sessionRepository.create(phone, restaurantId);
    return { session, wasExpired: false, hadCart: false };
  }

  // Check TTL
  const lastMs  = session.lastInteraction?.toMillis?.() ?? 0;
  const ageMs   = Date.now() - lastMs;
  const expired = ageMs > SESSION_TTL_MS;

  if (expired) {
    const hadCart      = Array.isArray(session.cart) && session.cart.length > 0;
    const previousCart = session.cart;
    const prevStep     = session.currentStep;

    // Reset to WELCOME
    session = await sessionRepository.reset(phone, restaurantId);

    if (hadCart && prevStep !== ConversationStep.WELCOME) {
      // Ask to resume
      await sessionRepository.update(phone, restaurantId, {
        currentStep:   ConversationStep.RESUME,
        cart:          previousCart,    // keep the cart for resume offer
      });
      session.currentStep = ConversationStep.RESUME;
      session.cart        = previousCart;
    }

    return { session, wasExpired: true, hadCart };
  }

  return { session, wasExpired: false, hadCart: false };
}

/** Convenience — update step and arbitrary fields atomically. */
export async function updateStep(phone, restaurantId, step, extraFields = {}) {
  await sessionRepository.update(phone, restaurantId, {
    currentStep: step,
    ...extraFields,
  });
}

/** Clear the cart. */
export async function clearCart(phone, restaurantId) {
  await sessionRepository.update(phone, restaurantId, { cart: [] });
}

/** Add an item to the cart. */
export async function addToCart(phone, restaurantId, cart, itemId, qty) {
  const existing = cart.findIndex(c => c.itemId === itemId);
  let newCart;
  if (existing >= 0) {
    newCart = cart.map((c, i) => i === existing ? { ...c, qty: c.qty + qty } : c);
  } else {
    newCart = [...cart, { itemId, qty }];
  }
  await sessionRepository.update(phone, restaurantId, { cart: newCart });
  return newCart;
}
