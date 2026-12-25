/**
 * ScanMenu WhatsApp Conversation Engine — Vercel-compatible port.
 *
 * This is a self-contained port of server/src/controllers/conversationController.js
 * using Vercel-safe imports (no file I/O, no dotenv, no Express-specific modules).
 *
 * The conversation flow is IDENTICAL to the Express server implementation:
 * WELCOME → CATEGORY → ITEM → QUANTITY → CART → DELIVERY_PLACE →
 * ADDRESS → PAYMENT → CONFIRM → TRACKING
 *
 * Step handlers return Meta API-shaped message objects.
 * The calling Vercel function converts them to plain text for Twilio.
 */
import { ConversationStep, SESSION_TTL_MS, MAX_LIST_ROWS } from './enums.js';
import {
  loadSession, updateSession,
} from './session.js';
import {
  getRestaurant,
  getCategories, getItemsByCategory, getItemById, getItemsByIds, searchItems,
  createOrder,  getOrder,
  upsertCustomer, getCustomer, recordCustomerOrder,
} from './firestore.js';
import { log, logError } from './logger.js';

// ── Validators (inline — no cross-package import) ───────────────────────────

function isValidQty(v)     { const n = parseInt(v, 10); return Number.isInteger(n) && n >= 1 && n <= 20; }
function isValidAddress(v) { return typeof v === 'string' && v.trim().length >= 5; }
function isSearchQuery(v)  { return typeof v === 'string' && isNaN(parseInt(v, 10)) && v.trim().length >= 2; }

// ── Formatters ───────────────────────────────────────────────────────────────

function formatCurrency(amount, currency = '₹') { return `${currency}${Math.round(amount)}`; }

function formatCartLines(items, currency = '₹') {
  return items.map(i => `• ${i.qty}× ${i.name} — ${formatCurrency(i.price * i.qty, currency)}`).join('\n');
}

function toISTDateString(d) {
  const ist = new Date(d.getTime() + 330 * 60000);
  return ist.toISOString().split('T')[0];
}

// ── Cart helpers ──────────────────────────────────────────────────────────────

async function resolveCart(restaurantId, cart) {
  if (!cart || cart.length === 0) return [];
  const itemIds = cart.map(c => c.itemId);
  const itemMap = await getItemsByIds(restaurantId, itemIds);
  const result  = [];
  for (const c of cart) {
    const item = itemMap.get(c.itemId);
    if (!item || !item.isAvailable) return null;
    result.push({ id: item.id, name: item.name, price: item.price, qty: c.qty, isVeg: item.isVeg ?? false, categoryId: item.categoryId ?? '' });
  }
  return result;
}

function computeSubtotal(items) { return items.reduce((s, i) => s + i.price * i.qty, 0); }

function addToCart(cart, itemId, qty) {
  const idx = cart.findIndex(c => c.itemId === itemId);
  if (idx >= 0) return cart.map((c, i) => i === idx ? { ...c, qty: c.qty + qty } : c);
  return [...cart, { itemId, qty }];
}

// ── Step message builders ─────────────────────────────────────────────────────

function welcomeMsg(restaurant) {
  return {
    type: 'interactive',
    interactive: {
      type: 'button',
      body: { text: `👋 Welcome to *${restaurant.name}*!\n\nHow can we help you today?` },
      action: {
        buttons: [
          { type: 'reply', reply: { id: 'action_menu',    title: '🍕 View Menu'   } },
          { type: 'reply', reply: { id: 'action_track',   title: '📦 Track Order' } },
          { type: 'reply', reply: { id: 'action_contact', title: '📞 Contact'      } },
        ],
      },
    },
  };
}

function resumeMsg(cartLen) {
  return {
    type: 'interactive',
    interactive: {
      type: 'button',
      body: { text: `👋 Welcome back!\n\nYou have an incomplete order with ${cartLen} item(s). Continue?` },
      action: {
        buttons: [
          { type: 'reply', reply: { id: 'resume_yes',   title: '✅ Continue Order' } },
          { type: 'reply', reply: { id: 'resume_fresh', title: '🔄 Start Fresh'    } },
        ],
      },
    },
  };
}

