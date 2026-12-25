/**
 * Isolated Firestore vector indexing and retrieval for the ScanMenu product knowledge base.
 * Reuses api/_lib/firebase.js and api/_lib/logger.js without modifying restaurant chatbot code.
 *
 * Collections (strictly isolated from restaurants/*):
 *   - scanmenu_product_knowledge/{chunkId}
 *   - product_ai_meta/current
 */
import { getDb, FieldValue } from '../../_lib/firebase.js';
import { log } from '../../_lib/logger.js';
import {
  DEFAULT_KB_DIR,
  PRODUCT_KNOWLEDGE_COLLECTION,
  PRODUCT_META_COLLECTION,
  PRODUCT_META_DOC_ID,
  getProductEmbeddingConfig,
} from './config.js';
import { loadAndChunkKnowledgeBase } from './chunker.js';
import { embedProductDocuments, embedProductQuery, cosineSimilarity } from './embeddings.js';

const FIRESTORE_BATCH_LIMIT = 450;
const CACHE_TTL_MS = 10 * 60 * 1000;

let cachedChunks = null;
let cachedAt = 0;

export function invalidateProductKnowledgeCache() {
  cachedChunks = null;
  cachedAt = 0;
}

export async function getProductKnowledgeMeta() {
  const snap = await getDb()
    .collection(PRODUCT_META_COLLECTION)
    .doc(PRODUCT_META_DOC_ID)
    .get();
  return snap.exists ? snap.data() : null;
}

/**
 * Repeatable idempotent ingestion into product_ai_knowledge:
 * - Deterministic chunk IDs guarantee upsert semantics (no duplicate records).
 * - Exact body-hash deduplication skips duplicate sections across documents.
 * - Unchanged chunks (matching contentHash + model + dimension) skip re-embedding unless force=true.
 * - Stale chunks removed in the same batched write pass after all embeddings succeed.
 */
export async function indexProductKnowledgeBase({
  kbDir = DEFAULT_KB_DIR,
  rootDir = process.cwd(),
  force = false,
  prune = true,
  dryRun = false,
  skipRemoteCheck = false,
  maxChars,
  overlapChars,
} = {}) {
  const loaded = loadAndChunkKnowledgeBase(kbDir, {
    rootDir,
    ...(maxChars ? { maxChars } : {}),
    ...(overlapChars !== undefined ? { overlapChars } : {}),
  });

  const config = !dryRun || !skipRemoteCheck
    ? (() => {
        try {
          return getProductEmbeddingConfig();
        } catch (err) {
          if (dryRun) return null;
          throw err;
        }
      })()
    : null;

  const targetModel = config?.embeddingModel ?? 'dry-run';
  const targetDim = config?.embeddingDim ?? 0;

  // Read existing index state for diff-based upsert & duplicate/stale cleanup
  let existingDocs = new Map();
  let db = null;
  let knowledgeCol = null;

  if (!(dryRun && skipRemoteCheck)) {
    db = getDb();
    knowledgeCol = db.collection(PRODUCT_KNOWLEDGE_COLLECTION);
    const existingSnap = await knowledgeCol.get();
    for (const doc of existingSnap.docs) {
      existingDocs.set(doc.id, { ref: doc.ref, data: doc.data() });
    }
  }

  const chunksToEmbed = [];
  const unchangedChunks = [];

  for (const chunk of loaded.chunks) {
    const existing = existingDocs.get(chunk.chunkId)?.data;
    const isSameContent =
      existing &&
      existing.contentHash === chunk.contentHash &&
      existing.embeddingModel === targetModel &&
      existing.embeddingDim === targetDim &&
      Array.isArray(existing.embedding) &&
      existing.embedding.length === targetDim;

    if (!force && isSameContent) {
      unchangedChunks.push(chunk);
    } else {
      chunksToEmbed.push(chunk);
    }
  }

  const newChunkIds = new Set(loaded.chunks.map((c) => c.chunkId));
  const staleEntries = prune
    ? [...existingDocs.entries()].filter(([id]) => !newChunkIds.has(id))
    : [];

  if (dryRun) {
    return {
      dryRun: true,
      collection: PRODUCT_KNOWLEDGE_COLLECTION,
      sourceDir: loaded.sourceDir,
      docCount: loaded.documents.length,
      chunkCount: loaded.chunks.length,
      toEmbedCount: chunksToEmbed.length,
      skippedUnchangedCount: unchangedChunks.length,
      duplicatesSkipped: loaded.duplicatesSkipped,
      staleToRemoveCount: staleEntries.length,
      embeddingModel: targetModel,
      embeddingDim: targetDim,
      documents: loaded.documents,
      chunkIds: loaded.chunks.map((c) => c.chunkId),
    };
  }

  // Generate embeddings for new/changed chunks BEFORE touching Firestore
  const embedTexts = chunksToEmbed.map((c) => c.embeddingText);
  const { embeddings, model, dimension } = await embedProductDocuments(embedTexts);

  const indexRunId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const ops = [];

  chunksToEmbed.forEach((chunk, idx) => {
    ops.push({
      kind: 'set',
      ref: knowledgeCol.doc(chunk.chunkId),
      data: {
        chunkId: chunk.chunkId,
        docId: chunk.docId,
        docTitle: chunk.docTitle,
        category: chunk.category,
        audience: chunk.audience,
        sourcePath: chunk.sourcePath,
        sourceFiles: chunk.sourceFiles,
        sectionTitle: chunk.sectionTitle,
        partIndex: chunk.partIndex,
        partTotal: chunk.partTotal,
        content: chunk.content,
        embeddingText: chunk.embeddingText,
        embedding: embeddings[idx],
        embeddingModel: model,
        embeddingDim: dimension,
        bodyHash: chunk.bodyHash,
        contentHash: chunk.contentHash,
        charCount: chunk.charCount,
        indexRunId,
        updatedAt: FieldValue.serverTimestamp(),
      },
    });
  });

  for (const [, entry] of staleEntries) {
    ops.push({ kind: 'delete', ref: entry.ref });
  }

  const metaRef = db.collection(PRODUCT_META_COLLECTION).doc(PRODUCT_META_DOC_ID);
  ops.push({
    kind: 'set',
    ref: metaRef,
    data: {
      collection: PRODUCT_KNOWLEDGE_COLLECTION,
      sourceDir: loaded.sourceDir,
      docCount: loaded.documents.length,
      chunkCount: loaded.chunks.length,
      lastEmbeddedCount: chunksToEmbed.length,
      lastSkippedUnchangedCount: unchangedChunks.length,
      duplicatesSkipped: loaded.duplicatesSkipped,
      lastRemovedStaleCount: staleEntries.length,
      embeddingModel: model,
      embeddingDim: dimension,
      indexRunId,
      sources: loaded.documents,
      lastIndexedAt: FieldValue.serverTimestamp(),
    },
  });

  for (let i = 0; i < ops.length; i += FIRESTORE_BATCH_LIMIT) {
    const batch = db.batch();
    const slice = ops.slice(i, i + FIRESTORE_BATCH_LIMIT);
    for (const op of slice) {
      if (op.kind === 'set') {
        batch.set(op.ref, op.data, { merge: false });
      } else {
        batch.delete(op.ref);
      }
    }
    await batch.commit();
  }

  invalidateProductKnowledgeCache();

  const summary = {
    dryRun: false,
    collection: PRODUCT_KNOWLEDGE_COLLECTION,
    sourceDir: loaded.sourceDir,
    docCount: loaded.documents.length,
    chunkCount: loaded.chunks.length,
    embeddedCount: chunksToEmbed.length,
    skippedUnchangedCount: unchangedChunks.length,
    duplicatesSkipped: loaded.duplicatesSkipped,
    removedStaleChunks: staleEntries.length,
    embeddingModel: model,
    embeddingDim: dimension,
    indexRunId,
    documents: loaded.documents,
  };

  log('product_ai.index_kb', {
    docCount: summary.docCount,
    chunkCount: summary.chunkCount,
    embeddedCount: summary.embeddedCount,
    skippedUnchangedCount: summary.skippedUnchangedCount,
    duplicatesSkipped: summary.duplicatesSkipped,
    removedStaleChunks: summary.removedStaleChunks,
    embeddingModel: summary.embeddingModel,
    embeddingDim: summary.embeddingDim,
  });

  return summary;
}

