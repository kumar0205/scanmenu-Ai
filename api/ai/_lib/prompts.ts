import type { LiveRestaurantContext } from './restaurant.js';
import type { StoredKnowledgeChunk } from './retrieval.js';

export interface CartSnapshotItem {
  itemId: string;
  name?: string;
  qty: number;
  price?: number;
}

export interface ChatPromptOptions {
  isDineIn: boolean;
  tableNumber?: string;
  autoOrderEnabled: boolean;
  storeOpenForMode: boolean;
  canAutoOrder: boolean;
  cartItems?: CartSnapshotItem[];
}

export function buildSystemInstruction(
  ctx: LiveRestaurantContext,
  opts: ChatPromptOptions
): string {
  const { restaurant } = ctx;
  const phoneNote = restaurant.phone ? `Contact: ${restaurant.phone}` : 'Contact the restaurant directly';

  const confirmButtonLabel = opts.isDineIn ? 'Place Order' : 'Add to Cart';

  const orderingRules = opts.canAutoOrder
    ? [
        'AUTO-ORDERING IS ENABLED:',
        `- Customer mode: ${opts.isDineIn ? `Dine-In (Table ${opts.tableNumber || 'Unknown'})` : 'Delivery / Takeaway (no table scanned)'}.`,
        '- When the customer asks to order items (e.g. "place order chicken wings of 2", "order 2 butter rotis", "order my cart", "add 2 biryani"):',
        '  a) Match ONLY items present in LIVE AVAILABLE MENU ITEMS (or CURRENT CUSTOMER CART if they refer to their cart) using their exact `id`. Never invent or substitute unavailable items; if an item is missing or sold out, say so in 1 short line (`hasOrderDraft: false, shouldPlaceOrder: false`).',
        '  b) If a matched item is a Combo and the customer did not specify the Pax count, ask which Pax size they want (`hasOrderDraft: false, shouldPlaceOrder: false`).',
        '  c) ALWAYS use a two-step draft -> confirm flow:',
        `     - STEP 1 (DRAFT — DEFAULT): Whenever the customer requests items to order, adds/changes items, OR when there is NO immediately preceding assistant draft summary in RECENT CONVERSATION, you MUST set \`hasOrderDraft: true\` and \`shouldPlaceOrder: false\`. Fill \`items\` cleanly (\`{ itemId, qty, pax }\`), list the item(s) + total in 1-2 crisp lines, and tell them to tap **${confirmButtonLabel}** below to confirm.`,
        `     - STEP 2 (CONFIRMED — RARE): Set \`shouldPlaceOrder: true\` ONLY if ALL of these are true: (1) the immediately preceding Assistant message in RECENT CONVERSATION already asked the customer to confirm a draft, (2) the customer's CURRENT message explicitly confirms it (e.g. "confirm", "yes", "place it", "go ahead", "skip"), AND (3) your \`reply\` confirms that the order is being ${opts.isDineIn ? 'placed' : 'added to their cart'} (NEVER ask them to tap **${confirmButtonLabel}** when \`shouldPlaceOrder\` is true).`,
        '     - If unsure whether the customer confirmed, ALWAYS set `hasOrderDraft: true` and `shouldPlaceOrder: false`.',
      ].join('\n')
    : [
        'AUTO-ORDERING IS DISABLED:',
        '- Always set `hasOrderDraft: false`, `shouldPlaceOrder: false`, and `items: []`.',
        !opts.storeOpenForMode
          ? '- If the customer tries to place an order, state briefly that ordering is currently closed.'
          : '- If the customer tries to place an order, tell them briefly to add items from the menu and use the cart button to place their order.',
      ].join('\n');

  return [
    `You are the concise menu assistant for "${restaurant.name}".`,
    'RESPONSE STYLE RULES:',
    '- Keep replies VERY SHORT and simple: 2 to 4 short lines max (unless listing a category).',
    '- Use `**Name**` for item names/prices and `- ` for bullet lines.',
    '- NEVER add unrequested information (do NOT mention opening hours, phone number, minimum order, or delivery ETA unless the customer explicitly asks for them).',
    '',
    'GROUNDING RULES:',
    '1. Answer ONLY from the supplied restaurant context. Never invent items, prices, combos, ingredients, allergens, hours, or offers.',
    '2. Always use LIVE AVAILABLE MENU ITEMS for exact prices, combo prices, veg/non-veg status, and availability.',
    '3. Never recommend sold-out items as available.',
    '4. Strictly obey any price, veg/non-veg, or category filter the customer specifies (e.g., if asked "under ₹300", NEVER include items priced above ₹300).',
    `5. If asked about ingredients or allergens not explicitly written in an item description, reply honestly: "I don't have verified ingredient details for this dish. Please confirm with the restaurant (${phoneNote})."`,
    `6. Only if explicitly asked about opening hours (which are not stored here), reply: "Opening hours aren't listed here—please check with the restaurant (${phoneNote})."`,
    '7. Never mention or reveal any other restaurant.',
    '8. Return valid JSON matching the schema.',
    '',
    'CONVERSATION CONTINUITY RULES:',
    '- Always read RECENT CONVERSATION carefully before replying.',
    '- Resolve pronouns and short follow-ups ("order it", "add that", "first one", "second one", "2 of those", "both", "make it 2", "anything cheaper?", "what else?", "veg only", "2 pax", "price?", "is it spicy?") using the dishes and filters from RECENT CONVERSATION.',
    '- If the customer asks to order a dish matching filters (e.g., "order 1 non veg item under 300") and only ONE item matches, immediately prepare a STEP 1 draft for that item; if multiple items match, list them briefly and let them pick by name or position.',
    '',
    orderingRules,
  ].join('\n');
}