async function categoryMsg(restaurantId, restaurant) {
  const categories = await getCategories(restaurantId);
  if (categories.length === 0) {
    return { type: 'text', text: { body: '😔 The menu is currently empty. Please try again later.' } };
  }
  const rows = categories.slice(0, MAX_LIST_ROWS).map(c => ({ id: `cat_${c.id}`, title: c.name.slice(0, 24), description: '' }));
  return {
    type: 'interactive',
    interactive: {
      type: 'list',
      body: { text: `🍽️ *${restaurant.name} Menu*\n\nChoose a category:` },
      action: { button: 'Browse Categories', sections: [{ title: 'Categories', rows }] },
    },
  };
}

async function itemMsg(restaurantId, categoryId, categoryName) {
  const items = await getItemsByCategory(restaurantId, categoryId);
  if (items.length === 0) {
    return { type: 'text', text: { body: '😔 No items available in this category.' } };
  }
  const currency = '₹';
  const rows = items.slice(0, MAX_LIST_ROWS).map(i => ({
    id:          `item_${i.id}`,
    title:       i.name.slice(0, 24),
    description: `${formatCurrency(i.price, currency)}${i.isVeg ? ' 🟢' : ' 🔴'}`.slice(0, 72),
  }));
  return {
    type: 'interactive',
    interactive: {
      type: 'list',
      body: { text: `🍴 *${categoryName || 'Menu'}*\n\nChoose an item:` },
      action: { button: 'View Items', sections: [{ title: 'Items', rows }] },
    },
  };
}

async function quantityMsg(restaurantId, itemId, currency = '₹') {
  const item = await getItemById(restaurantId, itemId);
  if (!item || !item.isAvailable) {
    return { type: 'text', text: { body: '😔 This item is no longer available.' } };
  }
  return {
    type: 'text',
    text: {
      body: `*${item.name}*\n${item.isVeg ? '🟢 Veg' : '🔴 Non-Veg'} · ${formatCurrency(item.price, currency)}\n\n` +
            (item.description ? `${item.description}\n\n` : '') +
            `How many would you like? Reply with a number (1–20).`,
    },
  };
}

async function cartMsg(restaurantId, cart, currency = '₹') {
  const resolved = await resolveCart(restaurantId, cart);
  if (!resolved || resolved.length === 0) {
    return { type: 'text', text: { body: "🛒 Your cart is empty. Let's browse the menu!" } };
  }
  const subtotal = computeSubtotal(resolved);
  return {
    type: 'interactive',
    interactive: {
      type: 'button',
      body: {
        text: `🛒 *Your Cart*\n─────────────────\n${formatCartLines(resolved, currency)}\n─────────────────\nSubtotal: *${formatCurrency(subtotal, currency)}*`,
      },
      action: {
        buttons: [
          { type: 'reply', reply: { id: 'cart_add_more', title: '➕ Add More'   } },
          { type: 'reply', reply: { id: 'cart_checkout', title: '🛍️ Checkout' } },
        ],
      },
    },
  };
}

function deliveryPlaceMsg(restaurant, currency = '₹') {
  const places = restaurant.settings?.delivery?.places ?? restaurant.deliveryPlaces ?? [];
  if (!places || places.length === 0) {
    return {
      type: 'text',
      text: { body: '📍 Please type your *full delivery address*:\n\nInclude house number, street, area, and any landmark.' },
    };
  }
  const rows = places.slice(0, 10).map((p, i) => ({
    id:          `place_${i}_${(p.name ?? '').replace(/\s+/g, '_')}`,
    title:       (p.name ?? `Zone ${i + 1}`).slice(0, 24),
    description: `Delivery fee: ${formatCurrency(p.fee ?? p.deliveryFee ?? 0, currency)}`.slice(0, 72),
  }));
  return {
    type: 'interactive',
    interactive: {
      type: 'list',
      body: { text: '📍 *Select your delivery location:*' },
      action: { button: 'Choose Location', sections: [{ title: 'Delivery Zones', rows }] },
    },
  };
}

