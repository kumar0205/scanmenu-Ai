import { Type } from '@google/genai';
import { log, logError } from './_lib/firebase-admin.js';
import { AiConfigError, getGeminiClient } from './_lib/gemini.js';
import {
  resolveRestaurantBySlug,
  getLiveRestaurantContext,
  isPreviewSlug,
  type MenuItemRecord,
} from './_lib/restaurant.js';
import {
  buildSystemInstruction,
  type CartSnapshotItem,
  type DraftSnapshotItem,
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

interface ModelDraftItemInput {
  id?: string;
  qty?: number;
  notes?: string;
}

interface ModelStructuredReply {
  reply: string;
  items: ModelDraftItemInput[];
}

export interface VerifiedOrderItem {
  itemId: string;
  name: string;
  price: number;
  qty: number;
  isVeg: boolean;
  categoryId: string;
  categoryName: string;
  notes?: string;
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
    reply: { type: Type.STRING },
    items: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          qty: { type: Type.INTEGER },
          notes: { type: Type.STRING },
        },
        required: ['id', 'qty'],
      },
    },
  },
  required: ['reply', 'items'],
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

    const rawDraft = Array.isArray(body.currentDraft) ? body.currentDraft : [];
    const safeDraft: DraftSnapshotItem[] = rawDraft
      .filter(
        (d): d is DraftSnapshotItem =>
          Boolean(d) &&
          typeof d === 'object' &&
          typeof d.id === 'string' &&
          d.id.trim().length > 0 &&
          Number.isInteger(d.qty) &&
          (d.qty as number) > 0
      )
      .slice(0, 40)
      .map((d) => ({
        id: d.id.trim(),
        ...(typeof d.name === 'string' && d.name.trim() ? { name: d.name.trim().slice(0, 120) } : {}),
        qty: Math.min(d.qty, 50),
        ...(typeof d.notes === 'string' && d.notes.trim() ? { notes: d.notes.trim().slice(0, 120) } : {}),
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

    const systemInstruction = buildSystemInstruction(liveCtx, {
      isDineIn,
      tableNumber,
      autoOrderEnabled,
      storeOpenForMode,
      canAutoOrder,
      cartItems: safeCart,
      currentDraft: safeDraft,
    });

    const rawHistory = Array.isArray(body.history) ? body.history : [];
    const recent: ChatHistoryTurn[] = rawHistory
      .filter(
        (t): t is ChatHistoryTurn =>
          Boolean(t) &&
          typeof t === 'object' &&
          (t.role === 'user' || t.role === 'model') &&
          typeof t.text === 'string' &&
          t.text.trim().length > 0
      )
      .slice(-20)
      .map((t) => ({ role: t.role, text: t.text.trim().slice(0, 800) }));

    while (recent[0]?.role === 'model') recent.shift();

    const response = await client.models.generateContent({
      model: config.chatModel,
      contents: [...recent, { role: 'user' as const, text: message }].map((m) => ({
        role: m.role,
        parts: [{ text: m.text }],
      })),
      config: {
        systemInstruction,
        maxOutputTokens: 768,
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
      parsed = { reply: rawText, items: [] };
    }

    const reply = (parsed.reply || '').trim() || 'How can I help you with the menu?';

    // Server-side verification of draft items — totals/taxes are ALWAYS calculated by the app.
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

    let orderPreview: VerifiedOrderPayload | null = null;
    const draftItems: DraftSnapshotItem[] = [];

    if (canAutoOrder && Array.isArray(parsed.items) && parsed.items.length > 0) {
      const itemMap = new Map<string, MenuItemRecord>(liveCtx.availableItems.map((i) => [i.id, i]));
      const verifiedItems: VerifiedOrderItem[] = [];

      for (const reqItem of parsed.items) {
        const rawId = typeof reqItem.id === 'string' ? reqItem.id.trim() : '';
        if (!rawId) continue;

        const rawQty = typeof reqItem.qty === 'number' ? reqItem.qty : 1;
        if (!Number.isFinite(rawQty) || rawQty <= 0) continue;
        const qty = Math.min(Math.max(1, Math.round(rawQty)), 50);
        const notes = typeof reqItem.notes === 'string' ? reqItem.notes.trim().slice(0, 120) : '';

        // Support combo IDs like "<itemId>-combo-2p" or base item IDs
        let baseId = rawId;
        let requestedPax: number | undefined;
        const comboSuffix = rawId.match(/^(.*)-combo-(\d+)p$/);
        if (comboSuffix) {
          baseId = comboSuffix[1];
          requestedPax = Number(comboSuffix[2]);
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
          existing.qty = Math.min(50, existing.qty + qty);
          if (notes && existing.notes !== notes) {
            existing.notes = existing.notes ? `${existing.notes}; ${notes}`.slice(0, 120) : notes;
          }
        } else {
          verifiedItems.push({
            itemId,
            name,
            price,
            qty,
            isVeg: Boolean(dbItem.isVeg),
            categoryId: dbItem.categoryId || '',
            categoryName: categoryNameById.get(dbItem.categoryId) || 'Menu',
            ...(notes ? { notes } : {}),
          });
        }
      }

      if (verifiedItems.length > 0) {
        const subtotal = verifiedItems.reduce((sum, i) => sum + i.price * i.qty, 0);
        const cgstRate = restaurant.tax?.cgstEnabled ? (restaurant.tax.cgstPercent ?? 0) / 100 : 0;
        const sgstRate = restaurant.tax?.sgstEnabled ? (restaurant.tax.sgstPercent ?? 0) / 100 : 0;
        const taxes = Math.round(subtotal * (cgstRate + sgstRate) * 100) / 100;
        const totalAmount = Math.round((subtotal + taxes) * 100) / 100;

        const combinedNotes = verifiedItems
          .filter((i) => i.notes)
          .map((i) => `${i.name}: ${i.notes}`)
          .join('; ')
          .slice(0, 200);

        for (const v of verifiedItems) {
          draftItems.push({
            id: v.itemId,
            name: v.name,
            qty: v.qty,
            ...(v.notes ? { notes: v.notes } : {}),
          });
        }

        orderPreview = {
          type: isDineIn ? 'place_dinein_order' : 'add_to_cart',
          customerName: '',
          note: combinedNotes,
          isParcel: false,
          items: verifiedItems,
          subtotal,
          taxes,
          totalAmount,
        };
      }
    }

    log('ai.chat', {
      restaurantId: restaurant.id,
      canAutoOrder,
      draftCount: draftItems.length,
      hasOrderPreview: Boolean(orderPreview),
    });

    return res.status(200).json({
      reply,
      restaurantName: restaurant.name,
      indexed: Boolean(restaurant.aiIndexMeta?.lastIndexedAt),
      canAutoOrder,
      orderAction: null,
      orderPreview,
      draftItems,
    });
  } catch (err: unknown) {
    if (err instanceof AiConfigError) {
      return res.status(503).json({ error: err.message, code: 'AI_NOT_CONFIGURED' });
    }
    logError('ai.chat', err);
    return res.status(500).json({ error: 'Failed to process your question. Please try again.' });
  }
}
