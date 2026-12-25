/**
 * Repeatable CLI ingestion script for the isolated ScanMenu product knowledge base.
 *
 * Usage:
 *   node scripts/ingest-product-kb.mjs                 # incremental upsert + prune stale
 *   node scripts/ingest-product-kb.mjs --dry-run       # chunk + diff vs Firestore (no writes)
 *   node scripts/ingest-product-kb.mjs --dry-run --offline  # local chunk/dedup check only
 *   node scripts/ingest-product-kb.mjs --force         # re-embed all chunks
 *   node scripts/ingest-product-kb.mjs --no-prune      # keep stale Firestore docs
 *   node scripts/ingest-product-kb.mjs --dir path/to/kb
 *
 * Writes ONLY to top-level collections:
 *   - scanmenu_product_knowledge/{chunkId}
 *   - product_ai_meta/current
 * Never modifies restaurants/* or restaurant chatbot collections.
 */
import fs from 'node:fs';
import path from 'node:path';
import { indexProductKnowledgeBase } from '../api/product-ai/_lib/indexing.js';
import { DEFAULT_KB_DIR } from '../api/product-ai/_lib/config.js';

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let value = line.slice(eqIdx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key] && value) {
      process.env[key] = value;
    }
  }
}

function parseArgs(argv) {
  const opts = {
    kbDir: DEFAULT_KB_DIR,
    force: false,
    prune: true,
    dryRun: false,
    offline: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--force') opts.force = true;
    else if (arg === '--no-prune') opts.prune = false;
    else if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--offline') opts.offline = true;
    else if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg === '--dir') {
      const next = argv[i + 1];
      if (!next || next.startsWith('-')) {
        throw new Error('Expected a directory path after --dir.');
      }
      opts.kbDir = next;
      i += 1;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return opts;
}

function printHelp() {
  console.log(`ScanMenu Product Knowledge Base Ingestion

Options:
  --dry-run        Validate, chunk, deduplicate, and compare against Firestore without writing
  --offline        Use with --dry-run to skip Firestore and Gemini completely
  --force          Re-embed all chunks even if content hash and model are unchanged
  --no-prune       Do not delete stale chunks from product_ai_knowledge
  --dir <path>     Source Markdown directory (default: ${DEFAULT_KB_DIR})
  -h, --help       Show this help message
`);
}

function assertRequiredEnv({ dryRun, offline }) {
  if (dryRun && offline) return;

  const missingFirebase = [
    'FIREBASE_PROJECT_ID',
    'FIREBASE_CLIENT_EMAIL',
    'FIREBASE_PRIVATE_KEY',
  ].filter((key) => !process.env[key]?.trim());

  if (missingFirebase.length > 0) {
    throw new Error(`Missing Firebase Admin env vars: ${missingFirebase.join(', ')}`);
  }

  if (!dryRun) {
    const hasGeminiKey = Boolean(
      process.env.PRODUCT_GEMINI_API_KEY?.trim() || process.env.GEMINI_API_KEY?.trim()
    );
    if (!hasGeminiKey) {
      throw new Error('Missing PRODUCT_GEMINI_API_KEY or GEMINI_API_KEY env var.');
    }
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    return;
  }

  // Load .env.local first, then .env as fallback for unset keys
  loadEnvFile(path.resolve('.env.local'));
  loadEnvFile(path.resolve('.env'));

  assertRequiredEnv(opts);

  const result = await indexProductKnowledgeBase({
    kbDir: opts.kbDir,
    force: opts.force,
    prune: opts.prune,
    dryRun: opts.dryRun,
    skipRemoteCheck: opts.dryRun && opts.offline,
  });

  console.log('\nScanMenu Product KB Ingestion Summary');
  console.log('────────────────────────────────────');
  console.log(`Mode:                ${result.dryRun ? (opts.offline ? 'DRY RUN (offline)' : 'DRY RUN') : 'LIVE UPSERT'}`);
  console.log(`Target collection:   ${result.collection}`);
  console.log(`Source directory:    ${result.sourceDir}`);
  console.log(`Documents loaded:    ${result.docCount}`);
  console.log(`Unique chunks:       ${result.chunkCount}`);
  console.log(`Duplicates skipped:  ${result.duplicatesSkipped}`);
  console.log(`Embedding model:     ${result.embeddingModel}${result.embeddingDim ? ` (${result.embeddingDim} dims)` : ''}`);

  if (result.dryRun) {
    console.log(`Would embed/upsert:  ${result.toEmbedCount}`);
    console.log(`Unchanged (skipped): ${result.skippedUnchangedCount}`);
    console.log(`Stale to remove:     ${result.staleToRemoveCount}`);
  } else {
    console.log(`Embedded & upserted: ${result.embeddedCount}`);
    console.log(`Unchanged (skipped): ${result.skippedUnchangedCount}`);
    console.log(`Stale removed:       ${result.removedStaleChunks}`);
    console.log(`Index run ID:        ${result.indexRunId}`);
  }

  console.log('\nDocuments:');
  for (const doc of result.documents) {
    console.log(`  - ${doc.docId} (${doc.chunkCount} chunks) ← ${doc.sourcePath}`);
  }
}

main().catch((err) => {
  console.error('Product KB ingestion failed:', err?.message || err);
  process.exit(1);
});