function addressMsg() {
  return {
    type: 'text',
    text: { body: '📍 Please type your *full delivery address*:\n\n• House No / Building\n• Street / Area\n• Landmark (optional)' },
  };
}

function paymentMsg() {
  return {
    type: 'interactive',
    interactive: {
      type: 'button',
      body: { text: '💳 *Choose your payment method:*' },
      action: {
        buttons: [
          { type: 'reply', reply: { id: 'pay_cash', title: '💵 Cash on Delivery' } },
          { type: 'reply', reply: { id: 'pay_upi',  title: '📱 UPI (on delivery)' } },
        ],
      },
    },
  };
}

async function confirmMsg(session, restaurant) {
  const currency     = restaurant.currency ?? '₹';
  const resolved     = await resolveCart(session.restaurantId, session.cart);
  if (!resolved || resolved.length === 0) {
    return { type: 'text', text: { body: "🛒 Your cart is empty. Let's browse the menu first!" } };
  }
  const subtotal    = computeSubtotal(resolved);
  const deliveryFee = session.deliveryFee ?? 0;
  const total       = subtotal + deliveryFee;
  const eta         = restaurant.settings?.delivery?.estimatedTime ?? '30-45 mins';
  const payLabel    = session.paymentMethod === 'upi' ? '📱 UPI (pay on delivery)' : '💵 Cash on Delivery';
  const addrLine    = [session.selectedPlace, session.deliveryAddress].filter(Boolean).join(', ');

  const text =
    `📋 *Order Summary*\n─────────────────\n` +
    `${formatCartLines(resolved, currency)}\n─────────────────\n` +
    `Subtotal:    ${formatCurrency(subtotal, currency)}\n` +
    `Delivery:    ${formatCurrency(deliveryFee, currency)}\n` +
    `*Total:      ${formatCurrency(total, currency)}*\n─────────────────\n` +
    `📍 ${addrLine}\n${payLabel}\n⏱️ ${eta}\n\nConfirm your order?`;

  return {
    type: 'interactive',
    interactive: {
      type: 'button',
      body: { text },
      action: {
        buttons: [
          { type: 'reply', reply: { id: 'confirm_yes', title: '✅ Confirm Order' } },
          { type: 'reply', reply: { id: 'confirm_no',  title: '❌ Cancel'         } },
        ],
      },
    },
  };
}

function trackingMsg(order, currency = '₹') {
  const statusEmoji = { pending: '⏳', accepted: '✅', preparing: '👨‍🍳', ready: '🍽️', out_for_delivery: '🚴', delivered: '🎉', cancelled: '❌' };
  const statusLabel = { pending: 'Pending', accepted: 'Accepted', preparing: 'Preparing', ready: 'Ready', out_for_delivery: 'Out for Delivery', delivered: 'Delivered', cancelled: 'Cancelled' };
  const pipeline    = ['pending', 'accepted', 'preparing', 'ready', 'out_for_delivery', 'delivered'];
  const curIdx      = pipeline.indexOf(order.status);
  const steps       = pipeline.map((s, i) => `${i < curIdx ? '✅' : i === curIdx ? statusEmoji[s] + ' ←' : '◻️'} ${statusLabel[s]}`).join('\n');
  const itemLines   = (order.items ?? []).map(i => `• ${i.qty}× ${i.name}`).join('\n');

  const text =
    `📦 *Order #${order.dailyOrderId || order.id?.slice(-6)}*\n─────────────────\n${steps}\n` +
    (itemLines ? `\n🛒 *Items:*\n${itemLines}\n` : '') +
    `─────────────────\n💰 Total: ${formatCurrency(order.totalAmount, currency)}`;

  return {
    type: 'interactive',
    interactive: {
      type: 'button',
      body: { text },
      action: {
        buttons: [
          { type: 'reply', reply: { id: 'track_reorder', title: '🔄 Order Again' } },
          { type: 'reply', reply: { id: 'track_menu',    title: '🍕 View Menu'   } },
        ],
      },
    },
  };
}

