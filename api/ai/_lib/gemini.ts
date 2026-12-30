import { GoogleGenAI } from '@google/genai';

export interface GeminiConfig {
  apiKey: string;
  chatModel: string;
  embeddingModel: string;
}

export class AiConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AiConfigError';
  }
}

export function getGeminiConfig(): GeminiConfig {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || '';
  if (!apiKey) {
    throw new AiConfigError('AI assistant is not configured yet (missing GEMINI_API_KEY on server).');
  }

  return {
    apiKey,
    chatModel: process.env.GEMINI_CHAT_MODEL?.trim() || process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash',
    embeddingModel: process.env.GEMINI_EMBEDDING_MODEL?.trim() || 'gemini-embedding-001',
  };
}

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey = '';

export function getGeminiClient(): { client: GoogleGenAI; config: GeminiConfig } {
  const config = getGeminiConfig();
  if (!cachedClient || cachedApiKey !== config.apiKey) {
    cachedClient = new GoogleGenAI({ apiKey: config.apiKey });
    cachedApiKey = config.apiKey;
  }
  return { client: cachedClient, config };
}

