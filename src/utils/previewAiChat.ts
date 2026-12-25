import { previewStore } from '../lib/previewStore';
import { PREVIEW_COUPONS } from '../lib/previewData';
import type { AiChatRequest, AiChatResponse, AiOrderItem, AiOrderPayload } from './aiApi';
import type { MenuItem } from '../types';

const NUMBER_WORDS: Record<string, number> = {
  one: 1,
  a: 1,
  an: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
};

const CONFIRM_RE = /^(?:(?:yes|yeah|yep|yup|ok|okay|sure|please|confirm|place\s+it|place\s+order|go\s+ahead|proceed|do\s+it|skip)[,!. ]*){1,3}$/i;

function fmt(amount: number, currency: string): string {
  const clean = Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
  return `${currency}${clean}`;
}

function parseQtyBeforeMatch(lowerMsg: string, nameIndex: number): number {
  const before = lowerMsg.slice(0, nameIndex).trim();
  const numMatch = before.match(/(\d+)\s*[x×]?\s*$/);
  if (numMatch) {
    return Math.min(20, Math.max(1, parseInt(numMatch[1], 10)));
  }
  const wordMatch = before.match(/\b(one|two|three|four|five|six|a|an)\s*$/);
  if (wordMatch) {
    return NUMBER_WORDS[wordMatch[1]] ?? 1;
  }
  return 1;
}

function parseQtyAfterMatch(lowerMsg: string, afterIndex: number): number | null {
  const after = lowerMsg.slice(afterIndex).trim();
  const numMatch = after.match(/^(?:of|x|×)\s*(\d+)\b/);
  if (numMatch) return Math.min(20, Math.max(1, parseInt(numMatch[1], 10)));
  return null;
}

function parseRequestedPax(lowerMsg: string): number | null {
  const match = lowerMsg.match(/\b(\d+)\s*(?:pax|person|persons|people|serves?)\b/);
  if (match) return parseInt(match[1], 10);
  const forMatch = lowerMsg.match(/\bfor\s+(\d+|one|two|three|four|five|six)\b/);
  if (forMatch) {
    const raw = forMatch[1];
    return parseInt(raw, 10) || NUMBER_WORDS[raw] || null;
  }
  return null;
}

interface MatchedMenuItem {
  item: MenuItem;
  qty: number;
  pax?: number;
}

function findMentionedItems(
  lowerMsg: string,
  items: MenuItem[]
): MatchedMenuItem[] {
  const results: MatchedMenuItem[] = [];
  const usedIds = new Set<string>();
  const requestedPax = parseRequestedPax(lowerMsg);

  // 1. Exact substring match (longest names first)
  const sorted = [...items].sort((a, b) => b.name.length - a.name.length);
  for (const item of sorted) {
    const lowerName = item.name.toLowerCase();
    const idx = lowerMsg.indexOf(lowerName);
    if (idx !== -1 && !usedIds.has(item.id)) {
      usedIds.add(item.id);
      const qtyAfter = parseQtyAfterMatch(lowerMsg, idx + lowerName.length);
      results.push({
        item,
        qty: qtyAfter ?? parseQtyBeforeMatch(lowerMsg, idx),
        pax: requestedPax ?? undefined,
      });
    }
  }

  // 2. Dynamic keyword overlap match for shorthand phrases (e.g. "chicken biryani", "garlic naan")
  if (results.length === 0) {
    const stopwords = new Set([
      'order', 'place', 'add', 'buy', 'get', 'me', 'want', 'give', 'please', 'for', 'the',
      'and', 'with', 'of', 'my', 'cart', 'to', 'in', 'is', 'about', 'tell', 'what', 'price',
      'how', 'much', 'does', 'contain', 'have', 'any', 'one', 'two', 'three', 'four', 'five',
      'six', 'a', 'an', 'pax', 'person', 'persons', 'people',
    ]);
    const msgTokens = lowerMsg
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 3 && !stopwords.has(t));

    if (msgTokens.length > 0) {
      const scored = items
        .map((item) => {
          const nameTokens = item.name
            .toLowerCase()
            .replace(/[^a-z0-9\s]/g, ' ')
            .split(/\s+/)
            .filter((t) => t.length >= 3);
          const overlap = msgTokens.filter((t) => nameTokens.includes(t));
          const ratio = nameTokens.length > 0 ? overlap.length / nameTokens.length : 0;
          return { item, count: overlap.length, ratio, firstToken: overlap[0] };
        })
        .filter((s) => s.count >= 2 || (s.count === 1 && s.ratio >= 0.5))
        .sort((a, b) => b.count - a.count || b.ratio - a.ratio);

      if (scored.length > 0) {
        const best = scored[0];
        const idx = best.firstToken ? lowerMsg.indexOf(best.firstToken) : -1;
        results.push({
          item: best.item,
          qty: idx >= 0 ? parseQtyBeforeMatch(lowerMsg, idx) : 1,
          pax: requestedPax ?? undefined,
        });
      }
    }
  }

  return results;
}

