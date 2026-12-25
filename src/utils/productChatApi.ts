/**
 * Client for the isolated ScanMenu Product AI endpoint: POST /api/product-chat.
 * Completely independent from src/utils/aiApi.ts (restaurant menu chatbot).
 */

export interface ProductChatHistoryTurn {
  role: 'user' | 'model';
  text: string;
}

export interface ProductChatResponse {
  reply: string;
  grounded: boolean;
  suggestedQuestions: string[];
}

export class ProductChatApiError extends Error {
  status: number;
  code?: string;
  retryAfterSeconds?: number;

  constructor(message: string, status: number, code?: string, retryAfterSeconds?: number) {
    super(message);
    this.name = 'ProductChatApiError';
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export const PRODUCT_CHAT_MAX_MESSAGE_LENGTH = 500;
export const PRODUCT_CHAT_MAX_HISTORY_TURNS = 6;

export async function sendProductChatMessage(params: {
  message: string;
  history?: ProductChatHistoryTurn[];
  signal?: AbortSignal;
}): Promise<ProductChatResponse> {
  const res = await fetch('/api/product-chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: params.message.trim(),
      history: (params.history ?? []).slice(-PRODUCT_CHAT_MAX_HISTORY_TURNS),
    }),
    signal: params.signal,
  });

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new ProductChatApiError(
      'The ScanMenu assistant endpoint is unavailable right now. Please try again shortly.',
      res.status || 502,
      'NON_JSON_RESPONSE'
    );
  }

  let data: Record<string, unknown>;
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    throw new ProductChatApiError(
      'Could not read the assistant response. Please try again.',
      res.status || 502,
      'INVALID_JSON'
    );
  }

  if (!res.ok) {
    const errorMsg =
      typeof data.error === 'string' && data.error.trim()
        ? data.error.trim()
        : 'Something went wrong while contacting the ScanMenu assistant.';
    const code = typeof data.code === 'string' ? data.code : undefined;
    const retryAfter =
      typeof data.retryAfterSeconds === 'number'
        ? data.retryAfterSeconds
        : Number(res.headers.get('Retry-After')) || undefined;
    throw new ProductChatApiError(errorMsg, res.status, code, retryAfter);
  }

  return {
    reply: typeof data.reply === 'string' ? data.reply : '',
    grounded: typeof data.grounded === 'boolean' ? data.grounded : true,
    suggestedQuestions: Array.isArray(data.suggestedQuestions)
      ? data.suggestedQuestions.filter((q): q is string => typeof q === 'string' && Boolean(q.trim()))
      : [],
  };
}

