import { verifyBearerToken, log, logError } from './_lib/firebase-admin.js';
import { AiConfigError, getGeminiConfig } from './_lib/gemini.js';
import { verifyOwnerAccess, getLiveRestaurantContext, isPreviewSlug } from './_lib/restaurant.js';
import { indexRestaurantMenu } from './_lib/retrieval.js';

interface ApiRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: Record<string, unknown>;
  query?: Record<string, string | string[] | undefined>;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (data: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const decoded = await verifyBearerToken(req.headers.authorization);
    const rawId =
      req.method === 'GET'
        ? (Array.isArray(req.query?.restaurantId) ? req.query?.restaurantId[0] : req.query?.restaurantId)
        : req.body?.restaurantId;

    const restaurantId = typeof rawId === 'string' ? rawId.trim() : '';
    if (!restaurantId) {
      return res.status(400).json({ error: 'restaurantId is required.' });
    }
    if (restaurantId === 'preview-spice-restaurant' || isPreviewSlug(restaurantId)) {
      return res.status(400).json({ error: 'Local preview restaurant cannot be indexed in Firestore.' });
    }

    const { allowed, restaurant } = await verifyOwnerAccess(decoded.uid, decoded.email, restaurantId);
    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found.' });
    }
    if (!allowed) {
      return res.status(403).json({ error: 'Forbidden: you do not own this restaurant.' });
    }

    if (req.method === 'GET') {
      return res.status(200).json({
        ok: true,
        restaurantId,
        aiIndexMeta: restaurant.aiIndexMeta ?? null,
      });
    }

    const config = getGeminiConfig();
    const liveCtx = await getLiveRestaurantContext(restaurant);
    if (liveCtx.items.length === 0) {
      return res.status(400).json({
        error: 'No active menu items found to index. Add active categories and items first.',
      });
    }

    const stats = await indexRestaurantMenu(liveCtx, config.embeddingModel);
    log('ai.index_menu', {
      restaurantId: stats.restaurantId,
      categoryCount: stats.categoryCount,
      chunkCount: stats.chunkCount,
      itemCount: stats.itemCount,
    });

    return res.status(200).json({
      ok: true,
      ...stats,
      model: config.embeddingModel,
      indexedAt: new Date().toISOString(),
    });
  } catch (err: unknown) {
    if (err instanceof AiConfigError) {
      return res.status(503).json({ error: err.message, code: 'AI_NOT_CONFIGURED' });
    }
    const msg = err instanceof Error ? err.message : 'Indexing failed';
    if (msg === 'UNAUTHORIZED' || msg.includes('id-token') || msg.includes('Decoding Firebase ID token')) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    logError('ai.index_menu', err);
    return res.status(500).json({ error: 'Failed to index menu for AI.' });
  }
}

