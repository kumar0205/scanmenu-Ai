/**
 * Vercel Serverless Function: POST /api/product-chat
 *
 * Isolated ScanMenu product knowledge chatbot powered ONLY by the
 * `scanmenu_product_knowledge` Firestore vector collection.
 * Does NOT touch restaurant menus, orders, or api/ai/* routes.
 */
import { log, logError } from './_lib/logger.js';
import {
  DEFAULT_MIN_SCORE,
  DEFAULT_TOP_K,
  MAX_HISTORY_CHARS_PER_TURN,
  MAX_HISTORY_TURNS,
  MAX_MESSAGE_LENGTH,
  MAX_TOTAL_HISTORY_CHARS,
  PRODUCT_KNOWLEDGE_COLLECTION,
  RATE_LIMIT_MAX,
  RATE_WINDOW_MS,
  ProductAiConfigError,
} from './product-ai/_lib/config.js';
import { retrieveProductChunks } from './product-ai/_lib/indexing.js';
import { generateProductAnswer, isQuotaError } from './product-ai/_lib/gemini.js';
import {
  DEFAULT_SUGGESTED_QUESTIONS,
  FALLBACK_UNGROUNDED_REPLY,
  GREETING_REPLY,
  THANKS_REPLY,
  buildProductGroundedPrompt,
  buildProductSystemInstruction,
  type ProductHistoryTurn,
} from './product-ai/_lib/prompts.js';

interface ApiRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (data: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

interface ModelProductReply {
  reply?: unknown;
  grounded?: unknown;
  suggestedQuestions?: unknown;
}

// Per-instance sliding-window rate limiter (15 requests / 60s per IP)
const rateBuckets = new Map<string, number[]>();

function checkRateLimit(ipKey: string): { limited: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const timestamps = (rateBuckets.get(ipKey) || []).filter((t) => now - t < RATE_WINDOW_MS);

  if (timestamps.length >= RATE_LIMIT_MAX) {
    rateBuckets.set(ipKey, timestamps);
    const oldest = timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((RATE_WINDOW_MS - (now - oldest)) / 1000));
    return { limited: true, retryAfterSeconds };
  }

  timestamps.push(now);
  rateBuckets.set(ipKey, timestamps);

  if (rateBuckets.size > 500) {
    for (const [key, bucket] of rateBuckets.entries()) {
      if (bucket.every((t) => now - t >= RATE_WINDOW_MS)) {
        rateBuckets.delete(key);
      }
    }
  }

  return { limited: false, retryAfterSeconds: 0 };
}

