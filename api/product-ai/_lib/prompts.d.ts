import type { RetrievedProductChunk } from './indexing.js';

export interface ProductHistoryTurn {
  role: 'user' | 'model';
  text: string;
}

export const DEFAULT_SUGGESTED_QUESTIONS: string[];
export const GREETING_REPLY: string;
export const THANKS_REPLY: string;
export const FALLBACK_UNGROUNDED_REPLY: string;

export function buildProductSystemInstruction(): string;
export function buildProductGroundedPrompt(params: {
  chunks: RetrievedProductChunk[];
  history: ProductHistoryTurn[];
  message: string;
}): string;

