/**
 * Configuration for the isolated ScanMenu product knowledge base & chat pipeline.
 * Kept strictly separate from the restaurant AI assistant (api/ai/*).
 */

export const PRODUCT_KNOWLEDGE_COLLECTION = 'scanmenu_product_knowledge';
export const PRODUCT_META_COLLECTION = 'product_ai_meta';
export const PRODUCT_META_DOC_ID = 'current';
export const DEFAULT_KB_DIR = 'docs/product-kb';

export const DEFAULT_CHAT_MODEL = 'gemini-2.5-flash';
export const DEFAULT_EMBEDDING_MODEL = 'gemini-embedding-001';
export const DEFAULT_EMBEDDING_DIM = 768;
export const DEFAULT_MAX_CHUNK_CHARS = 1400;
export const DEFAULT_CHUNK_OVERLAP_CHARS = 180;

// Chat & retrieval guardrails
export const MAX_MESSAGE_LENGTH = 500;
export const MAX_HISTORY_TURNS = 6;
export const MAX_HISTORY_CHARS_PER_TURN = 600;
export const MAX_TOTAL_HISTORY_CHARS = 2400;
export const DEFAULT_TOP_K = 5;
export const DEFAULT_MIN_SCORE = 0.55;
export const RATE_WINDOW_MS = 60_000;
export const RATE_LIMIT_MAX = 15;

export class ProductAiConfigError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ProductAiConfigError';
  }
}

function getServerGeminiApiKey() {
  const apiKey = (
    process.env.PRODUCT_GEMINI_API_KEY ||
    process.env.GEMINI_API_KEY ||
    ''
  ).trim();

  if (!apiKey) {
    throw new ProductAiConfigError(
      'Product AI assistant is not configured (missing PRODUCT_GEMINI_API_KEY or GEMINI_API_KEY on server).'
    );
  }
  return apiKey;
}

export function getProductEmbeddingConfig() {
  const apiKey = getServerGeminiApiKey();

  const embeddingModel = (
    process.env.PRODUCT_GEMINI_EMBEDDING_MODEL ||
    process.env.GEMINI_EMBEDDING_MODEL ||
    DEFAULT_EMBEDDING_MODEL
  ).trim();

  const rawDim = process.env.PRODUCT_GEMINI_EMBEDDING_DIM?.trim();
  let embeddingDim = DEFAULT_EMBEDDING_DIM;
  if (rawDim) {
    const parsed = Number.parseInt(rawDim, 10);
    if (!Number.isInteger(parsed) || parsed < 64 || parsed > 3072) {
      throw new ProductAiConfigError(
        `Invalid PRODUCT_GEMINI_EMBEDDING_DIM "${rawDim}". Expected an integer between 64 and 3072.`
      );
    }
    embeddingDim = parsed;
  }

  return {
    apiKey,
    embeddingModel,
    embeddingDim,
  };
}

export function getProductChatConfig() {
  const apiKey = getServerGeminiApiKey();
  const chatModel = (
    process.env.PRODUCT_GEMINI_CHAT_MODEL ||
    process.env.GEMINI_CHAT_MODEL ||
    DEFAULT_CHAT_MODEL
  ).trim();

  const embedding = getProductEmbeddingConfig();

  return {
    apiKey,
    chatModel,
    embeddingModel: embedding.embeddingModel,
    embeddingDim: embedding.embeddingDim,
  };
}