function getClientIp(headers: Record<string, string | string[] | undefined>): string {
  const fwd = headers['x-forwarded-for'];
  const raw = Array.isArray(fwd) ? fwd[0] : fwd;
  if (raw) {
    const first = raw.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = headers['x-real-ip'];
  const ip = Array.isArray(realIp) ? realIp[0] : realIp;
  return ip?.trim() || 'unknown';
}

function parseBody(rawBody: unknown): Record<string, unknown> | null {
  if (rawBody === undefined || rawBody === null) return {};
  if (typeof rawBody === 'string') {
    if (!rawBody.trim()) return {};
    try {
      const parsed = JSON.parse(rawBody);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : null;
    } catch {
      return null;
    }
  }
  if (typeof rawBody === 'object' && !Array.isArray(rawBody)) {
    return rawBody as Record<string, unknown>;
  }
  return null;
}

function sanitizeHistory(rawHistory: unknown): { ok: true; history: ProductHistoryTurn[] } | { ok: false; error: string } {
  if (rawHistory === undefined || rawHistory === null) {
    return { ok: true, history: [] };
  }
  if (!Array.isArray(rawHistory)) {
    return { ok: false, error: 'history must be an array of { role, text } turns.' };
  }

  const validTurns: ProductHistoryTurn[] = [];
  for (const item of rawHistory) {
    if (!item || typeof item !== 'object') continue;
    const role = (item as { role?: unknown }).role;
    const text = (item as { text?: unknown }).text;
    if ((role !== 'user' && role !== 'model') || typeof text !== 'string') continue;
    const cleaned = text.trim();
    if (!cleaned) continue;
    validTurns.push({
      role,
      text: cleaned.slice(0, MAX_HISTORY_CHARS_PER_TURN),
    });
  }

  // Keep only the most recent turns within turn count and total character limits
  const recent = validTurns.slice(-MAX_HISTORY_TURNS);
  const bounded: ProductHistoryTurn[] = [];
  let totalChars = 0;

  for (let i = recent.length - 1; i >= 0; i--) {
    const turn = recent[i];
    if (totalChars + turn.text.length > MAX_TOTAL_HISTORY_CHARS && bounded.length > 0) {
      break;
    }
    const remaining = Math.max(1, MAX_TOTAL_HISTORY_CHARS - totalChars);
    const clippedText = turn.text.length > remaining ? turn.text.slice(0, remaining) : turn.text;
    bounded.unshift({ role: turn.role, text: clippedText });
    totalChars += clippedText.length;
  }

  return { ok: true, history: bounded };
}

function isPureGreeting(message: string): boolean {
  return /^(hi|hello|hey|hii|heya|namaste|good\s+(morning|afternoon|evening))[!. ]*$/i.test(message);
}

function isPureThanks(message: string): boolean {
  return /^(thanks|thank\s+you|thx|ty|appreciate\s+it)[!. ]*$/i.test(message);
}

function buildRetrievalQuery(message: string, history: ProductHistoryTurn[]): string {
  const words = message.split(/\s+/).filter(Boolean);
  const looksFollowUp =
    words.length <= 5 || /\b(it|that|this|they|them|those|these|more|also)\b/i.test(message);

  if (!looksFollowUp || history.length === 0) {
    return message;
  }

  const lastUserTurn = [...history].reverse().find((t) => t.role === 'user');
  if (!lastUserTurn) return message;
  return `${lastUserTurn.text}\n${message}`.slice(0, 600);
}

function sanitizeSuggestions(raw: unknown): string[] {
  if (!Array.isArray(raw)) return DEFAULT_SUGGESTED_QUESTIONS;
  const cleaned = raw
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim().slice(0, 80))
    .filter(Boolean)
    .slice(0, 3);
  return cleaned.length > 0 ? cleaned : [];
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  const clientIp = getClientIp(req.headers);
  const rate = checkRateLimit(clientIp);
  if (rate.limited) {
    res.setHeader('Retry-After', String(rate.retryAfterSeconds));
    return res.status(429).json({
      error: 'Too many requests. Please wait a moment and try again.',
      code: 'RATE_LIMITED',
      retryAfterSeconds: rate.retryAfterSeconds,
    });
  }

  const body = parseBody(req.body);
  if (!body) {
    return res.status(400).json({ error: 'Request body must be a valid JSON object.' });
  }

  const rawMessage = body.message;
  if (typeof rawMessage !== 'string') {
    return res.status(400).json({ error: 'message is required and must be a string.' });
  }

  const message = rawMessage.trim();
  if (!message) {
    return res.status(400).json({ error: 'message cannot be empty.' });
  }
  if (message.length > MAX_MESSAGE_LENGTH) {
    return res.status(400).json({
      error: `message must be ${MAX_MESSAGE_LENGTH} characters or fewer.`,
    });
  }

  const historyResult = sanitizeHistory(body.history);
  if (!historyResult.ok) {
    return res.status(400).json({ error: historyResult.error });
  }
  const safeHistory = historyResult.history;

  // Deterministic lightweight responses for pure greetings / thanks
  if (isPureGreeting(message)) {
    return res.status(200).json({
      reply: GREETING_REPLY,
      grounded: true,
      suggestedQuestions: DEFAULT_SUGGESTED_QUESTIONS,
    });
  }
  if (isPureThanks(message)) {
    return res.status(200).json({
      reply: THANKS_REPLY,
      grounded: true,
      suggestedQuestions: DEFAULT_SUGGESTED_QUESTIONS,
    });
  }

  try {
    const retrievalQuery = buildRetrievalQuery(message, safeHistory);
    const { chunks, indexed, totalCandidates } = await retrieveProductChunks(retrievalQuery, {
      topK: DEFAULT_TOP_K,
      minScore: DEFAULT_MIN_SCORE,
    });

    if (!indexed) {
      logError('product_ai.chat', new Error(`Collection ${PRODUCT_KNOWLEDGE_COLLECTION} is empty.`));
      return res.status(503).json({
        error: 'The ScanMenu product knowledge base is not indexed yet. Please try again later.',
        code: 'KB_NOT_INDEXED',
      });
    }

    if (chunks.length === 0) {
      log('product_ai.chat', {
        collection: PRODUCT_KNOWLEDGE_COLLECTION,
        totalCandidates,
        matchedChunks: 0,
        grounded: false,
        historyTurns: safeHistory.length,
      });
      return res.status(200).json({
        reply: FALLBACK_UNGROUNDED_REPLY,
        grounded: false,
        suggestedQuestions: DEFAULT_SUGGESTED_QUESTIONS,
      });
    }

    const systemInstruction = buildProductSystemInstruction();
    const prompt = buildProductGroundedPrompt({
      chunks,
      history: safeHistory,
      message,
    });

    const { rawText, model } = await generateProductAnswer({
      systemInstruction,
      prompt,
    });

    let parsed: ModelProductReply;
    try {
      parsed = JSON.parse(rawText) as ModelProductReply;
    } catch {
      parsed = { reply: rawText, grounded: true };
    }

    const reply =
      typeof parsed.reply === 'string' && parsed.reply.trim()
        ? parsed.reply.trim()
        : FALLBACK_UNGROUNDED_REPLY;
    const grounded = typeof parsed.grounded === 'boolean' ? parsed.grounded : true;
    const suggestedQuestions = sanitizeSuggestions(parsed.suggestedQuestions);

    log('product_ai.chat', {
      collection: PRODUCT_KNOWLEDGE_COLLECTION,
      model,
      totalCandidates,
      matchedChunks: chunks.length,
      topScore: Number(chunks[0].score.toFixed(4)),
      grounded,
      historyTurns: safeHistory.length,
    });

    return res.status(200).json({
      reply,
      grounded,
      suggestedQuestions,
    });
  } catch (err: unknown) {
    if (err instanceof ProductAiConfigError) {
      return res.status(503).json({
        error: 'Product AI assistant is not configured on the server yet.',
        code: 'AI_NOT_CONFIGURED',
      });
    }
    if (isQuotaError(err)) {
      return res.status(429).json({
        error: 'The assistant is busy right now. Please wait a moment and try again.',
        code: 'AI_RATE_LIMITED',
      });
    }
    if (err instanceof Error && err.message === 'EMPTY_MODEL_RESPONSE') {
      return res.status(502).json({
        error: 'The assistant could not generate a response. Please try again.',
        code: 'EMPTY_MODEL_RESPONSE',
      });
    }
    logError('product_ai.chat', err);
    return res.status(500).json({
      error: 'Failed to process your question. Please try again.',
      code: 'INTERNAL_ERROR',
    });
  }
}

