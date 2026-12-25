import type { DocumentReference } from 'firebase-admin/firestore';
import { getDb, FieldValue } from './firebase-admin.js';
import { embedText, embedTexts, cosineSimilarity } from './embeddings.js';
import type { LiveRestaurantContext, MenuItemRecord, CategoryRecord } from './restaurant.js';

export interface KnowledgeChunkDraft {
  chunkId: string;
  categoryId: string;
  categoryName: string;
  content: string;
  itemCount: number;
}

export interface StoredKnowledgeChunk {
  id: string;
  categoryId: string;
  categoryName: string;
  content: string;
  embedding: number[];
  itemCount: number;
}

const MAX_ITEMS_PER_CHUNK = 22;

function formatItemLine(item: MenuItemRecord, currency: string): string {
  const vegLabel = item.isVeg ? 'Veg' : 'Non-Veg';
  const availLabel = item.isAvailable !== false ? 'Available' : 'Currently Unavailable';

  let priceLabel = `${currency}${item.price}`;
  if (item.isCombo && Array.isArray(item.comboPrices) && item.comboPrices.length > 0) {
    const comboStr = item.comboPrices
      .map((cp) => `${cp.persons} Pax: ${currency}${cp.price}`)
      .join(', ');
    priceLabel = `Combo (${comboStr})`;
  }

  const desc = item.description?.trim() ? ` | ${item.description.trim()}` : '';
  return `- ${item.name} — ${priceLabel} — ${vegLabel} — ${availLabel}${desc}`;
}

export function buildMenuKnowledgeChunks(ctx: LiveRestaurantContext): KnowledgeChunkDraft[] {
  const { restaurant, categories, items, coupons } = ctx;
  const currency = restaurant.currency || '₹';
  const chunks: KnowledgeChunkDraft[] = [];

  // 1. Restaurant overview, delivery & offers chunk
  const overviewLines: string[] = [
    `Restaurant: ${restaurant.name}`,
    `Category: Restaurant Info & Offers`,
  ];
  if (restaurant.description) overviewLines.push(`Description: ${restaurant.description}`);
  if (restaurant.address) overviewLines.push(`Address: ${restaurant.address}`);
  if (restaurant.phone) overviewLines.push(`Phone: ${restaurant.phone}`);

  const ordering = restaurant.settings?.ordering;
  if (ordering) {
    overviewLines.push(
      `Ordering modes: Dine-in QR=${ordering.qr !== false ? 'enabled' : 'disabled'}, Delivery=${ordering.delivery ? 'enabled' : 'disabled'}`
    );
  }
  if (ordering?.delivery && restaurant.settings?.delivery) {
    const del = restaurant.settings.delivery;
    if (del.minimumOrder !== undefined) overviewLines.push(`Minimum delivery order: ${currency}${del.minimumOrder}`);
    if (del.estimatedDeliveryTime) overviewLines.push(`Estimated delivery time: ${del.estimatedDeliveryTime}`);
    if (Array.isArray(del.places) && del.places.length > 0) {
      overviewLines.push(
        `Delivery areas: ${del.places.map((p) => `${p.place} (${currency}${p.fee} fee)`).join(', ')}`
      );
    }
  }
  if (restaurant.rewards?.active) {
    overviewLines.push(
      `Customer rewards: ${restaurant.rewards.discountLabel || `${restaurant.rewards.discountPercent}% Off`} or ${restaurant.rewards.dessertLabel || 'Free Dessert'}`
    );
  }
  if (coupons.length > 0) {
    const couponDesc = coupons
      .map((c) => {
        const val = c.discountType === 'percentage' ? `${c.discountValue}% off` : `${currency}${c.discountValue} off`;
        const min = c.minOrderAmount ? ` (min order ${currency}${c.minOrderAmount})` : '';
        return `${String(c.code || c.id).toUpperCase()}: ${val}${min}`;
      })
      .join('; ');
    overviewLines.push(`Active coupons: ${couponDesc}`);
  }

  chunks.push({
    chunkId: 'overview_info',
    categoryId: '_overview',
    categoryName: 'Restaurant Info & Offers',
    content: overviewLines.join('\n'),
    itemCount: 0,
  });

  // 2. Category-grouped menu item chunks (20–25 items per chunk)
  const itemsByCategory = new Map<string, MenuItemRecord[]>();
  for (const item of items) {
    const list = itemsByCategory.get(item.categoryId) || [];
    list.push(item);
    itemsByCategory.set(item.categoryId, list);
  }

  categories.forEach((cat: CategoryRecord) => {
    const catItems = itemsByCategory.get(cat.id) || [];
    if (catItems.length === 0) return;

    const totalParts = Math.ceil(catItems.length / MAX_ITEMS_PER_CHUNK);
    for (let part = 0; part < totalParts; part++) {
      const slice = catItems.slice(part * MAX_ITEMS_PER_CHUNK, (part + 1) * MAX_ITEMS_PER_CHUNK);
      const partLabel = totalParts > 1 ? ` (Part ${part + 1}/${totalParts})` : '';
      const header = `Restaurant: ${restaurant.name}\nCategory: ${cat.name}${partLabel}\nItems:\n`;
      const body = slice.map((item) => formatItemLine(item, currency)).join('\n');

      chunks.push({
        chunkId: totalParts > 1 ? `cat_${cat.id}_p${part + 1}` : `cat_${cat.id}`,
        categoryId: cat.id,
        categoryName: cat.name,
        content: header + body,
        itemCount: slice.length,
      });
    }
  });

  return chunks;
}

