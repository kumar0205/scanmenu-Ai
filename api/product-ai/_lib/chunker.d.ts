export interface ProductKnowledgeChunk {
  chunkId: string;
  docId: string;
  docTitle: string;
  category: string;
  audience: string[];
  sourcePath: string;
  sourceFiles: string[];
  sectionTitle: string;
  partIndex: number;
  partTotal: number;
  content: string;
  embeddingText: string;
  bodyHash: string;
  contentHash: string;
  charCount: number;
}

export interface ProductKnowledgeDocumentSummary {
  docId: string;
  docTitle: string;
  category: string;
  sourcePath: string;
  chunkCount: number;
}

export interface LoadedProductKnowledgeBase {
  sourceDir: string;
  documents: ProductKnowledgeDocumentSummary[];
  chunks: ProductKnowledgeChunk[];
  duplicatesSkipped: number;
}

export function normalizeText(text: string): string;
export function sha256(text: string): string;
export function slugify(input: string, maxLen?: number): string;
export function parseFrontmatter(raw: string): { metadata: Record<string, string>; body: string };
export function splitOversizedSection(text: string, maxChars?: number, overlapChars?: number): string[];
export function chunkMarkdownDocument(params: {
  filePath: string;
  relativePath?: string;
  rawContent: string;
  maxChars?: number;
  overlapChars?: number;
}): ProductKnowledgeDocumentSummary & { chunks: ProductKnowledgeChunk[] };
export function loadAndChunkKnowledgeBase(
  kbDir: string,
  options?: { maxChars?: number; overlapChars?: number; rootDir?: string }
): LoadedProductKnowledgeBase;