function buildOrderPayload(
  type: AiOrderPayload['type'],
  matched: MatchedMenuItem[],
  categoryNameById: Map<string, string>,
  cgstPercent: number,
  sgstPercent: number
): AiOrderPayload {
  const orderItems: AiOrderItem[] = matched.map(({ item, qty, pax }) => {
    if (item.isCombo && item.comboPrices?.length) {
      const cp =
        (pax ? item.comboPrices.find((c) => c.persons === pax) : null) ||
        item.comboPrices[0];
      return {
        itemId: `${item.id}-combo-${cp.persons}p`,
        name: `${item.name} (${cp.persons} Person${cp.persons > 1 ? 's' : ''})`,
        price: cp.price,
        qty,
        isVeg: item.isVeg,
        categoryId: item.categoryId,
        categoryName: categoryNameById.get(item.categoryId) || '',
      };
    }
    return {
      itemId: item.id,
      name: item.name,
      price: item.price,
      qty,
      isVeg: item.isVeg,
      categoryId: item.categoryId,
      categoryName: categoryNameById.get(item.categoryId) || '',
    };
  });

  const subtotal = orderItems.reduce((sum, i) => sum + i.price * i.qty, 0);
  const taxes = Math.round(subtotal * ((cgstPercent + sgstPercent) / 100) * 100) / 100;
  const totalAmount = Math.round((subtotal + taxes) * 100) / 100;

  return {
    type,
    customerName: '',
    note: '',
    isParcel: false,
    items: orderItems,
    subtotal,
    taxes,
    totalAmount,
  };
}

function formatItemList(items: MenuItem[], currency: string, limit = 6): string {
  return items
    .slice(0, limit)
    .map((item) => {
      const tag = item.isVeg ? 'Veg' : 'Non-Veg';
      const priceText =
        item.isCombo && item.comboPrices?.length
          ? item.comboPrices.map((c) => `${c.persons} Pax: ${fmt(c.price, currency)}`).join(' | ')
          : fmt(item.price, currency);
      return `- **${item.name}** (${tag}) — **${priceText}**`;
    })
    .join('\n');
}