export async function indexRestaurantMenu(ctx: LiveRestaurantContext, embeddingModel: string) {
  const chunks = buildMenuKnowledgeChunks(ctx);
  const texts = chunks.map((c) => c.content);
  const embeddings = await embedTexts(texts, 'RETRIEVAL_DOCUMENT');

  const db = getDb();
  const restaurantRef = db.collection('restaurants').doc(ctx.restaurant.id);
  const knowledgeCol = restaurantRef.collection('ai_knowledge');

  // Read existing chunk IDs after all embeddings succeed so failed runs never corrupt live data
  const existingSnap = await knowledgeCol.get();
  const newChunkIds = new Set(chunks.map((c) => c.chunkId));
  const staleRefs = existingSnap.docs.filter((d) => !newChunkIds.has(d.id)).map((d) => d.ref);

  const indexRunId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  type WriteOp =
    | { kind: 'set'; ref: DocumentReference; data: Record<string, unknown> }
    | { kind: 'delete'; ref: DocumentReference };

  const ops: WriteOp[] = [];
  chunks.forEach((chunk, idx) => {
    ops.push({
      kind: 'set',
      ref: knowledgeCol.doc(chunk.chunkId),
      data: {
        categoryId: chunk.categoryId,
        categoryName: chunk.categoryName,
        content: chunk.content,
        embedding: embeddings[idx],
        itemCount: chunk.itemCount,
        indexRunId,
        updatedAt: FieldValue.serverTimestamp(),
      },
    });
  });

  staleRefs.forEach((ref) => ops.push({ kind: 'delete', ref }));

  const categoryCount = ctx.categories.filter((cat) =>
    ctx.items.some((item) => item.categoryId === cat.id)
  ).length;

  ops.push({
    kind: 'set',
    ref: restaurantRef,
    data: {
      aiIndexMeta: {
        lastIndexedAt: FieldValue.serverTimestamp(),
        categoryCount,
        chunkCount: chunks.length,
        itemCount: ctx.items.length,
        model: embeddingModel,
        indexRunId,
      },
    },
  });

  const BATCH_LIMIT = 450;
  for (let i = 0; i < ops.length; i += BATCH_LIMIT) {
    const batch = db.batch();
    const slice = ops.slice(i, i + BATCH_LIMIT);
    for (const op of slice) {
      if (op.kind === 'set') {
        batch.set(op.ref, op.data, { merge: true });
      } else {
        batch.delete(op.ref);
      }
    }
    await batch.commit();
  }

  return {
    restaurantId: ctx.restaurant.id,
    restaurantName: ctx.restaurant.name,
    categoryCount,
    chunkCount: chunks.length,
    itemCount: ctx.items.length,
    removedStaleChunks: staleRefs.length,
  };
}

export async function retrieveRelevantChunks(
  restaurantId: string,
  query: string,
  topK = 4
): Promise<{ chunks: StoredKnowledgeChunk[]; indexed: boolean }> {
  const snap = await getDb()
    .collection('restaurants')
    .doc(restaurantId)
    .collection('ai_knowledge')
    .get();

  if (snap.empty) {
    return { chunks: [], indexed: false };
  }

  const allChunks: StoredKnowledgeChunk[] = snap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      categoryId: String(data.categoryId || ''),
      categoryName: String(data.categoryName || ''),
      content: String(data.content || ''),
      embedding: Array.isArray(data.embedding) ? data.embedding : [],
      itemCount: Number(data.itemCount || 0),
    };
  });

  const queryVector = await embedText(query, 'RETRIEVAL_QUERY');

  const scored = allChunks
    .map((chunk) => ({
      chunk,
      score: cosineSimilarity(queryVector, chunk.embedding),
    }))
    .sort((a, b) => b.score - a.score);

  return {
    chunks: scored.slice(0, topK).map((s) => s.chunk),
    indexed: true,
  };
}
