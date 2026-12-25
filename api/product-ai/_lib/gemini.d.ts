import type { ProductChatConfig } from './config.js';

export const PRODUCT_CHAT_RESPONSE_SCHEMA: Record<string, unknown>;

export function getProductGeminiClient(): {
  client: unknown;
  config: ProductChatConfig;
};

export function isQuotaError(err: unknown): boolean;

export function generateProductAnswer(params: {
  systemInstruction: string;
  prompt: string;
  retries?: number;
}): Promise<{ rawText: string; model: string }>;

