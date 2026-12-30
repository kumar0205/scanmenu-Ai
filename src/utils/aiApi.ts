import { auth } from '../firebase/config';
import { isPreviewRestaurantId, isPreviewSlug } from '../lib/previewData';
import { previewStore } from '../lib/previewStore';
import { getPreviewAiChatReply } from './previewAiChat';

export interface AiCartSnapshotItem {
  itemId: string;
  name?: string;
  qty: number;
  price?: number;
}

export interface AiChatHistoryTurn {
  role: 'user' | 'model';
  text: string;
}

export interface AiDraftItem {
  id: string;
  name?: string;
  qty: number;
  notes?: string;
}

export interface AiOrderItem {
  itemId: string;
  name: string;
  price: number;
  qty: number;
  isVeg: boolean;
  categoryId: string;
  categoryName: string;
  notes?: string;
}

export interface AiOrderPayload {
  type: 'place_dinein_order' | 'add_to_cart';
  customerName: string;
  note: string;
  isParcel: boolean;
  items: AiOrderItem[];
  subtotal: number;
  taxes: number;
  totalAmount: number;
}

export interface AiChatRequest {
  restaurantSlug: string;
  message: string;
  isDineIn: boolean;
  tableNumber?: string;
  cart?: AiCartSnapshotItem[];
  history?: AiChatHistoryTurn[];
  currentDraft?: AiDraftItem[];
}

export interface AiChatResponse {
  reply: string;
  restaurantName: string;
  indexed: boolean;
  canAutoOrder: boolean;
  orderAction: AiOrderPayload | null;
  orderPreview: AiOrderPayload | null;
  draftItems?: AiDraftItem[];
}

export interface AiIndexMeta {
  lastIndexedAt?: unknown;
  categoryCount?: number;
  chunkCount?: number;
  itemCount?: number;
  model?: string;
  indexRunId?: string;
}

export interface AiIndexStatusResponse {
  ok: boolean;
  restaurantId: string;
  aiIndexMeta: AiIndexMeta | null;
}

export interface AiIndexResultResponse {
  ok: boolean;
  restaurantId: string;
  restaurantName: string;
  categoryCount: number;
  chunkCount: number;
  itemCount: number;
  removedStaleChunks: number;
  model: string;
  indexedAt: string;
}

export class AiApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'AiApiError';
    this.status = status;
    this.code = code;
  }
}

async function parseErrorResponse(res: Response, fallback: string): Promise<AiApiError> {
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    return new AiApiError(
      `API endpoint returned ${res.status} (non-JSON response). Make sure /api/ai routes are running.`,
      res.status,
      'NON_JSON_RESPONSE'
    );
  }
  try {
    const data = await res.json();
    const message = typeof data?.error === 'string' && data.error.trim() ? data.error : fallback;
    const code = typeof data?.code === 'string' ? data.code : undefined;
    return new AiApiError(message, res.status, code);
  } catch {
    return new AiApiError(fallback, res.status);
  }
}

async function parseJsonResponse<T>(res: Response, fallback: string): Promise<T> {
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new AiApiError(
      'AI API route is not reachable (received HTML instead of JSON). Run with Vercel dev or restart Vite dev server.',
      res.status || 502,
      'API_UNAVAILABLE'
    );
  }
  try {
    return (await res.json()) as T;
  } catch {
    throw new AiApiError(fallback, res.status || 502);
  }
}

async function getBearerHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user || user.isAnonymous) {
    throw new AiApiError('Please sign in as the restaurant owner to manage AI indexing.', 401, 'UNAUTHORIZED');
  }
  const token = await user.getIdToken();
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

export async function sendAiChatMessage(payload: AiChatRequest): Promise<AiChatResponse> {
  const isLocalPreviewSlug =
    isPreviewSlug(payload.restaurantSlug) ||
    (typeof window !== 'undefined' &&
      Boolean(localStorage.getItem('scanmenu_preview_v1_restaurant')) &&
      previewStore.getRestaurant().slug.toLowerCase() === payload.restaurantSlug.trim().toLowerCase());

  if (isLocalPreviewSlug) {
    await new Promise((resolve) => setTimeout(resolve, 250));
    return getPreviewAiChatReply(payload);
  }

  const res = await fetch('/api/ai/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    throw await parseErrorResponse(res, 'Could not reach the menu assistant right now. Please try again.');
  }

  return parseJsonResponse<AiChatResponse>(res, 'Could not reach the menu assistant right now. Please try again.');
}

export async function fetchAiIndexStatus(restaurantId: string): Promise<AiIndexStatusResponse> {
  if (isPreviewRestaurantId(restaurantId)) {
    const r = previewStore.getRestaurant();
    return {
      ok: true,
      restaurantId,
      aiIndexMeta: r.aiIndexMeta ?? null,
    };
  }

  const headers = await getBearerHeaders();
  const res = await fetch(`/api/ai/index-menu?restaurantId=${encodeURIComponent(restaurantId)}`, {
    method: 'GET',
    headers,
  });

  if (!res.ok) {
    throw await parseErrorResponse(res, 'Failed to load AI index status.');
  }

  return parseJsonResponse<AiIndexStatusResponse>(res, 'Failed to load AI index status.');
}

export async function indexRestaurantMenuForAi(restaurantId: string): Promise<AiIndexResultResponse> {
  if (isPreviewRestaurantId(restaurantId)) {
    await new Promise((resolve) => setTimeout(resolve, 250));
    return {
      ok: true,
      ...previewStore.indexMenuForAi(),
    };
  }

  const headers = await getBearerHeaders();
  const res = await fetch('/api/ai/index-menu', {
    method: 'POST',
    headers,
    body: JSON.stringify({ restaurantId }),
  });

  if (!res.ok) {
    throw await parseErrorResponse(res, 'Failed to index menu for AI.');
  }

  return parseJsonResponse<AiIndexResultResponse>(res, 'Failed to index menu for AI.');
}

export function formatAiIndexedAt(value: unknown): string | null {
  if (!value) return null;

  if (typeof value === 'string') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d.toLocaleString();
  }

  if (typeof value === 'number') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d.toLocaleString();
  }

  if (typeof value === 'object') {
    const obj = value as { toDate?: () => Date; seconds?: number; _seconds?: number };
    if (typeof obj.toDate === 'function') {
      const d = obj.toDate();
      return Number.isNaN(d.getTime()) ? null : d.toLocaleString();
    }
    const sec = typeof obj.seconds === 'number' ? obj.seconds : typeof obj._seconds === 'number' ? obj._seconds : null;
    if (sec !== null) {
      const d = new Date(sec * 1000);
      return Number.isNaN(d.getTime()) ? null : d.toLocaleString();
    }
  }

  return null;
}

