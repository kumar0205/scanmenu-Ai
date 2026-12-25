import { getGeminiClient } from './gemini.js';

export type EmbeddingTaskType = 'RETRIEVAL_DOCUMENT' | 'RETRIEVAL_QUERY';

export async function embedText(text: string, taskType: EmbeddingTaskType = 'RETRIEVAL_QUERY'): Promise<number[]> {
  const { client, config } = getGeminiClient();
  const response = await client.models.embedContent({
    model: config.embeddingModel,
    contents: text,
    config: { taskType },
  });

  const values = response.embeddings?.[0]?.values;
  if (!Array.isArray(values) || values.length === 0) {
    throw new Error('Gemini embedding response did not contain vector values.');
  }
  return values;
}

export async function embedTexts(
  texts: string[],
  taskType: EmbeddingTaskType = 'RETRIEVAL_DOCUMENT'
): Promise<number[][]> {
  if (texts.length === 0) return [];
  const { client, config } = getGeminiClient();
  const BATCH_SIZE = 15;
  const allVectors: number[][] = [];

  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    const batch = texts.slice(i, i + BATCH_SIZE);
    const response = await client.models.embedContent({
      model: config.embeddingModel,
      contents: batch,
      config: { taskType },
    });

    const embeddings = response.embeddings ?? [];
    if (embeddings.length !== batch.length) {
      throw new Error(`Expected ${batch.length} embeddings, received ${embeddings.length}.`);
    }

    for (const emb of embeddings) {
      if (!Array.isArray(emb.values) || emb.values.length === 0) {
        throw new Error('Gemini batch embedding returned an empty vector.');
      }
      allVectors.push(emb.values);
    }
  }

  return allVectors;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (!a.length || !b.length || a.length !== b.length) return 0;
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

