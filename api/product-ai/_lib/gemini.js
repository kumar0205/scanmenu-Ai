/**
 * Isolated Gemini text-generation client for the ScanMenu product knowledge chatbot.
 * Supports optional PRODUCT_GEMINI_API_KEY / PRODUCT_GEMINI_CHAT_MODEL overrides
 * without altering api/ai/_lib/gemini.ts.
 */
import { GoogleGenAI, Type } from '@google/genai';
import { getProductChatConfig } from './config.js';

let cachedClient = null;
let cachedApiKey = '';

export function getProductGeminiClient() {
  const config = getProductChatConfig();
  if (!cachedClient || cachedApiKey !== config.apiKey) {
    cachedClient = new GoogleGenAI({ apiKey: config.apiKey });
    cachedApiKey = config.apiKey;
  }
  return { client: cachedClient, config };
}

export const PRODUCT_CHAT_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    reply: {
      type: Type.STRING,
      description: 'Concise, grounded answer to the user based ONLY on the provided ScanMenu product knowledge context (2-5 short lines or clean bullets).',
    },
    grounded: {
      type: Type.BOOLEAN,
      description: 'True if the answer is directly supported by the supplied product knowledge context; false if the context did not contain the requested fact.',
    },
    suggestedQuestions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Up to 3 short, relevant follow-up questions about ScanMenu supported by the knowledge base.',
    },
  },
  required: ['reply', 'grounded'],
};

function isRetryableError(err) {
  const status = err?.status ?? err?.code ?? 0;
  if (status === 429 || status === 500 || status === 503 || status === 504) return true;
  const msg = String(err?.message || '').toLowerCase();
  return (
    msg.includes('temporarily unavailable') ||
    msg.includes('overloaded') ||
    msg.includes('503')
  );
}

export function isQuotaError(err) {
  const status = err?.status ?? err?.code ?? 0;
  if (status === 429) return true;
  const msg = String(err?.message || '').toLowerCase();
  return msg.includes('resource_exhausted') || msg.includes('quota');
}

export async function generateProductAnswer({ systemInstruction, prompt, retries = 1 }) {
  const { client, config } = getProductGeminiClient();
  let lastErr;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await client.models.generateContent({
        model: config.chatModel,
        contents: prompt,
        config: {
          systemInstruction,
          temperature: 0.2,
          maxOutputTokens: 600,
          responseMimeType: 'application/json',
          responseSchema: PRODUCT_CHAT_RESPONSE_SCHEMA,
        },
      });

      const rawText = response.text?.trim() || '';
      if (!rawText) {
        throw new Error('EMPTY_MODEL_RESPONSE');
      }

      return { rawText, model: config.chatModel };
    } catch (err) {
      lastErr = err;
      if (attempt >= retries || !isRetryableError(err) || isQuotaError(err)) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 400 * Math.pow(2, attempt)));
    }
  }

  throw lastErr;
}