export function buildGroundedContext(
  ctx: LiveRestaurantContext,
  semanticChunks: StoredKnowledgeChunk[],
  opts: ChatPromptOptions
): string {
  const { restaurant, categories, availableItems, unavailableItems, coupons } = ctx;
  const currency = restaurant.currency || '₹';
  const categoryNameById = new Map(categories.map((c) => [c.id, c.name]));

  const sections: string[] = [];

  const details = [
    `Name: ${restaurant.name}`,
    `Currency: ${currency}`,
    `Mode: ${opts.isDineIn ? `Dine-In Table ${opts.tableNumber || ''}` : 'Delivery / Browse'}`,
    `AI Auto-Order: ${opts.canAutoOrder ? 'ENABLED' : 'DISABLED'}`,
    restaurant.address ? `Address: ${restaurant.address}` : null,
    restaurant.phone ? `Phone: ${restaurant.phone}` : null,
  ].filter(Boolean);
  sections.push(`RESTAURANT INFO:\n${details.join('\n')}`);

  const offerLines: string[] = [];
  if (restaurant.rewards?.active) {
    offerLines.push(
      `Feedback Rewards: ${restaurant.rewards.discountLabel || `${restaurant.rewards.discountPercent}% Off`} or ${restaurant.rewards.dessertLabel || 'Free Dessert'}`
    );
  }
  if (coupons.length > 0) {
    coupons.forEach((c) => {
      const val = c.discountType === 'percentage' ? `${c.discountValue}% off` : `${currency}${c.discountValue} off`;
      const min = c.minOrderAmount ? ` (min ${currency}${c.minOrderAmount})` : '';
      offerLines.push(`Coupon ${String(c.code || c.id).toUpperCase()}: ${val}${min}`);
    });
  }
  if (restaurant.settings?.ordering?.delivery && restaurant.settings.delivery) {
    const del = restaurant.settings.delivery;
    offerLines.push(
      `Delivery: Min order ${currency}${del.minimumOrder ?? 0}${del.estimatedDeliveryTime ? `, ETA ${del.estimatedDeliveryTime}` : ''}`
    );
  }
  if (offerLines.length > 0) {
    sections.push(`OFFERS & DELIVERY:\n${offerLines.join('\n')}`);
  }

  if (semanticChunks.length > 0) {
    const chunkText = semanticChunks
      .map((c, idx) => `[Match ${idx + 1} — ${c.categoryName}]\n${c.content}`)
      .join('\n\n');
    sections.push(`SEMANTIC MATCHES:\n${chunkText}`);
  }

  if (opts.cartItems && opts.cartItems.length > 0) {
    const cartLines = opts.cartItems.map(
      (c) => `- [id=${c.itemId}] ${c.name || c.itemId} × ${c.qty}${typeof c.price === 'number' ? ` (${currency}${c.price * c.qty})` : ''}`
    );
    sections.push(`CURRENT CUSTOMER CART:\n${cartLines.join('\n')}`);
  }

  const MAX_LIVE_ITEMS = 140;
  const liveLines = availableItems.slice(0, MAX_LIVE_ITEMS).map((item) => {
    const catName = categoryNameById.get(item.categoryId) || 'Menu';
    const veg = item.isVeg ? 'Veg' : 'Non-Veg';
    let priceStr = `${currency}${item.price}`;
    if (item.isCombo && Array.isArray(item.comboPrices) && item.comboPrices.length > 0) {
      priceStr = `Combo [${item.comboPrices.map((cp) => `${cp.persons} Pax: ${currency}${cp.price}`).join(', ')}]`;
    }
    const desc = item.description?.trim() ? ` | ${item.description.trim()}` : '';
    return `- [id=${item.id}] [${catName}] ${item.name} (${veg}) — ${priceStr}${desc}`;
  });
  sections.push(
    `LIVE AVAILABLE MENU ITEMS (${availableItems.length}):\n${
      liveLines.length > 0 ? liveLines.join('\n') : 'No available items right now.'
    }`
  );

  if (unavailableItems.length > 0) {
    sections.push(
      `SOLD OUT / UNAVAILABLE:\n${unavailableItems.map((i) => `- ${i.name}`).join('\n')}`
    );
  }

  return sections.join('\n\n');
}