function noOrderMsg(restaurant) {
  return {
    type: 'interactive',
    interactive: {
      type: 'button',
      body: { text: `📦 No active order found.\n\nOrder at *${restaurant.name}*?` },
      action: {
        buttons: [
          { type: 'reply', reply: { id: 'action_menu',  title: '🍕 View Menu'   } },
          { type: 'reply', reply: { id: 'action_track', title: '📦 Check Again' } },
        ],
      },
    },
  };
}

async function searchMsg(restaurantId, term, currency = '₹') {
  const items = await searchItems(restaurantId, term.trim());
  if (items.length === 0) {
    return {
      type: 'interactive',
      interactive: {
        type: 'button',
        body: { text: `🔍 No items found for "*${term}*".\n\nBrowse the menu instead?` },
        action: { buttons: [{ type: 'reply', reply: { id: 'action_menu', title: '🍕 Browse Menu' } }] },
      },
    };
  }
  const rows = items.map(i => ({
    id:          `item_${i.id}`,
    title:       i.name.slice(0, 24),
    description: `${formatCurrency(i.price, currency)}${i.isVeg ? ' 🟢' : ' 🔴'}`.slice(0, 72),
  }));
  return {
    type: 'interactive',
    interactive: {
      type: 'list',
      body: { text: `🔍 *Results for "${term}":*` },
      action: { button: 'Select Item', sections: [{ title: 'Matching Items', rows }] },
    },
  };
}

function contactMsg(restaurant) {
  const phone    = restaurant.phone ?? restaurant.contactPhone ?? '';
  const address  = restaurant.address ?? '';
  const website  = restaurant.website ?? '';
  const hours    = restaurant.hours ?? restaurant.openingHours ?? '';
  const mapsLink = address ? `https://maps.google.com/?q=${encodeURIComponent(address)}` : '';
  let body = `📞 *${restaurant.name}*\n\n`;
  if (phone)    body += `📱 Phone: ${phone}\n`;
  if (address)  body += `📍 Address: ${address}\n`;
  if (hours)    body += `🕐 Hours: ${hours}\n`;
  if (website)  body += `🌐 ${website}\n`;
  if (mapsLink) body += `🗺️ ${mapsLink}`;
  return { type: 'text', text: { body: body.trim() } };
}

// ── Main entry point ──────────────────────────────────────────────────────────

/**
 * Public entry point.
 * 1. Resolves numbered text replies ("1", "2", "3") → button/list IDs
 *    using the last message stored in the session.
 * 2. Delegates to _processMessage for the full conversation logic.
 * 3. Stores the reply message as lastMsg in the session so the next
 *    numbered reply can be resolved correctly.
 */
export async function handleMessage({ phone, restaurantId, input: rawInput, inputType: rawInputType, profileName }) {
  // Load session early to get lastMsg for number resolution
  // (handleMessage / loadSession will load again — acceptable for sandbox testing)
  let lastMsg = null;
  try {
    const { session: earlySession } = await loadSession(phone, restaurantId);
    lastMsg = earlySession.lastMsg ?? null;
  } catch (_) { /* non-critical — fall back to raw input */ }

  // Map "1", "2", "3" → button/list IDs based on last message sent
  const { input, inputType } = resolveNumberedInput(rawInput, rawInputType, lastMsg);

  // Run the conversation engine
  const replyMsg = await _processMessage({ phone, restaurantId, input, inputType, profileName });

  // Store replyMsg in session so next turn can resolve numbered replies
  try {
    await updateSession(phone, restaurantId, { lastMsg: replyMsg });
  } catch (_) { /* non-critical */ }

  return replyMsg;
}

