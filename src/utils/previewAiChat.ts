import { previewStore } from '../lib/previewStore';
import { PREVIEW_COUPONS } from '../lib/previewData';
import type { AiChatHistoryTurn, AiChatRequest, AiChatResponse, AiOrderItem, AiOrderPayload } from './aiApi';
import type { MenuItem } from '../types';

const NUMBER_WORDS: Record<string, number> = {
  one: 1,
  single: 1,
  a: 1,
  an: 1,
  two: 2,
  couple: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};

const ORDINAL_MAP: Record<string, number> = {
  first: 0,
  '1st': 0,
  one: 0,
  top: 0,
  second: 1,
  '2nd': 1,
  third: 2,
  '3rd': 2,
  fourth: 3,
  '4th': 3,
  fifth: 4,
  '5th': 4,
};

const CONFIRM_RE =
  /^(?:(?:yes|yeah|yep|yup|ya|ok|okay|k|sure|please|confirm|confirmed|place\s+it|place\s+order|place\s+the\s+order|go\s+ahead|proceed|do\s+it|send\s+it|skip|done|finalize|submit)[,!. ]*){1,3}$/i;

const CANCEL_RE =
  /^(?:(?:no|nope|nah|cancel|cancel\s+it|stop|never\s*mind|nevermind|forget\s+it|don'?t\s+order|leave\s+it|skip\s+order)[,!. ]*){1,3}$/i;

const ORDER_INTENT_RE =
  /\b(order|place|add|buy|get\s+me|give\s+me|i\s+want|i'?d\s+like|i'?ll\s+(?:take|have|get)|can\s+i\s+(?:get|have|order)|bring\s+me|send\s+me|book|take\s+it|take\s+that|make\s+it|put\s+in\s+cart|add\s+to\s+cart)\b/i;

const PRONOUN_REF_RE =
  /\b(it|that|this|them|those|same|one|first|1st|second|2nd|third|3rd|fourth|4th|fifth|5th|last|both|all|above|previous|cheapest|cheaper|expensive|costliest|recommended)\b/i;

const GREETING_RE =
  /^(?:hi+|hello+|hey+|helo|namaste|good\s*(?:morning|afternoon|evening)|yo|hii+)[\s!.,]*$/i;

const THANKS_RE =
  /^(?:thanks?|thank\s*you|thx|ty|tysm|appreciate\s+it|great|awesome|cool|nice|got\s+it|sounds\s+good)[\s!.,]*$/i;

function fmt(amount: number, currency: string): string {
  const clean = Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
  return `${currency}${clean}`;
}

function parseLeadingQty(lowerMsg: string): number | null {
  const explicit =
    lowerMsg.match(/\b(?:order|add|want|get|give|make\s+it|change\s+(?:qty|quantity)\s+to|qty|quantity|set\s+to|take|have|bring)\s+(?:me\s+)?(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b/) ||
    lowerMsg.match(/^\s*(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s*(?:x|×|of|more|pcs?|plates?|nos?)?\b/);
  if (!explicit) return null;
  const raw = explicit[1];
  const parsed = /^\d+$/.test(raw) ? parseInt(raw, 10) : NUMBER_WORDS[raw];
  if (!parsed || parsed < 1) return null;
  return Math.min(20, parsed);
}

function parseQtyBeforeMatch(lowerMsg: string, nameIndex: number): number {
  const before = lowerMsg.slice(0, nameIndex).trim();
  const numMatch = before.match(/(\d+)\s*[x×]?\s*$/);
  if (numMatch) {
    return Math.min(20, Math.max(1, parseInt(numMatch[1], 10)));
  }
  const wordMatch = before.match(/\b(one|two|three|four|five|six|seven|eight|nine|ten|single|couple|a|an)\s*$/);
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
  const match = lowerMsg.match(/\b(\d+)\s*(?:pax|person|persons|people|serves?|sharing|pack)\b/);
  if (match) return parseInt(match[1], 10);
  const forMatch = lowerMsg.match(/\bfor\s+(\d+|one|two|three|four|five|six)\b/);
  if (forMatch) {
    const raw = forMatch[1];
    return parseInt(raw, 10) || NUMBER_WORDS[raw] || null;
  }
  if (/^\s*(1|2|4)\s*$/.test(lowerMsg)) {
    return parseInt(lowerMsg.trim(), 10);
  }
  if (/\bfamily\b/.test(lowerMsg)) return 4;
  return null;
}

function parseBudget(lowerMsg: string): number | null {
  const match = lowerMsg.match(
    /\b(?:under|below|less\s+than|within|max|maximum|budget|up\s*to|upto|around|<=?)\s*₹?\s*(?:rs\.?\s*)?(\d+)\b/
  );
  if (match) return parseInt(match[1], 10);
  const rupeeMatch = lowerMsg.match(/₹\s*(\d+)/);
  if (rupeeMatch && /\b(under|below|max|within|less|only|budget)\b/.test(lowerMsg)) {
    return parseInt(rupeeMatch[1], 10);
  }
  return null;
}

function parseDietFilter(lowerMsg: string): 'veg' | 'nonveg' | null {
  if (/\bnon[\s-]?veg(?:etarian)?\b/.test(lowerMsg)) return 'nonveg';
  if (/\b(?:veg|vegetarian|pure\s+veg)\b/.test(lowerMsg)) return 'veg';
  return null;
}

function findCategoryFromText(
  lowerMsg: string,
  categories: Array<{ id: string; name: string }>
): { id: string; name: string } | null {
  for (const cat of categories) {
    const catLower = cat.name.toLowerCase();
    const catWords = catLower.split(/\s+/).filter((w) => w.length >= 4);
    if (
      lowerMsg.includes(catLower) ||
      catWords.some((w) => lowerMsg.includes(w.replace(/s$/, '')))
    ) {
      return cat;
    }
  }
  const aliases: Array<{ pattern: RegExp; match: string }> = [
    { pattern: /\b(starter|starters|appetizer|appetizers|snack|snacks)\b/, match: 'starter' },
    { pattern: /\b(curry|curries|gravy|main\s*course|mains)\b/, match: 'main' },
    { pattern: /\b(rice|biryani|biriyani)\b/, match: 'biryani' },
    { pattern: /\b(naan|roti|bread|breads|paratha|kulcha)\b/, match: 'bread' },
    { pattern: /\b(drink|drinks|beverage|beverages|lassi|juice|cooler|shake|soda)\b/, match: 'beverage' },
    { pattern: /\b(sweet|sweets|dessert|desserts|meetha|ice\s*cream)\b/, match: 'dessert' },
  ];
  for (const alias of aliases) {
    if (alias.pattern.test(lowerMsg)) {
      const cat = categories.find((c) => c.name.toLowerCase().includes(alias.match));
      if (cat) return cat;
    }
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

  // 1. Exact substring match in appearance order (longest names win overlapping spans)
  const hits: Array<{ item: MenuItem; idx: number; end: number }> = [];
  const sorted = [...items].sort((a, b) => b.name.length - a.name.length);
  for (const item of sorted) {
    const lowerName = item.name.toLowerCase();
    const idx = lowerMsg.indexOf(lowerName);
    if (idx !== -1 && !usedIds.has(item.id)) {
      const end = idx + lowerName.length;
      const overlaps = hits.some((h) => idx < h.end && end > h.idx);
      if (!overlaps) {
        usedIds.add(item.id);
        hits.push({ item, idx, end });
      }
    }
  }

  if (hits.length > 0) {
    hits.sort((a, b) => a.idx - b.idx);
    for (const hit of hits) {
      const qtyAfter = parseQtyAfterMatch(lowerMsg, hit.end);
      results.push({
        item: hit.item,
        qty: qtyAfter ?? parseQtyBeforeMatch(lowerMsg, hit.idx),
        pax: requestedPax ?? undefined,
      });
    }
    return results;
  }

  // 2. Dynamic keyword overlap match for shorthand phrases (e.g. "chicken biryani", "garlic naan")
  const stopwords = new Set([
    'order', 'place', 'add', 'buy', 'get', 'me', 'want', 'give', 'please', 'for', 'the',
    'and', 'with', 'of', 'my', 'cart', 'to', 'in', 'is', 'about', 'tell', 'what', 'price',
    'how', 'much', 'does', 'contain', 'have', 'any', 'one', 'two', 'three', 'four', 'five',
    'six', 'seven', 'eight', 'nine', 'ten', 'a', 'an', 'pax', 'person', 'persons', 'people',
    'item', 'items', 'dish', 'dishes', 'food', 'veg', 'non', 'nonveg', 'under', 'below',
    'more', 'else', 'less', 'than', 'something', 'spicy', 'hot', 'sweet', 'best', 'popular',
    'good', 'show', 'list', 'menu', 'available', 'option', 'options', 'it', 'that', 'this',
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

  return results;
}

/**
 * Finds all menu items mentioned in a past assistant turn, preserving display order
 * (so "first one", "second one", "order it", "both", "cheapest" resolve accurately).
 */
function extractItemsInOrder(text: string, items: MenuItem[]): MatchedMenuItem[] {
  const lower = text.toLowerCase();
  const hits: Array<{ item: MenuItem; idx: number; end: number; qty: number }> = [];
  const usedIds = new Set<string>();
  const sorted = [...items].sort((a, b) => b.name.length - a.name.length);

  for (const item of sorted) {
    const lowerName = item.name.toLowerCase();
    let searchFrom = 0;
    while (searchFrom < lower.length) {
      const idx = lower.indexOf(lowerName, searchFrom);
      if (idx === -1) break;
      const end = idx + lowerName.length;
      const overlaps = hits.some((h) => idx < h.end && end > h.idx);
      if (!overlaps && !usedIds.has(item.id)) {
        usedIds.add(item.id);
        // Check for "2× Chicken 65" or "2x Chicken 65" in prior draft summaries
        const qtyPrefix = lower.slice(Math.max(0, idx - 8), idx).match(/(\d+)\s*[x×]\s*$/);
        hits.push({
          item,
          idx,
          end,
          qty: qtyPrefix ? Math.min(20, Math.max(1, parseInt(qtyPrefix[1], 10))) : 1,
        });
        break;
      }
      searchFrom = idx + 1;
    }
  }

  hits.sort((a, b) => a.idx - b.idx);
  return hits.map((h) => ({ item: h.item, qty: h.qty }));
}

interface HistoryContext {
  lastModelTurn?: AiChatHistoryTurn;
  lastModelItems: MatchedMenuItem[];
  lastTurnWithItems?: AiChatHistoryTurn;
  isLastTurnDraft: boolean;
  isLastTurnComboQuestion: boolean;
  lastUserDiet: 'veg' | 'nonveg' | null;
  lastUserBudget: number | null;
  lastUserCategory: { id: string; name: string } | null;
}

function analyzeHistory(
  history: AiChatHistoryTurn[],
  availableItems: MenuItem[],
  categories: Array<{ id: string; name: string }>
): HistoryContext {
  const modelTurns = [...history].reverse().filter((t) => t.role === 'model');
  const userTurns = [...history].reverse().filter((t) => t.role === 'user');
  const lastModelTurn = modelTurns[0];

  const isLastTurnDraft = Boolean(
    lastModelTurn &&
      /(?:i\s+prepared|prepared\s+your\s+cart|tap\s+\*?\*?(?:place order|add to cart)\*?\*?|below\s+to\s+confirm|updated\s+your\s+draft)/i.test(
        lastModelTurn.text
      ) &&
      !/cancelled\s+draft|order\s+placed|added\s+to\s+cart/i.test(lastModelTurn.text)
  );

  const isLastTurnComboQuestion = Boolean(
    lastModelTurn && /is\s+a\s+combo\.\s*which\s+size\s+would\s+you\s+like/i.test(lastModelTurn.text)
  );

  let lastModelItems: MatchedMenuItem[] = [];
  let lastTurnWithItems: AiChatHistoryTurn | undefined;

  for (const turn of modelTurns) {
    // Skip generic help/cancel messages when searching for the most recently discussed items
    if (/hi!\s*i'?m\s+the/i.test(turn.text) || /cancelled\s+draft/i.test(turn.text)) continue;
    const found = extractItemsInOrder(turn.text, availableItems);
    if (found.length > 0) {
      lastModelItems = found;
      lastTurnWithItems = turn;
      break;
    }
  }

  let lastUserDiet: 'veg' | 'nonveg' | null = null;
  let lastUserBudget: number | null = null;
  let lastUserCategory: { id: string; name: string } | null = null;

  for (const turn of userTurns) {
    const low = turn.text.toLowerCase();
    if (!lastUserDiet) lastUserDiet = parseDietFilter(low);
    if (!lastUserBudget) lastUserBudget = parseBudget(low);
    if (!lastUserCategory) lastUserCategory = findCategoryFromText(low, categories);
  }

  return {
    lastModelTurn,
    lastModelItems,
    lastTurnWithItems,
    isLastTurnDraft,
    isLastTurnComboQuestion,
    lastUserDiet,
    lastUserBudget,
    lastUserCategory,
  };
}

/**
 * Picks specific item(s) from the previously mentioned items based on natural references
 * like "it", "that", "first one", "second one", "both", "all", "cheapest", or "2 of those".
 */
function selectFromHistoryItems(
  lowerMsg: string,
  candidates: MatchedMenuItem[],
  requestedPax: number | null
): MatchedMenuItem[] {
  if (candidates.length === 0) return [];

  const qtyOverride = parseLeadingQty(lowerMsg);
  const applyQty = (list: MatchedMenuItem[]): MatchedMenuItem[] =>
    list.map((m) => ({
      item: m.item,
      qty: qtyOverride ?? (/\b(another|one\s+more)\b/.test(lowerMsg) ? 1 : m.qty),
      ...(requestedPax ? { pax: requestedPax } : m.pax ? { pax: m.pax } : {}),
    }));

  if (/\b(all|everything|all\s+of\s+them)\b/.test(lowerMsg)) {
    return applyQty(candidates);
  }
  if (/\bboth\b/.test(lowerMsg)) {
    return applyQty(candidates.slice(0, 2));
  }
  if (/\b(cheapest|cheaper|lowest\s+price)\b/.test(lowerMsg)) {
    const cheapest = [...candidates].sort((a, b) => a.item.price - b.item.price)[0];
    return applyQty([cheapest]);
  }
  if (/\b(most\s+expensive|costliest|priciest|highest\s+price)\b/.test(lowerMsg)) {
    const priciest = [...candidates].sort((a, b) => b.item.price - a.item.price)[0];
    return applyQty([priciest]);
  }
  if (/\blast\s+(?:one|item|dish)?\b/.test(lowerMsg)) {
    return applyQty([candidates[candidates.length - 1]]);
  }

  for (const [word, idx] of Object.entries(ORDINAL_MAP)) {
    const re = new RegExp(`\\b${word}(?:\\s+(?:one|item|dish|option))?\\b`);
    if (re.test(lowerMsg) && candidates[idx]) {
      // Avoid confusing "order 1" qty with ordinal "one"
      if (word === 'one' && !/\b(?:the|that|this)\s+one\b/.test(lowerMsg)) continue;
      return applyQty([candidates[idx]]);
    }
  }

  // "order it" / "add that" / "get this" / "order those"
  if (/\b(them|those)\b/.test(lowerMsg) && candidates.length > 1) {
    return applyQty(candidates);
  }

  // Default: single/first most recently discussed item
  return applyQty([candidates[0]]);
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

function buildFilteredMatches(
  availableItems: MenuItem[],
  opts: {
    diet: 'veg' | 'nonveg' | null;
    maxPrice: number | null;
    categoryId: string | null;
    spicyOnly: boolean;
  }
): MenuItem[] {
  return availableItems
    .filter((item) => {
      if (opts.diet === 'veg' && !item.isVeg) return false;
      if (opts.diet === 'nonveg' && item.isVeg) return false;
      if (opts.maxPrice !== null && item.price > opts.maxPrice) return false;
      if (opts.categoryId && item.categoryId !== opts.categoryId) return false;
      if (
        opts.spicyOnly &&
        !`${item.name} ${item.description}`.toLowerCase().match(/spic|chill|pepper|tikka|65|biryani/)
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => a.price - b.price);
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
  const history = payload.history || [];
  const ctx = analyzeHistory(history, availableItems, categories);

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

  const prepareOrderDraft = (targets: MatchedMenuItem[], lead = 'I prepared'): AiChatResponse => {
    if (!canAutoOrder) {
      return makeResponse(
        !storeOpenForMode
          ? 'Ordering is currently closed right now.'
          : 'Auto-ordering is turned off in Settings. Add items from the menu and use the cart button to place your order.'
      );
    }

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
      `${lead} ${summary} (**${fmt(preview.totalAmount, currency)}**).\nTap **${confirmButtonLabel}** below to confirm.`,
      preview
    );
  };

  // 1. Friendly greetings & thanks
  if (GREETING_RE.test(lower)) {
    const orderHint = canAutoOrder
      ? ` or ask me to order (e.g. **"order 1 non veg item under ${fmt(300, currency)}"**)`
      : '';
    return makeResponse(
      `Hi! Welcome to **${restaurant.name}**.\nAsk me for **veg**, **non-veg**, **spicy**, or **under ${fmt(300, currency)}** dishes${orderHint}.`
    );
  }

  if (THANKS_RE.test(lower)) {
    return makeResponse(
      ctx.lastModelItems.length > 0 && canAutoOrder
        ? `You're welcome! Let me know if you'd like to order **${ctx.lastModelItems[0].item.name}** or explore anything else.`
        : `You're welcome! Let me know if you need help choosing a dish or checking offers.`
    );
  }

  // 2. Cancel active draft gracefully
  if (ctx.isLastTurnDraft && CANCEL_RE.test(lower)) {
    return makeResponse('No problem — I cancelled that draft. Let me know what you feel like ordering instead.');
  }

  // 3. Two-step confirmation for previous assistant draft
  if (canAutoOrder && ctx.isLastTurnDraft && CONFIRM_RE.test(lower) && ctx.lastModelItems.length > 0) {
    const actionPayload = buildOrderPayload(orderType, ctx.lastModelItems, categoryNameById, cgstPercent, sgstPercent);
    const summary = actionPayload.items.map((i) => `**${i.qty}× ${i.name}**`).join(', ');
    return makeResponse(
      payload.isDineIn
        ? `Confirming and placing your order: ${summary}.`
        : `Adding verified items to your cart: ${summary}.`,
      null,
      actionPayload
    );
  }

  // 4. Combo Pax size follow-up (e.g., assistant asked "1 Pax, 2 Pax, 4 Pax?", user replies "2 pax")
  const requestedPax = parseRequestedPax(lower);
  if (ctx.isLastTurnComboQuestion && requestedPax && ctx.lastModelItems.length > 0) {
    const targetItem = ctx.lastModelItems[0];
    const hasOption = targetItem.item.comboPrices?.some((c) => c.persons === requestedPax);
    if (hasOption) {
      return prepareOrderDraft([{ item: targetItem.item, qty: targetItem.qty || 1, pax: requestedPax }]);
    }
    const sizes = (targetItem.item.comboPrices || [])
      .map((c) => `${c.persons} Pax (${fmt(c.price, currency)})`)
      .join(', ');
    return makeResponse(`Available combo sizes for **${targetItem.item.name}** are: ${sizes}. Which one would you like?`);
  }

  // 5. Modify quantity on an active draft (e.g. "make it 2", "change to 3", "add 1 more", "double it")
  if (ctx.isLastTurnDraft && ctx.lastModelItems.length > 0) {
    const qtyChangeMatch = lower.match(
      /^(?:make\s+it|change\s+(?:qty|quantity)?\s*to|set\s+(?:qty|quantity)?\s*to|actually|update\s+to|give\s+me|order)\s+(\d+|one|two|three|four|five|six)\b/
    );
    const addMoreMatch = lower.match(/^(?:add\s+)?(\d+|one|two|three)?\s*more\b/);
    const isDouble = /\bdouble\s+it\b/.test(lower);

    if (qtyChangeMatch || addMoreMatch || isDouble) {
      const base = ctx.lastModelItems[0];
      let nextQty = base.qty;
      if (isDouble) {
        nextQty = Math.min(20, base.qty * 2);
      } else if (qtyChangeMatch) {
        const raw = qtyChangeMatch[1];
        nextQty = Math.min(20, Math.max(1, /^\d+$/.test(raw) ? parseInt(raw, 10) : NUMBER_WORDS[raw] ?? 1));
      } else if (addMoreMatch) {
        const raw = addMoreMatch[1];
        const addBy = raw ? (/^\d+$/.test(raw) ? parseInt(raw, 10) : NUMBER_WORDS[raw] ?? 1) : 1;
        nextQty = Math.min(20, base.qty + addBy);
      }
      return prepareOrderDraft([{ ...base, qty: nextQty }], 'Updated your draft to');
    }
  }

  // 6. Honest ingredient / allergen guardrail (uses current dish or previous dish in history!)
  if (/\b(allergen|allergy|allergic|nuts?|peanuts?|dairy|gluten|egg|shellfish|ingredients?|calories|nutrition)\b/.test(lower)) {
    const named = findMentionedItems(lower, allItems)[0] ?? ctx.lastModelItems[0];
    const dishLabel = named ? `**${named.item.name}**` : 'this dish';
    return makeResponse(
      `I don't have verified ingredient details for ${dishLabel}. Please confirm with the restaurant (${phoneNote}).`
    );
  }

  // 7. Honest opening hours check
  if (/\b(open|opening|close|closing|hours?|timing|timings)\b/.test(lower)) {
    return makeResponse(
      `Opening hours aren't listed here — please check with the restaurant (${phoneNote}).`
    );
  }

  // 8. Check explicit dish mentions (available & sold out)
  const mentionedSoldOut = findMentionedItems(lower, unavailableItems);
  const mentionedAvailable = findMentionedItems(lower, availableItems);
  const isOrderIntent = ORDER_INTENT_RE.test(lower);

  if (mentionedSoldOut.length > 0 && mentionedAvailable.length === 0) {
    const soldNames = mentionedSoldOut.map((m) => `**${m.item.name}**`).join(', ');
    return makeResponse(
      `${soldNames} ${mentionedSoldOut.length === 1 ? 'is' : 'are'} currently sold out and unavailable.`
    );
  }

  // 9. "Order my cart" intent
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
    return prepareOrderDraft(matchedFromCart, 'Prepared your cart:');
  }

  // 10. Cart status check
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

  // 11. Natural history follow-up: "order it", "add that", "first one", "order 2 of those", "yes" after a recommendation
  const looksLikeFollowUpOrder =
    ctx.lastModelItems.length > 0 &&
    mentionedAvailable.length === 0 &&
    ((isOrderIntent && PRONOUN_REF_RE.test(lower)) ||
      /^(?:order|add|get|buy|take|want|give\s+me)(?:\s+(?:it|that|this|them|those|one|the\s+one|same|please|now)){0,3}[.!?]*$/i.test(lower) ||
      /^(?:yes|yeah|yep|yup|ok|okay|sure)[, ]+(?:order|add|get|take|give\s+me|place)\b/i.test(lower) ||
      /^(?:the\s+)?(?:first|1st|second|2nd|third|3rd|fourth|4th|fifth|5th|last|cheapest|cheaper|both|all)(?:\s+(?:one|item|dish|option))?[.!?]*$/i.test(lower) ||
      /^(?:yes|yeah|yep|ok|okay|sure)[.!?]*$/i.test(lower));

  if (looksLikeFollowUpOrder && !ctx.isLastTurnDraft) {
    const selected = selectFromHistoryItems(lower, ctx.lastModelItems, requestedPax);
    if (selected.length > 0) {
      return prepareOrderDraft(selected);
    }
  }

  // 12. Natural follow-up question about previously mentioned dish ("price?", "is it veg?", "tell me more", "any combo?")
  if (
    mentionedAvailable.length === 0 &&
    ctx.lastModelItems.length > 0 &&
    /\b(price|cost|how\s+much|is\s+it\s+veg|is\s+it\s+non[\s-]?veg|is\s+it\s+spicy|spicy\?|describe|details?|tell\s+me\s+more|combo\?|about\s+it|about\s+that)\b/.test(lower)
  ) {
    const item = ctx.lastModelItems[0].item;
    const catName = categoryNameById.get(item.categoryId) || 'Menu';
    const comboText =
      item.isCombo && item.comboPrices?.length
        ? `\nCombo sizes: ${item.comboPrices.map((c) => `${c.persons} Pax (${fmt(c.price, currency)})`).join(', ')}.`
        : '';
    const orderTip = canAutoOrder ? `\nSay **"order it"** anytime to prepare an order draft.` : '';
    return makeResponse(
      `**${item.name}** (${item.isVeg ? 'Veg' : 'Non-Veg'}, ${catName}) is **${fmt(item.price, currency)}**.\n${item.description || 'Freshly prepared to order.'}${comboText}${orderTip}`
    );
  }

  // 13. Explicit order request WITH dish name(s)
  if (isOrderIntent && mentionedAvailable.length > 0) {
    return prepareOrderDraft(mentionedAvailable);
  }

  // 14. Combined natural filter / order request (e.g. "order 1 non veg item under 300", "anything cheaper?", "veg only", "something spicy")
  const diet = parseDietFilter(lower);
  const maxPrice = parseBudget(lower);
  const matchedCat = findCategoryFromText(lower, categories);
  const spicyOnly = /\b(spicy|hot)\b/.test(lower);
  const isCheaperFollowUp = /\b(cheaper|less\s+price|more\s+affordable|budget\s+option|lower\s+price)\b/.test(lower);
  const isMoreFollowUp = /\b(what\s+else|anything\s+else|other\s+options?|show\s+more|any\s+other)\b/.test(lower);

  if (diet || maxPrice !== null || matchedCat || spicyOnly || isCheaperFollowUp || isMoreFollowUp) {
    // Inherit previous conversation filters when refining ("veg only", "under 250", "anything cheaper?", "what else?")
    const effectiveDiet = diet ?? (isCheaperFollowUp || isMoreFollowUp || (maxPrice !== null && !diet) ? ctx.lastUserDiet : null);
    let effectiveMaxPrice = maxPrice;
    if (effectiveMaxPrice === null && isCheaperFollowUp && ctx.lastModelItems.length > 0) {
      const prevMin = Math.min(...ctx.lastModelItems.map((m) => m.item.price));
      effectiveMaxPrice = prevMin - 1;
    } else if (effectiveMaxPrice === null && (isMoreFollowUp || (diet && ctx.lastUserBudget !== null))) {
      effectiveMaxPrice = ctx.lastUserBudget;
    }

    const effectiveCat = matchedCat ?? (isMoreFollowUp ? ctx.lastUserCategory : null);
    const matches = buildFilteredMatches(availableItems, {
      diet: effectiveDiet,
      maxPrice: effectiveMaxPrice,
      categoryId: effectiveCat?.id ?? null,
      spicyOnly,
    });

    const filteredPool = isMoreFollowUp
      ? matches.filter((m) => !ctx.lastModelItems.some((prev) => prev.item.id === m.id))
      : matches;

    const dietLabel = effectiveDiet === 'veg' ? 'veg ' : effectiveDiet === 'nonveg' ? 'non-veg ' : '';
    const catLabel = effectiveCat ? ` in **${effectiveCat.name}**` : '';
    const priceLabel = effectiveMaxPrice !== null ? ` under **${fmt(effectiveMaxPrice, currency)}**` : '';

    if (isOrderIntent && filteredPool.length > 0) {
      const requestedQty = parseLeadingQty(lower) ?? 1;
      if (filteredPool.length === 1) {
        return prepareOrderDraft(
          [{ item: filteredPool[0], qty: requestedQty, ...(requestedPax ? { pax: requestedPax } : {}) }],
          `I found **${filteredPool[0].name}** (${dietLabel.trim() || 'available'}${effectiveMaxPrice !== null ? `, under ${fmt(effectiveMaxPrice, currency)}` : ''}) and prepared`
        );
      }
      return makeResponse(
        `I found ${filteredPool.length} matching ${dietLabel}options${catLabel}${priceLabel}:\n${formatItemList(filteredPool, currency, 6)}\n\nReply **"order 1st"**, **"order 2nd"**, or the dish name to place an order.`
      );
    }

    if (filteredPool.length === 0) {
      return makeResponse(
        isCheaperFollowUp
          ? `There are no cheaper ${dietLabel}dishes available right now.`
          : `No available ${dietLabel}dishes found${catLabel}${priceLabel}.`
      );
    }

    const hint = canAutoOrder
      ? filteredPool.length === 1
        ? `\n\nSay **"order it"** to order **${filteredPool[0].name}**.`
        : `\n\nSay **"order 1st"**, **"order 2nd"**, or a dish name to order.`
      : '';
    return makeResponse(
      `Available ${spicyOnly ? 'spicy ' : ''}${dietLabel}options${catLabel}${priceLabel}:\n${formatItemList(filteredPool, currency, 8)}${hint}`
    );
  }

  // 15. Specific dish info question (non-order)
  if (mentionedAvailable.length > 0) {
    const item = mentionedAvailable[0].item;
    const catName = categoryNameById.get(item.categoryId) || 'Menu';
    const comboText =
      item.isCombo && item.comboPrices?.length
        ? `\nCombo sizes: ${item.comboPrices.map((c) => `${c.persons} Pax (${fmt(c.price, currency)})`).join(', ')}.`
        : '';
    const orderTip = canAutoOrder ? `\nSay **"order it"** anytime to add this to an order draft.` : '';
    return makeResponse(
      `**${item.name}** (${item.isVeg ? 'Veg' : 'Non-Veg'}, ${catName}) is **${fmt(item.price, currency)}**.\n${item.description || 'Freshly prepared to order.'}${comboText}${orderTip}`
    );
  }

  // 16. Combos & offers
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

  // 17. Popular / Recommendations / Menu overview
  if (/\b(recommend|popular|best|signature|must try|special|famous|menu|chicken|paneer|suggest)\b/.test(lower)) {
    const isChicken = /\bchicken\b/.test(lower);
    const isPaneer = /\bpaneer\b/.test(lower);
    const pool = isChicken
      ? availableItems.filter((i) => i.name.toLowerCase().includes('chicken'))
      : isPaneer
        ? availableItems.filter((i) => i.name.toLowerCase().includes('paneer'))
        : availableItems;
    const hint = canAutoOrder ? `\n\nSay **"order 1st"** or **"order it"** to start an order.` : '';
    return makeResponse(
      pool.length > 0
        ? `Popular live dishes at **${restaurant.name}**:\n${formatItemList(pool, currency, 5)}${hint}`
        : 'No matching available items are currently listed.'
    );
  }

  // 18. Delivery / Contact / Location
  if (/\b(delivery|deliver|fee|time|eta|address|location|phone|contact|where)\b/.test(lower)) {
    const deliveryFee = restaurant.settings?.fees?.deliveryFee ?? 30;
    const minOrder = restaurant.settings?.delivery?.minimumOrder ?? 150;
    const eta = restaurant.settings?.delivery?.estimatedDeliveryTime || '25-35 mins';
    return makeResponse(
      `**${restaurant.name}**\n- Address: ${restaurant.address}\n- Phone: ${restaurant.phone}\n- Delivery: **${eta}**, min order **${fmt(minOrder, currency)}**, base fee **${fmt(deliveryFee, currency)}**`
    );
  }

  // 19. Context-aware fallback when user gives an ambiguous short phrase right after a dish was discussed
  if (ctx.lastModelItems.length > 0 && isOrderIntent) {
    return makeResponse(
      `I didn't catch which dish you wanted. Did you mean **${ctx.lastModelItems[0].item.name}**? Reply **"order it"** or tell me the dish name.`
    );
  }

  // 20. Default help reply
  const orderHint = canAutoOrder
    ? `\n- Order directly (try **"order 1 ${availableItems[0]?.name || 'Paneer Tikka'}"** or **"order it"** after I suggest a dish)`
    : '';
  return makeResponse(
    `Hi! I'm the **${restaurant.name}** Menu Assistant.\nI can help you:\n- Find **veg**, **non-veg**, **spicy**, or **under ${fmt(300, currency)}** dishes\n- Browse live categories (${categories.slice(0, 4).map((c) => c.name).join(', ')})\n- Check **combos & offers**${orderHint}`
  );
}