export function getPreviewAiChatReply(payload: AiChatRequest): AiChatResponse {
  const restaurant = previewStore.getRestaurant();
  const categories = previewStore.getCategories().filter((c) => c.isActive);
  const allItems = previewStore.getItems();
  const availableItems = allItems.filter((i) => i.isAvailable);
  const unavailableItems = allItems.filter((i) => !i.isAvailable);
  const currency = restaurant.currency || '₹';
  const categoryNameById = new Map(categories.map((c) => [c.id, c.name]));

  const cgstPercent = restaurant.tax?.cgstEnabled ? restaurant.tax.cgstPercent : 0;
  const sgstPercent = restaurant.tax?.sgstEnabled ? restaurant.tax.sgstPercent : 0;
  const storeOpenForMode = payload.isDineIn
    ? restaurant.settings?.ordering?.qr !== false
    : restaurant.settings?.ordering?.delivery !== false;
  const autoOrderEnabled = Boolean(restaurant.settings?.ai?.autoOrder);
  const canAutoOrder = autoOrderEnabled && storeOpenForMode;
  const orderType: AiOrderPayload['type'] = payload.isDineIn ? 'place_dinein_order' : 'add_to_cart';
  const confirmButtonLabel = payload.isDineIn ? 'Place Order' : 'Add to Cart';
  const phoneNote = restaurant.phone ? `Contact: ${restaurant.phone}` : 'Contact the restaurant directly';

  const msg = payload.message.trim();
  const lower = msg.toLowerCase();

  const makeResponse = (
    reply: string,
    orderPreview: AiOrderPayload | null = null,
    orderAction: AiOrderPayload | null = null
  ): AiChatResponse => ({
    reply,
    restaurantName: restaurant.name,
    indexed: Boolean(restaurant.aiIndexMeta?.lastIndexedAt),
    canAutoOrder,
    orderAction,
    orderPreview,
  });

  // 1. Honest ingredient / allergen guardrail (matches prompts.ts rule #5)
  if (/\b(allergen|allergy|allergic|nuts?|peanuts?|dairy|gluten|egg|shellfish|ingredients?|calories|nutrition)\b/.test(lower)) {
    return makeResponse(
      `I don't have verified ingredient details for this dish. Please confirm with the restaurant (${phoneNote}).`
    );
  }

  // 2. Honest opening hours check (matches prompts.ts rule #6)
  if (/\b(open|opening|close|closing|hours?|timing|timings)\b/.test(lower)) {
    return makeResponse(
      `Opening hours aren't listed here — please check with the restaurant (${phoneNote}).`
    );
  }

  // 3. Two-step confirmation for previous assistant draft (matches prompts.ts STEP 2)
  const lastModelTurn = [...(payload.history || [])].reverse().find((t) => t.role === 'model');
  if (
    canAutoOrder &&
    CONFIRM_RE.test(lower) &&
    lastModelTurn &&
    /confirm|place order|add to cart|prepared/i.test(lastModelTurn.text)
  ) {
    const recovered = findMentionedItems(lastModelTurn.text.toLowerCase(), availableItems);
    if (recovered.length > 0) {
      const actionPayload = buildOrderPayload(orderType, recovered, categoryNameById, cgstPercent, sgstPercent);
      const summary = actionPayload.items.map((i) => `**${i.qty}× ${i.name}**`).join(', ');
      return makeResponse(
        payload.isDineIn
          ? `Confirming and placing your order: ${summary}.`
          : `Adding verified items to your cart: ${summary}.`,
        null,
        actionPayload
      );
    }
  }

  // 4. Sold-out / unavailable check
  const mentionedSoldOut = findMentionedItems(lower, unavailableItems);
  const mentionedAvailable = findMentionedItems(lower, availableItems);
  const isOrderIntent = /\b(order|add|buy|get me|i want|give me|place)\b/.test(lower);

  if (mentionedSoldOut.length > 0 && mentionedAvailable.length === 0) {
    const soldNames = mentionedSoldOut.map((m) => `**${m.item.name}**`).join(', ');
    return makeResponse(
      `${soldNames} ${mentionedSoldOut.length === 1 ? 'is' : 'are'} currently sold out and unavailable.`
    );
  }

  // 5. Order my cart intent
  if (isOrderIntent && /\b(my cart|cart items|everything in cart)\b/.test(lower)) {
    if (!canAutoOrder) {
      return makeResponse(
        !storeOpenForMode
          ? 'Ordering is currently closed.'
          : 'Please open your cart button to review and place your order.'
      );
    }
    const cart = payload.cart || [];
    if (cart.length === 0) {
      return makeResponse('Your cart is empty right now. Add a dish from the menu or tell me what you would like to order.');
    }
    const matchedFromCart: MatchedMenuItem[] = cart
      .map((c): MatchedMenuItem | null => {
        const baseId = c.itemId.replace(/-combo-\d+p$/, '');
        const item = availableItems.find((i) => i.id === baseId);
        const paxMatch = c.itemId.match(/-combo-(\d+)p$/);
        return item ? { item, qty: c.qty, ...(paxMatch ? { pax: parseInt(paxMatch[1], 10) } : {}) } : null;
      })
      .filter((x): x is MatchedMenuItem => x !== null);

    if (matchedFromCart.length === 0) {
      return makeResponse('None of the items currently in your cart are available right now.');
    }
    const preview = buildOrderPayload(orderType, matchedFromCart, categoryNameById, cgstPercent, sgstPercent);
    const summary = preview.items.map((i) => `**${i.qty}× ${i.name}**`).join(', ');
    return makeResponse(
      `Prepared your cart (${summary}) — **${fmt(preview.totalAmount, currency)}**.\nTap **${confirmButtonLabel}** below to confirm.`,
      preview
    );
  }

  // 6. Cart status check
  if (/\b(my cart|in cart|cart total|what'?s in my cart)\b/.test(lower)) {
    const cart = payload.cart || [];
    if (cart.length === 0) {
      return makeResponse(
        'Your cart is empty right now. Tell me what you feel like eating (for example, "add 1 Paneer Tikka") to get started.'
      );
    }
    const subtotal = cart.reduce((sum, c) => sum + (c.price || 0) * c.qty, 0);
    const lines = cart
      .map((c) => `- **${c.qty}× ${c.name || 'Item'}** — ${fmt((c.price || 0) * c.qty, currency)}`)
      .join('\n');
    return makeResponse(`Here is what is in your cart:\n${lines}\n\nEstimated subtotal: **${fmt(subtotal, currency)}**`);
  }

  // 7. Order / Add to cart intent for mentioned menu items
  if (isOrderIntent && (mentionedAvailable.length > 0 || /\bveg starter\b/.test(lower))) {
    if (!canAutoOrder) {
      return makeResponse(
        !storeOpenForMode
          ? 'Ordering is currently closed right now.'
          : 'Auto-ordering is turned off in Settings. Add items from the menu and use the cart button to place your order.'
      );
    }

    let targets = mentionedAvailable;
    if (targets.length === 0 && /\bveg starter\b/.test(lower)) {
      const starter = availableItems.find(
        (i) => i.isVeg && (categoryNameById.get(i.categoryId) || '').toLowerCase().includes('starter')
      ) || availableItems.find((i) => i.isVeg);
      if (starter) targets = [{ item: starter, qty: 1 }];
    }

    if (targets.length > 0) {
      const comboMissingPax = targets.find((t) => t.item.isCombo && t.item.comboPrices?.length && !t.pax);
      if (comboMissingPax) {
        const sizes = comboMissingPax.item.comboPrices!
          .map((c) => `${c.persons} Pax (${fmt(c.price, currency)})`)
          .join(', ');
        return makeResponse(
          `**${comboMissingPax.item.name}** is a combo. Which size would you like: ${sizes}?`
        );
      }

      const preview = buildOrderPayload(orderType, targets, categoryNameById, cgstPercent, sgstPercent);
      const summary = preview.items.map((i) => `**${i.qty}× ${i.name}**`).join(', ');
      return makeResponse(
        `I prepared ${summary} (**${fmt(preview.totalAmount, currency)}**).\nTap **${confirmButtonLabel}** below to confirm.`,
        preview
      );
    }
  }

  // 8. Specific dish info question
  if (mentionedAvailable.length > 0 && !isOrderIntent) {
    const item = mentionedAvailable[0].item;
    const catName = categoryNameById.get(item.categoryId) || 'Menu';
    const comboText =
      item.isCombo && item.comboPrices?.length
        ? `\nCombo sizes: ${item.comboPrices.map((c) => `${c.persons} Pax (${fmt(c.price, currency)})`).join(', ')}.`
        : '';
    return makeResponse(
      `**${item.name}** (${item.isVeg ? 'Veg' : 'Non-Veg'}, ${catName}) is **${fmt(item.price, currency)}**.\n${item.description || 'Freshly prepared to order.'}${comboText}`
    );
  }

  // 9. Budget queries (e.g. "under 300")
  const budgetMatch = lower.match(/\b(?:under|below|less than|within|max)\s*₹?\s*(\d+)\b/);
  if (budgetMatch) {
    const maxPrice = parseInt(budgetMatch[1], 10);
    const wantsVeg = /\bveg\b/.test(lower) && !/\bnon[\s-]?veg\b/.test(lower);
    const wantsNonVeg = /\bnon[\s-]?veg\b/.test(lower);
    const matches = availableItems
      .filter((i) => i.price <= maxPrice && (!wantsVeg || i.isVeg) && (!wantsNonVeg || !i.isVeg))
      .sort((a, b) => b.price - a.price);
    if (matches.length === 0) {
      return makeResponse(`No available dishes found under **${fmt(maxPrice, currency)}**.`);
    }
    return makeResponse(
      `Available ${wantsVeg ? 'veg ' : wantsNonVeg ? 'non-veg ' : ''}options under **${fmt(maxPrice, currency)}**:\n${formatItemList(matches, currency, 8)}`
    );
  }

  // 10. Combos & offers
  if (/\b(combo|combos|offer|offers|deal|deals|coupon|coupons|discount|family pack)\b/.test(lower)) {
    const combos = availableItems.filter((i) => i.isCombo && i.comboPrices?.length);
    const comboLines = combos
      .map((i) => {
        const tiers = i.comboPrices!.map((c) => `${c.persons} Pax: **${fmt(c.price, currency)}**`).join(' | ');
        return `- **${i.name}** (${tiers})`;
      })
      .join('\n');
    const couponLines = PREVIEW_COUPONS.filter((c) => c.isActive)
      .map((c) => {
        const val = c.discountType === 'percentage' ? `${c.discountValue}% off` : `${fmt(c.discountValue, currency)} off`;
        return `- **${c.code.toUpperCase()}** — ${val} (min ${fmt(c.minOrderAmount, currency)})`;
      })
      .join('\n');
    const rewardLine = restaurant.rewards?.active
      ? `\nFeedback reward: **${restaurant.rewards.discountLabel}** or **${restaurant.rewards.dessertLabel}**.`
      : '';
    return makeResponse(
      `${comboLines ? `Available combos:\n${comboLines}\n\n` : ''}Active coupons:\n${couponLines}${rewardLine}`
    );
  }

  // 11. Dynamic category matching (supports owner-created/edited categories!)
  for (const cat of categories) {
    const catLower = cat.name.toLowerCase();
    const catWords = catLower.split(/\s+/).filter((w) => w.length >= 4);
    const matchedCat =
      lower.includes(catLower) ||
      catWords.some((w) => lower.includes(w.replace(/s$/, '')));
    if (matchedCat) {
      const catItems = availableItems.filter((i) => i.categoryId === cat.id);
      if (catItems.length > 0) {
        return makeResponse(`Available in **${cat.name}**:\n${formatItemList(catItems, currency, 6)}`);
      }
    }
  }

  // Common category synonyms
  const categoryAliases: Array<{ pattern: RegExp; match: string }> = [
    { pattern: /\b(appetizer|snack|snacks)\b/, match: 'starter' },
    { pattern: /\b(curry|curries|gravy)\b/, match: 'main' },
    { pattern: /\b(rice)\b/, match: 'biryani' },
    { pattern: /\b(naan|roti)\b/, match: 'bread' },
    { pattern: /\b(drink|drinks|lassi|juice|cooler)\b/, match: 'beverage' },
    { pattern: /\b(sweet|sweets|meetha)\b/, match: 'dessert' },
  ];
  for (const alias of categoryAliases) {
    if (alias.pattern.test(lower)) {
      const cat = categories.find((c) => c.name.toLowerCase().includes(alias.match));
      const catItems = cat ? availableItems.filter((i) => i.categoryId === cat.id) : [];
      if (catItems.length > 0 && cat) {
        return makeResponse(`Available in **${cat.name}**:\n${formatItemList(catItems, currency, 6)}`);
      }
    }
  }

  // 12. Veg / Non-Veg queries
  if (/\bnon[\s-]?veg\b/.test(lower) || /\bchicken\b/.test(lower)) {
    const nonVeg = availableItems.filter((i) => !i.isVeg);
    return makeResponse(
      nonVeg.length > 0
        ? `Available **Non-Veg** dishes:\n${formatItemList(nonVeg, currency, 6)}`
        : 'No non-veg dishes are currently available.'
    );
  }
  if (/\b(veg|vegetarian)\b/.test(lower)) {
    const veg = availableItems.filter((i) => i.isVeg);
    return makeResponse(
      veg.length > 0
        ? `Available **Vegetarian** dishes:\n${formatItemList(veg, currency, 6)}`
        : 'No vegetarian dishes are currently available.'
    );
  }

  // 13. Spicy / Popular / Recommendations (strictly from live availableItems)
  if (/\b(spicy|hot)\b/.test(lower)) {
    const spicy = availableItems.filter((i) =>
      `${i.name} ${i.description}`.toLowerCase().match(/spic|chill|pepper|tikka|65|biryani/)
    );
    return makeResponse(
      spicy.length > 0
        ? `Spicier picks from the live menu:\n${formatItemList(spicy, currency, 5)}`
        : `Here are available dishes to choose from:\n${formatItemList(availableItems, currency, 5)}`
    );
  }

  if (/\b(recommend|popular|best|signature|must try|special|famous|menu)\b/.test(lower)) {
    return makeResponse(
      availableItems.length > 0
        ? `Popular live dishes at **${restaurant.name}**:\n${formatItemList(availableItems, currency, 5)}`
        : 'No available items are currently listed.'
    );
  }

  // 14. Delivery / Contact / Location
  if (/\b(delivery|deliver|fee|time|eta|address|location|phone|contact|where)\b/.test(lower)) {
    const deliveryFee = restaurant.settings?.fees?.deliveryFee ?? 30;
    const minOrder = restaurant.settings?.delivery?.minimumOrder ?? 150;
    const eta = restaurant.settings?.delivery?.estimatedDeliveryTime || '25-35 mins';
    return makeResponse(
      `**${restaurant.name}**\n- Address: ${restaurant.address}\n- Phone: ${restaurant.phone}\n- Delivery: **${eta}**, min order **${fmt(minOrder, currency)}**, base fee **${fmt(deliveryFee, currency)}**`
    );
  }

  // 15. Default help reply
  const orderHint = canAutoOrder
    ? `\n- Order directly (try **"order 1 ${availableItems[0]?.name || 'Paneer Tikka'}"**)`
    : '';
  return makeResponse(
    `Hi! I'm the **${restaurant.name}** Menu Assistant.\nI can help you:\n- Find **veg**, **non-veg**, **spicy**, or **under ${fmt(300, currency)}** dishes\n- Browse live categories (${categories.slice(0, 4).map((c) => c.name).join(', ')})\n- Check **combos & offers**${orderHint}`
  );
}