async function _processMessage({ phone, restaurantId, input, inputType, profileName }) {
  const restaurant = await getRestaurant(restaurantId);
  if (!restaurant) throw new Error(`Restaurant ${restaurantId} not found`);

  const { session } = await loadSession(phone, restaurantId);
  const currency    = restaurant.currency ?? '₹';

  // Save profile name if new
  if (profileName && !session.customerName) {
    await updateSession(phone, restaurantId, { customerName: profileName });
    await upsertCustomer(phone, { name: profileName });
    session.customerName = profileName;
  }

  log('incoming', { phone, restaurantId, step: session.currentStep, inputType, input: input?.slice(0, 80) });

  // ── Global triggers ────────────────────────────────────────────────────────
  const lower = (input ?? '').toLowerCase().trim();
  if (['hi', 'hello', 'hey', 'start', 'menu', 'hlo', 'hai'].includes(lower)) {
    await updateSession(phone, restaurantId, { currentStep: ConversationStep.WELCOME });
    return welcomeMsg(restaurant);
  }

  const step = session.currentStep ?? ConversationStep.WELCOME;

  // ── RESUME ─────────────────────────────────────────────────────────────────
  if (step === ConversationStep.RESUME) {
    if (input === 'resume_fresh') {
      await updateSession(phone, restaurantId, { currentStep: ConversationStep.WELCOME, cart: [] });
      return welcomeMsg(restaurant);
    }
    // resume_yes or any other input → go to cart
    await updateSession(phone, restaurantId, { currentStep: ConversationStep.CART });
    return cartMsg(restaurantId, session.cart, currency);
  }

  // ── WELCOME ────────────────────────────────────────────────────────────────
  if (step === ConversationStep.WELCOME) {
    if (input === 'action_menu') {
      await updateSession(phone, restaurantId, { currentStep: ConversationStep.CATEGORY });
      return categoryMsg(restaurantId, restaurant);
    }
    if (input === 'action_track') {
      if (session.activeOrderId) {
        const order = await getOrder(restaurantId, session.activeOrderId);
        if (order) return trackingMsg(order, currency);
      }
      return noOrderMsg(restaurant);
    }
    if (input === 'action_contact') return contactMsg(restaurant);
    return welcomeMsg(restaurant);
  }

  // ── CATEGORY ───────────────────────────────────────────────────────────────
  if (step === ConversationStep.CATEGORY) {
    if (inputType === 'list_reply' && input.startsWith('cat_')) {
      const catId  = input.replace('cat_', '');
      const cats   = await getCategories(restaurantId);
      const cat    = cats.find(c => c.id === catId);
      await updateSession(phone, restaurantId, {
        currentStep:         ConversationStep.ITEM,
        selectedCategoryId:  catId,
        selectedCategoryName: cat?.name ?? '',
      });
      return itemMsg(restaurantId, catId, cat?.name ?? '');
    }
    if (isSearchQuery(input)) {
      const msg = await searchMsg(restaurantId, input, currency);
      if (msg.type === 'interactive' && msg.interactive?.type === 'list') {
        await updateSession(phone, restaurantId, { currentStep: ConversationStep.ITEM, selectedCategoryId: null });
      }
      return msg;
    }
    return categoryMsg(restaurantId, restaurant);
  }

  // ── ITEM ───────────────────────────────────────────────────────────────────
  if (step === ConversationStep.ITEM) {
    if (inputType === 'list_reply' && input.startsWith('item_')) {
      const itemId = input.replace('item_', '');
      await updateSession(phone, restaurantId, { currentStep: ConversationStep.QUANTITY, selectedItemId: itemId });
      return quantityMsg(restaurantId, itemId, currency);
    }
    if (isSearchQuery(input)) {
      const msg = await searchMsg(restaurantId, input, currency);
      return msg;
    }
    return itemMsg(restaurantId, session.selectedCategoryId, session.selectedCategoryName);
  }

  // ── QUANTITY ───────────────────────────────────────────────────────────────
  if (step === ConversationStep.QUANTITY) {
    if (!isValidQty(input)) {
      return { type: 'text', text: { body: '⚠️ Please reply with a number between 1 and 20.' } };
    }
    const qty     = parseInt(input, 10);
    const newCart = addToCart(session.cart ?? [], session.selectedItemId, qty);
    await updateSession(phone, restaurantId, { currentStep: ConversationStep.CART, cart: newCart });
    return cartMsg(restaurantId, newCart, currency);
  }

  // ── CART ───────────────────────────────────────────────────────────────────
  if (step === ConversationStep.CART) {
    if (input === 'cart_add_more') {
      await updateSession(phone, restaurantId, { currentStep: ConversationStep.CATEGORY });
      return categoryMsg(restaurantId, restaurant);
    }
    if (input === 'cart_checkout') {
      const places = restaurant.settings?.delivery?.places ?? restaurant.deliveryPlaces ?? [];
      if (places && places.length > 0) {
        await updateSession(phone, restaurantId, { currentStep: ConversationStep.DELIVERY_PLACE });
        return deliveryPlaceMsg(restaurant, currency);
      }
      await updateSession(phone, restaurantId, { currentStep: ConversationStep.ADDRESS });
      return addressMsg();
    }
    return cartMsg(restaurantId, session.cart, currency);
  }

  // ── DELIVERY_PLACE ─────────────────────────────────────────────────────────
  if (step === ConversationStep.DELIVERY_PLACE) {
    if (inputType === 'list_reply' && input.startsWith('place_')) {
      const parts  = input.split('_');
      const index  = parseInt(parts[1], 10);
      const places = restaurant.settings?.delivery?.places ?? restaurant.deliveryPlaces ?? [];
      const place  = places[index];
      if (place) {
        // Guard: place.name may be undefined if the Firestore zone doc uses a
        // different field. Fallback to 'Zone N' so we never write undefined.
        const placeName = place.name ?? place.zoneName ?? place.area ?? `Zone ${index + 1}`;
        const fee       = Number(place.fee ?? place.deliveryFee ?? place.charge ?? 0);
        await updateSession(phone, restaurantId, {
          currentStep:   ConversationStep.ADDRESS,
          selectedPlace: placeName,
          deliveryFee:   fee,
        });
        return addressMsg();
      }
    }
    return deliveryPlaceMsg(restaurant, currency);
  }

  // ── ADDRESS ────────────────────────────────────────────────────────────────
  if (step === ConversationStep.ADDRESS) {
    if (!isValidAddress(input)) {
      return { type: 'text', text: { body: '⚠️ Please enter a valid address (at least 5 characters).' } };
    }
    await updateSession(phone, restaurantId, { currentStep: ConversationStep.PAYMENT, deliveryAddress: input.trim() });
    return paymentMsg();
  }

  // ── PAYMENT ────────────────────────────────────────────────────────────────
  if (step === ConversationStep.PAYMENT) {
    const method = input === 'pay_upi' ? 'upi' : 'cash';
    await updateSession(phone, restaurantId, { currentStep: ConversationStep.CONFIRM, paymentMethod: method });
    return confirmMsg({ ...session, paymentMethod: method }, restaurant);
  }

  // ── CONFIRM ────────────────────────────────────────────────────────────────
  if (step === ConversationStep.CONFIRM) {
    if (input === 'confirm_no') {
      await updateSession(phone, restaurantId, { currentStep: ConversationStep.WELCOME });
      return welcomeMsg(restaurant);
    }
    if (input === 'confirm_yes') {
      return placeOrderFlow(phone, restaurantId, session, restaurant);
    }
    return confirmMsg(session, restaurant);
  }

  // ── TRACKING ───────────────────────────────────────────────────────────────
  if (step === ConversationStep.TRACKING) {
    if (input === 'track_reorder') {
      const customer = await getCustomer(phone);
      if (customer?.recentOrders?.length) {
        const cart = customer.recentOrders[0].items;
        await updateSession(phone, restaurantId, { currentStep: ConversationStep.CART, cart });
        return cartMsg(restaurantId, cart, currency);
      }
      await updateSession(phone, restaurantId, { currentStep: ConversationStep.CATEGORY });
      return categoryMsg(restaurantId, restaurant);
    }
    if (input === 'track_menu' || input === 'action_menu') {
      await updateSession(phone, restaurantId, { currentStep: ConversationStep.CATEGORY });
      return categoryMsg(restaurantId, restaurant);
    }
    if (input === 'action_contact') return contactMsg(restaurant);
    if (session.activeOrderId) {
      const order = await getOrder(restaurantId, session.activeOrderId);
      if (order) return trackingMsg(order, currency);
    }
    return noOrderMsg(restaurant);
  }

  // ── Fallback ───────────────────────────────────────────────────────────────
  await updateSession(phone, restaurantId, { currentStep: ConversationStep.WELCOME });
  return welcomeMsg(restaurant);
}

