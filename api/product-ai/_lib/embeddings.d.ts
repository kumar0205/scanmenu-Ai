export interface EmbeddingResult {
  embedding: number[];
  model: string;
  dimension: number;
}

export interface BatchEmbeddingResult {
  embeddings: number[][];
  model: string;
  dimension: number;
}

export function l2Normalize(vector: number[]): number[];
export function cosineSimilarity(a: number[], b: number[]): number;
export function embedProductQuery(text: string): Promise<EmbeddingResult>;
export function embedProductDocuments(
  texts: string[],
  options?: { batchSize?: number; retries?: number }
): Promise<BatchEmbeddingResult>;

