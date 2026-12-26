import { Type } from '@google/genai';
import { log, logError } from './_lib/firebase-admin.js';
import { AiConfigError, getGeminiClient } from './_lib/gemini.js';
import {
  resolveRestaurantBySlug,
  getLiveRestaurantContext,
  isPreviewSlug,
  type MenuItemRecord,
} from './_lib/restaurant.js';
import { retrieveRelevantChunks } from './_lib/retrieval.js';
import {
  buildSystemInstruction,
  buildGroundedContext,
  type CartSnapshotItem,
} from './_lib/prompts.js';

interface ApiRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: Record<string, unknown>;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (data: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

interface ChatHistoryTurn {
  role: 'user' | 'model';
  text: string;
}

interface ModelOrderItemInput {
  itemId?: string;
  qty?: number;
  pax?: number;
}

interface ModelStructuredReply {
  reply: string;
  hasOrderDraft?: boolean;
  shouldPlaceOrder?: boolean;
  customerName?: string;
  note?: string;
  isParcel?: boolean;
  items?: ModelOrderItemInput[];
}

export interface VerifiedOrderItem {
  itemId: string;
  name: string;
  price: number;
  qty: number;
  isVeg: boolean;
  categoryId: string;
  categoryName: string;
}

// Basic per-instance sliding-window rate limiter (20 requests / 60s per IP)
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 20;
const rateBuckets = new Map<string, number[]>();

function isRateLimited(ipKey: string): boolean {
  const now = Date.now();
  const timestamps = (rateBuckets.get(ipKey) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (timestamps.length >= RATE_LIMIT_MAX) {
    rateBuckets.set(ipKey, timestamps);
    return true;
  }
  timestamps.push(now);
  rateBuckets.set(ipKey, timestamps);
  if (rateBuckets.size > 500) {
    for (const [k, v] of rateBuckets.entries()) {
      if (v.every((t) => now - t >= RATE_WINDOW_MS)) {
        rateBuckets.delete(k);
      }
    }
  }
  return false;
}

function getClientIp(headers: Record<string, string | string[] | undefined>): string {
  const fwd = headers['x-forwarded-for'];
  const raw = Array.isArray(fwd) ? fwd[0] : fwd;
  if (raw) return raw.split(',')[0].trim();
  const realIp = headers['x-real-ip'];
  return (Array.isArray(realIp) ? realIp[0] : realIp) || 'unknown';
}

const CHAT_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    reply: {
      type: Type.STRING,
      description: 'Short, helpful reply to the customer (2-4 lines max unless listing category items).',
    },
    hasOrderDraft: {
      type: Type.BOOLEAN,
      description: 'True when auto-ordering is enabled and matched items are ready for the customer to review/place via the interactive Place Order card.',
    },
    shouldPlaceOrder: {
      type: Type.BOOLEAN,
      description: 'MUST be false on any new order request or draft. True ONLY when the previous assistant message already asked to confirm a draft AND the customer explicitly replied yes/confirm/place it/skip AND reply does not ask them to tap a button.',
    },
    customerName: {
      type: Type.STRING,
      description: 'Customer name if provided, else empty string.',
    },
    note: {
      type: Type.STRING,
      description: 'Special cooking note if provided, else empty string.',
    },
    isParcel: {
      type: Type.BOOLEAN,
      description: 'True if customer requested takeaway/parcel, else false.',
    },
    items: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          itemId: { type: Type.STRING },
          qty: { type: Type.INTEGER },
          pax: { type: Type.INTEGER },
        },
        required: ['itemId', 'qty'],
      },
    },
  },
  required: ['reply', 'hasOrderDraft', 'shouldPlaceOrder'],
};

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const clientIp = getClientIp(req.headers);
  if (isRateLimited(clientIp)) {
    return res.status(429).json({
      error: 'Too many questions in a short time. Please wait a moment and try again.',
    });
  }

  try {
    const body = req.body ?? {};
    const restaurantSlug = typeof body.restaurantSlug === 'string' ? body.restaurantSlug.trim().toLowerCase() : '';
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    const isDineIn = Boolean(body.isDineIn);
    const tableNumber = typeof body.tableNumber === 'string' ? body.tableNumber.trim() : '';

    const rawCart = Array.isArray(body.cart) ? body.cart : [];
    const safeCart: CartSnapshotItem[] = rawCart
      .filter(
        (c): c is CartSnapshotItem =>
          Boolean(c) &&
          typeof c === 'object' &&
          typeof c.itemId === 'string' &&
          Number.isInteger(c.qty) &&
          (c.qty as number) > 0
      )
      .slice(0, 40)
      .map((c) => ({
        itemId: c.itemId.trim(),
        name: typeof c.name === 'string' ? c.name.trim().slice(0, 100) : undefined,
        qty: Math.min(c.qty, 50),
        price: typeof c.price === 'number' ? c.price : undefined,
      }));

    if (!restaurantSlug) {
      return res.status(400).json({ error: 'restaurantSlug is required.' });
    }
    if (isPreviewSlug(restaurantSlug)) {
      return res.status(400).json({ error: 'AI chatbot is disabled in preview mode.' });
    }
    if (!message || message.length > 500) {
      return res.status(400).json({ error: 'Message must be between 1 and 500 characters.' });
    }

    const { client, config } = getGeminiClient();

    const restaurant = await resolveRestaurantBySlug(restaurantSlug);
    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found.' });
    }

    const autoOrderEnabled = Boolean(restaurant.settings?.ai?.autoOrder);
    const storeOpenForMode = isDineIn
      ? restaurant.settings?.ordering?.qr !== false
      : restaurant.settings?.ordering?.delivery === true;
    const canAutoOrder = autoOrderEnabled && storeOpenForMode;

    const liveCtx = await getLiveRestaurantContext(restaurant);
    const categoryNameById = new Map(liveCtx.categories.map((c) => [c.id, c.name]));

    let semanticChunks: Awaited<ReturnType<typeof retrieveRelevantChunks>>['chunks'] = [];
    let indexed = false;
    try {
      const retrieved = await retrieveRelevantChunks(restaurant.id, message, 4);
      semanticChunks = retrieved.chunks;
      indexed = retrieved.indexed;
    } catch (retrievalErr) {
      logError('ai.chat.retrieval', retrievalErr);
    }

    const promptOpts = {
      isDineIn,
      tableNumber,
      autoOrderEnabled,
      storeOpenForMode,
      canAutoOrder,
      cartItems: safeCart,
    };

    const systemInstruction = buildSystemInstruction(liveCtx, promptOpts);
    const groundedContext = buildGroundedContext(liveCtx, semanticChunks, promptOpts);

    const rawHistory = Array.isArray(body.history) ? body.history : [];
    const safeHistory: ChatHistoryTurn[] = rawHistory
      .filter(
        (t): t is ChatHistoryTurn =>
          Boolean(t) &&
          typeof t === 'object' &&
          (t.role === 'user' || t.role === 'model') &&
          typeof t.text === 'string' &&
          t.text.trim().length > 0
      )
      .slice(-12)
      .map((t) => ({ role: t.role, text: t.text.trim().slice(0, 600) }));

    const historyText =
      safeHistory.length > 0
        ? `RECENT CONVERSATION:\n${safeHistory
            .map((t) => `${t.role === 'user' ? 'Customer' : 'Assistant'}: ${t.text}`)
            .join('\n')}\n\n`
        : '';

    const prompt = `${groundedContext}\n\n${historyText}CUSTOMER MESSAGE:\n${message}`;

    const response = await client.models.generateContent({
      model: config.chatModel,
      contents: prompt,
      config: {
        systemInstruction,
        temperature: 0.2,
        maxOutputTokens: 512,
        responseMimeType: 'application/json',
        responseSchema: CHAT_RESPONSE_SCHEMA,
      },
    });

    const rawText = response.text?.trim() || '';
    if (!rawText) {
      return res.status(502).json({ error: 'The AI assistant could not generate a response. Please try again.' });
    }

    let parsed: ModelStructuredReply;
    try {
      parsed = JSON.parse(rawText) as ModelStructuredReply;
    } catch {
      parsed = { reply: rawText, shouldPlaceOrder: false };
    }

    const reply = (parsed.reply || '').trim() || 'How can I help you with the menu?';

    // Server-side verification of any AI-requested order draft or confirmed order
    interface VerifiedOrderPayload {
      type: 'place_dinein_order' | 'add_to_cart';
      customerName: string;
      note: string;
      isParcel: boolean;
      items: VerifiedOrderItem[];
      subtotal: number;
      taxes: number;
      totalAmount: number;
    }

    let orderAction: VerifiedOrderPayload | null = null;
    let orderPreview: VerifiedOrderPayload | null = null;

    if (canAutoOrder && (parsed.shouldPlaceOrder || parsed.hasOrderDraft) && Array.isArray(parsed.items) && parsed.items.length > 0) {
      const itemMap = new Map<string, MenuItemRecord>(liveCtx.availableItems.map((i) => [i.id, i]));
      const verifiedItems: VerifiedOrderItem[] = [];

      for (const reqItem of parsed.items) {
        const rawId = typeof reqItem.itemId === 'string' ? reqItem.itemId.trim() : '';
        const qty = Number.isInteger(reqItem.qty) && (reqItem.qty as number) > 0 ? Math.min(reqItem.qty as number, 50) : 1;

        // Support combo cart IDs like "<itemId>-combo-2p" or base item IDs
        let baseId = rawId;
        let requestedPax = typeof reqItem.pax === 'number' ? reqItem.pax : undefined;
        const comboSuffix = rawId.match(/^(.*)-combo-(\d+)p$/);
        if (comboSuffix) {
          baseId = comboSuffix[1];
          if (!requestedPax) requestedPax = Number(comboSuffix[2]);
        }

        const dbItem = itemMap.get(baseId);
        if (!dbItem) continue;

        let itemId = dbItem.id;
        let name = dbItem.name;
        let price = dbItem.price;

        if (dbItem.isCombo && Array.isArray(dbItem.comboPrices) && dbItem.comboPrices.length > 0) {
          const fallbackPax = dbItem.comboPrices[0].persons;
          const comboOpt = dbItem.comboPrices.find((c) => c.persons === (requestedPax ?? fallbackPax)) || dbItem.comboPrices[0];
          itemId = `${dbItem.id}-combo-${comboOpt.persons}p`;
          name = `${dbItem.name} (${comboOpt.persons} Person${comboOpt.persons > 1 ? 's' : ''})`;
          price = comboOpt.price;
        }

        const existing = verifiedItems.find((v) => v.itemId === itemId);
        if (existing) {
          existing.qty += qty;
        } else {
          verifiedItems.push({
            itemId,
            name,
            price,
            qty,
            isVeg: Boolean(dbItem.isVeg),
            categoryId: dbItem.categoryId || '',
            categoryName: categoryNameById.get(dbItem.categoryId) || 'Menu',
          });
        }
      }

      if (verifiedItems.length > 0) {
        const subtotal = verifiedItems.reduce((sum, i) => sum + i.price * i.qty, 0);
        const cgstRate = restaurant.tax?.cgstEnabled ? (restaurant.tax.cgstPercent ?? 0) / 100 : 0;
        const sgstRate = restaurant.tax?.sgstEnabled ? (restaurant.tax.sgstPercent ?? 0) / 100 : 0;
        const taxes = Math.round(subtotal * (cgstRate + sgstRate) * 100) / 100;
        const totalAmount = Math.round((subtotal + taxes) * 100) / 100;

        const payload: VerifiedOrderPayload = {
          type: isDineIn ? 'place_dinein_order' : 'add_to_cart',
          customerName: typeof parsed.customerName === 'string' ? parsed.customerName.trim().slice(0, 60) : '',
          note: typeof parsed.note === 'string' ? parsed.note.trim().slice(0, 200) : '',
          isParcel: Boolean(parsed.isParcel),
          items: verifiedItems,
          subtotal,
          taxes,
          totalAmount,
        };

        const lastHistoryTurn = safeHistory[safeHistory.length - 1];
        const hasPriorDraftPrompt = Boolean(
          lastHistoryTurn?.role === 'model' &&
          /(place order|add to cart|tap.*confirm|confirm your order|below to confirm|order draft|confirm to place)/i.test(
            lastHistoryTurn.text
          )
        );
        const msgLower = message.trim().toLowerCase();
        const isExplicitConfirmation =
          !(/\b(add|also|change|remove|instead)\b/.test(msgLower) || /\d/.test(msgLower)) &&
          /^(yes|yeah|yep|yup|confirm|confirmed|ok|okay|sure|proceed|place it|go ahead|skip|done|do it|send it|place the order|add to cart)(\s+(please|now|it|order|the order|to cart))?[.!]*$/.test(
            msgLower
          );
        const replyAsksToConfirm =
          /(tap.*place order|tap.*add to cart|below to confirm|please confirm)/i.test(reply);

        const canExecuteOrderNow =
          Boolean(parsed.shouldPlaceOrder) &&
          hasPriorDraftPrompt &&
          isExplicitConfirmation &&
          !replyAsksToConfirm;

        if (canExecuteOrderNow) {
          orderAction = payload;
        } else {
          orderPreview = payload;
        }
      }
    }

    log('ai.chat', {
      restaurantId: restaurant.id,
      indexed,
      chunkMatches: semanticChunks.length,
      canAutoOrder,
      placedOrderAction: Boolean(orderAction),
      hasOrderPreview: Boolean(orderPreview),
    });

    return res.status(200).json({
      reply,
      restaurantName: restaurant.name,
      indexed,
      canAutoOrder,
      orderAction,
      orderPreview,
    });
  } catch (err: unknown) {
    if (err instanceof AiConfigError) {
      return res.status(503).json({ error: err.message, code: 'AI_NOT_CONFIGURED' });
    }
    logError('ai.chat', err);
    return res.status(500).json({ error: 'Failed to process your question. Please try again.' });
  }
}
