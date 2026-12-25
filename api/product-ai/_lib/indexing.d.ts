import type { ProductKnowledgeDocumentSummary } from './chunker.js';

export interface ProductIndexSummary {
  dryRun: boolean;
  collection: string;
  sourceDir: string;
  docCount: number;
  chunkCount: number;
  embeddedCount?: number;
  toEmbedCount?: number;
  skippedUnchangedCount: number;
  duplicatesSkipped: number;
  removedStaleChunks?: number;
  staleToRemoveCount?: number;
  embeddingModel: string;
  embeddingDim: number;
  indexRunId?: string;
  documents: ProductKnowledgeDocumentSummary[];
  chunkIds?: string[];
}

export interface RetrievedProductChunk {
  id: string;
  docId: string;
  docTitle: string;
  category: string;
  sourcePath: string;
  sectionTitle: string;
  content: string;
  score: number;
}

export function invalidateProductKnowledgeCache(): void;
export function getProductKnowledgeMeta(): Promise<Record<string, unknown> | null>;
export function indexProductKnowledgeBase(options?: {
  kbDir?: string;
  rootDir?: string;
  force?: boolean;
  prune?: boolean;
  dryRun?: boolean;
  skipRemoteCheck?: boolean;
  maxChars?: number;
  overlapChars?: number;
}): Promise<ProductIndexSummary>;
export function retrieveProductChunks(
  query: string,
  options?: { topK?: number; minScore?: number }
): Promise<{
  chunks: RetrievedProductChunk[];
  indexed: boolean;
  totalCandidates: number;
}>;