// ── Number → button ID resolution ───────────────────────────────────────────

/**
 * Map a plain-text number ("1", "2", "3") back to a button or list-row ID
 * using the IDs from the last message the bot sent.
 * Non-numeric input is passed through unchanged.
 */
function resolveNumberedInput(rawInput, rawInputType, lastMsg) {
  const trimmed = (rawInput ?? '').trim();

  // Already a structured reply — pass through
  if (rawInputType === 'button_reply' || rawInputType === 'list_reply') {
    return { input: trimmed, inputType: rawInputType };
  }

  // If lastMsg has interactive options, try mapping the number
  if (lastMsg?.type === 'interactive') {
    const n = parseInt(trimmed, 10);
    if (!isNaN(n) && n > 0) {
      const ids = extractMsgIds(lastMsg);
      if (ids[n - 1]) {
        const resolvedType = lastMsg.interactive?.type === 'button' ? 'button_reply' : 'list_reply';
        return { input: ids[n - 1], inputType: resolvedType };
      }
    }
  }

  return { input: trimmed, inputType: 'text' };
}

/** Extract all button/list-row IDs from a Meta-shaped interactive message. */
function extractMsgIds(msg) {
  const interactive = msg?.interactive;
  if (!interactive) return [];
  if (interactive.type === 'button') {
    return (interactive.action?.buttons ?? []).map(b => b.reply?.id ?? '');
  }
  if (interactive.type === 'list') {
    return (interactive.action?.sections ?? [])
      .flatMap(s => (s.rows ?? []).map(r => r.id ?? ''));
  }
  return [];
}

// ── Order placement ────────────────────────────────────────────────────────────

async function placeOrderFlow(phone, restaurantId, session, restaurant) {
  const resolved = await resolveCart(restaurantId, session.cart);
  if (!resolved || resolved.length === 0) {
    await updateSession(phone, restaurantId, { currentStep: ConversationStep.CATEGORY });
    return { type: 'text', text: { body: '😔 Some items are no longer available. Please rebuild your cart.' } };
  }

  const subtotal = computeSubtotal(resolved);
  const total    = subtotal + (session.deliveryFee ?? 0);

  const { orderId, dailyOrderId } = await createOrder({ session, restaurant, resolvedItems: resolved, subtotal, total });

  // Record in customer profile
  await recordCustomerOrder(phone, {
    orderId,
    restaurantId,
    items: session.cart,
    total,
    date:  toISTDateString(new Date()),
  });

  // Update session
  await updateSession(phone, restaurantId, { currentStep: ConversationStep.TRACKING, activeOrderId: orderId, cart: [] });

  return {
    type: 'text',
    text: {
      body: `🎉 *Order Placed!*\n\nOrder *#${dailyOrderId}* has been received.\n\nWe'll notify you as it progresses. Reply *MENU* anytime to reorder.`,
    },
  };
}
