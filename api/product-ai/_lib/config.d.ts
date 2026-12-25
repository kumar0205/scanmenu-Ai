export const PRODUCT_KNOWLEDGE_COLLECTION: string;
export const PRODUCT_META_COLLECTION: string;
export const PRODUCT_META_DOC_ID: string;
export const DEFAULT_KB_DIR: string;

export const DEFAULT_CHAT_MODEL: string;
export const DEFAULT_EMBEDDING_MODEL: string;
export const DEFAULT_EMBEDDING_DIM: number;
export const DEFAULT_MAX_CHUNK_CHARS: number;
export const DEFAULT_CHUNK_OVERLAP_CHARS: number;

export const MAX_MESSAGE_LENGTH: number;
export const MAX_HISTORY_TURNS: number;
export const MAX_HISTORY_CHARS_PER_TURN: number;
export const MAX_TOTAL_HISTORY_CHARS: number;
export const DEFAULT_TOP_K: number;
export const DEFAULT_MIN_SCORE: number;
export const RATE_WINDOW_MS: number;
export const RATE_LIMIT_MAX: number;

export interface ProductEmbeddingConfig {
  apiKey: string;
  embeddingModel: string;
  embeddingDim: number;
}

export interface ProductChatConfig extends ProductEmbeddingConfig {
  chatModel: string;
}

export class ProductAiConfigError extends Error {
  constructor(message: string);
}

export function getProductEmbeddingConfig(): ProductEmbeddingConfig;
export function getProductChatConfig(): ProductChatConfig;
