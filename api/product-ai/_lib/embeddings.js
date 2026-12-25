/**
 * Isolated Gemini embedding helpers for the ScanMenu product knowledge base.
 * Reuses the installed @google/genai SDK with configurable outputDimensionality
 * and L2 normalization. Does NOT modify api/ai/_lib/embeddings.ts.
 */
import { GoogleGenAI } from '@google/genai';
import { getProductEmbeddingConfig } from './config.js';

let cachedClient = null;
let cachedApiKey = '';

function getClient() {
  const config = getProductEmbeddingConfig();
  if (!cachedClient || cachedApiKey !== config.apiKey) {
    cachedClient = new GoogleGenAI({ apiKey: config.apiKey });
    cachedApiKey = config.apiKey;
  }
  return { client: cachedClient, config };
}

export function l2Normalize(vector) {
  let normSq = 0;
  for (let i = 0; i < vector.length; i++) {
    normSq += vector[i] * vector[i];
  }
  const norm = Math.sqrt(normSq);
  if (norm === 0) return vector.slice();
  return vector.map((v) => v / norm);
}

export function cosineSimilarity(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || !a.length || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    const va = a[i];
    const vb = b[i];
    dot += va * vb;
    normA += va * va;
    normB += vb * vb;
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

function isRetryableError(err) {
  const status = err?.status ?? err?.code ?? 0;
  if (status === 429 || status === 500 || status === 503 || status === 504) return true;
  const msg = String(err?.message || '').toLowerCase();
  return msg.includes('rate limit') || msg.includes('quota') || msg.includes('temporarily unavailable') || msg.includes('429') || msg.includes('503');
}

async function withRetry(fn, retries = 3) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (attempt >= retries || !isRetryableError(err)) {
        throw err;
      }
      const delayMs = Math.min(8000, 500 * Math.pow(2, attempt));
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastErr;
}

export async function embedProductQuery(text) {
  const { client, config } = getClient();
  const response = await withRetry(() =>
    client.models.embedContent({
      model: config.embeddingModel,
      contents: text,
      config: {
        taskType: 'RETRIEVAL_QUERY',
        outputDimensionality: config.embeddingDim,
      },
    })
  );

  const values = response.embeddings?.[0]?.values;
  if (!Array.isArray(values) || values.length === 0) {
    throw new Error('Gemini embedding response did not contain vector values.');
  }
  return {
    embedding: l2Normalize(values),
    model: config.embeddingModel,
    dimension: values.length,
  };
}

export async function embedProductDocuments(texts, { batchSize = 15, retries = 3 } = {}) {
  if (!Array.isArray(texts) || texts.length === 0) {
    const config = getProductEmbeddingConfig();
    return {
      embeddings: [],
      model: config.embeddingModel,
      dimension: config.embeddingDim,
    };
  }

  const { client, config } = getClient();
  const allVectors = [];

  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    const response = await withRetry(
      () =>
        client.models.embedContent({
          model: config.embeddingModel,
          contents: batch,
          config: {
            taskType: 'RETRIEVAL_DOCUMENT',
            outputDimensionality: config.embeddingDim,
          },
        }),
      retries
    );

    const embeddings = response.embeddings ?? [];
    if (embeddings.length !== batch.length) {
      throw new Error(`Expected ${batch.length} embeddings, received ${embeddings.length}.`);
    }

    for (const emb of embeddings) {
      if (!Array.isArray(emb.values) || emb.values.length === 0) {
        throw new Error('Gemini batch embedding returned an empty vector.');
      }
      if (emb.values.length !== config.embeddingDim) {
        throw new Error(
          `Expected embedding dimension ${config.embeddingDim}, received ${emb.values.length}.`
        );
      }
      allVectors.push(l2Normalize(emb.values));
    }
  }

  return {
    embeddings: allVectors,
    model: config.embeddingModel,
    dimension: config.embeddingDim,
  };
}