async function loadStoredChunksCached() {
  const now = Date.now();
  if (cachedChunks && now - cachedAt < CACHE_TTL_MS) {
    return cachedChunks;
  }

  const snap = await getDb().collection(PRODUCT_KNOWLEDGE_COLLECTION).get();
  const docs = snap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      docId: String(data.docId || ''),
      docTitle: String(data.docTitle || ''),
      category: String(data.category || ''),
      sourcePath: String(data.sourcePath || ''),
      sectionTitle: String(data.sectionTitle || ''),
      content: String(data.content || ''),
      embedding: Array.isArray(data.embedding) ? data.embedding : [],
      embeddingModel: String(data.embeddingModel || ''),
      embeddingDim: Number(data.embeddingDim || 0),
    };
  });

  cachedChunks = docs;
  cachedAt = now;
  return docs;
}

export async function retrieveProductChunks(query, { topK = 5, minScore = 0.55 } = {}) {
  const allChunks = await loadStoredChunksCached();
  if (allChunks.length === 0) {
    return { chunks: [], indexed: false, totalCandidates: 0 };
  }

  const { embedding: queryVector, model, dimension } = await embedProductQuery(query);

  const scored = allChunks
    .filter(
      (chunk) =>
        chunk.embedding.length === dimension &&
        (!chunk.embeddingModel || chunk.embeddingModel === model)
    )
    .map((chunk) => ({
      id: chunk.id,
      docId: chunk.docId,
      docTitle: chunk.docTitle,
      category: chunk.category,
      sourcePath: chunk.sourcePath,
      sectionTitle: chunk.sectionTitle,
      content: chunk.content,
      score: cosineSimilarity(queryVector, chunk.embedding),
    }))
    .filter((entry) => entry.score >= minScore)
    .sort((a, b) => b.score - a.score);

  return {
    chunks: scored.slice(0, topK),
    indexed: true,
    totalCandidates: allChunks.length,
  };
}

