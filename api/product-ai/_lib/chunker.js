/**
 * Section-aware Markdown chunker with deterministic IDs and SHA-256 deduplication
 * for the isolated ScanMenu product knowledge base.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_MAX_CHUNK_CHARS,
  DEFAULT_CHUNK_OVERLAP_CHARS,
} from './config.js';

export function normalizeText(text) {
  return String(text || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function sha256(text) {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex');
}

export function slugify(input, maxLen = 64) {
  const slug = String(input || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLen)
    .replace(/-+$/g, '');
  return slug || 'section';
}

export function parseFrontmatter(raw) {
  const normalized = String(raw || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (!normalized.startsWith('---\n')) {
    return { metadata: {}, body: normalized.trim() };
  }

  const endIdx = normalized.indexOf('\n---\n', 4);
  if (endIdx === -1) {
    return { metadata: {}, body: normalized.trim() };
  }

  const headerText = normalized.slice(4, endIdx);
  const body = normalized.slice(endIdx + 5).trim();
  const metadata = {};

  for (const line of headerText.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const colonIdx = trimmed.indexOf(':');
    if (colonIdx === -1) continue;
    const key = trimmed.slice(0, colonIdx).trim();
    let value = trimmed.slice(colonIdx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    metadata[key] = value;
  }

  return { metadata, body };
}

function splitCsvField(value) {
  if (!value) return [];
  return String(value)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

/**
 * Splits markdown body into logical sections at ## headings.
 * Falls back to a single section when no ## headings exist.
 */
function splitByHeadings(body, fallbackHeading) {
  const lines = body.split('\n');
  const sections = [];
  let currentHeading = fallbackHeading;
  let currentLines = [];

  for (const line of lines) {
    const match = line.match(/^##\s+(.+)$/);
    if (match) {
      const content = normalizeText(currentLines.join('\n'));
      if (content) {
        sections.push({ heading: currentHeading, content });
      }
      currentHeading = match[1].trim();
      currentLines = [];
    } else {
      currentLines.push(line);
    }
  }

  const trailing = normalizeText(currentLines.join('\n'));
  if (trailing) {
    sections.push({ heading: currentHeading, content: trailing });
  }

  return sections;
}

/**
 * Splits an oversized section on paragraph boundaries with optional overlap.
 */
export function splitOversizedSection(
  text,
  maxChars = DEFAULT_MAX_CHUNK_CHARS,
  overlapChars = DEFAULT_CHUNK_OVERLAP_CHARS
) {
  const clean = normalizeText(text);
  if (clean.length <= maxChars) return [clean];

  const paragraphs = clean.split(/\n\n+/);
  const parts = [];
  let current = '';

  const flush = () => {
    const trimmed = current.trim();
    if (trimmed) parts.push(trimmed);
  };

  for (const rawPara of paragraphs) {
    const para = rawPara.trim();
    if (!para) continue;

    if (current && current.length + 2 + para.length > maxChars) {
      flush();
      const tail =
        overlapChars > 0
          ? current.slice(Math.max(0, current.length - overlapChars)).replace(/^\S*\s+/, '').trim()
          : '';
      current = tail ? `${tail}\n\n${para}` : para;
    } else {
      current = current ? `${current}\n\n${para}` : para;
    }

    // Hard-wrap single huge paragraphs that still exceed maxChars
    while (current.length > maxChars) {
      let cut = current.lastIndexOf('\n', maxChars);
      if (cut < Math.floor(maxChars * 0.4)) {
        cut = current.lastIndexOf(' ', maxChars);
      }
      if (cut < Math.floor(maxChars * 0.4)) {
        cut = maxChars;
      }
      const head = current.slice(0, cut).trim();
      if (head) parts.push(head);
      const restStart = Math.max(0, cut - Math.min(overlapChars, Math.floor(cut * 0.25)));
      current = current.slice(restStart).replace(/^\S*\s+/, '').trim();
    }
  }

  flush();
  return parts;
}

export function chunkMarkdownDocument({
  filePath,
  relativePath,
  rawContent,
  maxChars = DEFAULT_MAX_CHUNK_CHARS,
  overlapChars = DEFAULT_CHUNK_OVERLAP_CHARS,
}) {
  const { metadata, body } = parseFrontmatter(rawContent);
  const baseName = path.basename(filePath, path.extname(filePath));
  const docId = slugify(metadata.id || baseName.replace(/^\d+-/, ''), 48);
  const docTitle = metadata.title || baseName.replace(/^\d+-/, '').replace(/[-_]+/g, ' ');
  const category = slugify(metadata.category || 'general', 32);
  const audience = splitCsvField(metadata.audience);
  const sourceFiles = splitCsvField(metadata.sourceFiles);
  const normalizedRelPath = (relativePath || path.basename(filePath)).replace(/\\/g, '/');

  const sections = splitByHeadings(body, docTitle);
  const chunks = [];
  const usedSectionSlugs = new Map();

  for (const section of sections) {
    const baseSlug = slugify(section.heading, 48);
    const seenCount = usedSectionSlugs.get(baseSlug) || 0;
    usedSectionSlugs.set(baseSlug, seenCount + 1);
    const uniqueSectionSlug = seenCount === 0 ? baseSlug : `${baseSlug}-${seenCount + 1}`;

    const parts = splitOversizedSection(section.content, maxChars, overlapChars);
    for (let i = 0; i < parts.length; i++) {
      const partText = parts[i];
      const partSuffix = parts.length > 1 ? `__p${i + 1}` : '';
      const chunkId = `${docId}__${uniqueSectionSlug}${partSuffix}`;
      const sectionLabel =
        parts.length > 1 ? `${section.heading} (Part ${i + 1}/${parts.length})` : section.heading;

      const embeddingText = [
        `Product: ScanMenu`,
        `Document: ${docTitle}`,
        `Category: ${category}`,
        `Section: ${sectionLabel}`,
        '',
        partText,
      ].join('\n');

      const bodyHash = sha256(normalizeText(partText).toLowerCase());
      const contentHash = sha256(embeddingText);

      chunks.push({
        chunkId,
        docId,
        docTitle,
        category,
        audience,
        sourcePath: normalizedRelPath,
        sourceFiles,
        sectionTitle: section.heading,
        partIndex: i + 1,
        partTotal: parts.length,
        content: partText,
        embeddingText,
        bodyHash,
        contentHash,
        charCount: embeddingText.length,
      });
    }
  }

  return {
    docId,
    docTitle,
    category,
    sourcePath: normalizedRelPath,
    chunkCount: chunks.length,
    chunks,
  };
}

export function loadAndChunkKnowledgeBase(
  kbDir,
  {
    maxChars = DEFAULT_MAX_CHUNK_CHARS,
    overlapChars = DEFAULT_CHUNK_OVERLAP_CHARS,
    rootDir = process.cwd(),
  } = {}
) {
  const resolvedDir = path.resolve(rootDir, kbDir);
  if (!fs.existsSync(resolvedDir)) {
    throw new Error(`Product knowledge base directory not found: ${resolvedDir}`);
  }

  const entries = fs
    .readdirSync(resolvedDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md') && !entry.name.startsWith('_'))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b));

  if (entries.length === 0) {
    throw new Error(`No Markdown (*.md) knowledge documents found in: ${resolvedDir}`);
  }

  const documents = [];
  const uniqueChunks = [];
  const seenIds = new Set();
  const seenBodyHashes = new Map();
  let duplicatesSkipped = 0;

  for (const fileName of entries) {
    const filePath = path.join(resolvedDir, fileName);
    const relativePath = path.relative(rootDir, filePath).replace(/\\/g, '/');
    const rawContent = fs.readFileSync(filePath, 'utf8');
    const doc = chunkMarkdownDocument({
      filePath,
      relativePath,
      rawContent,
      maxChars,
      overlapChars,
    });

    let keptForDoc = 0;
    for (const chunk of doc.chunks) {
      if (seenIds.has(chunk.chunkId)) {
        throw new Error(
          `Duplicate chunkId detected ("${chunk.chunkId}") in "${relativePath}". Ensure unique document IDs and headings.`
        );
      }
      if (seenBodyHashes.has(chunk.bodyHash)) {
        duplicatesSkipped += 1;
        continue;
      }
      seenIds.add(chunk.chunkId);
      seenBodyHashes.set(chunk.bodyHash, chunk.chunkId);
      uniqueChunks.push(chunk);
      keptForDoc += 1;
    }

    documents.push({
      docId: doc.docId,
      docTitle: doc.docTitle,
      category: doc.category,
      sourcePath: doc.sourcePath,
      chunkCount: keptForDoc,
    });
  }

  return {
    sourceDir: path.relative(rootDir, resolvedDir).replace(/\\/g, '/') || kbDir,
    documents,
    chunks: uniqueChunks,
    duplicatesSkipped,
  };
}

