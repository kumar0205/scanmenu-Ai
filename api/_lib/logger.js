/**
 * Vercel-safe logger.
 * Only logs to console — no file I/O (Vercel has read-only filesystem).
 * NEVER logs credentials.
 */

export function log(type, data = {}) {
  // Sanitize: never log tokens or keys
  const safe = { ...data };
  delete safe.token;
  delete safe.authToken;
  delete safe.privateKey;

  console.log(
    JSON.stringify({ ts: new Date().toISOString(), type, ...safe })
  );
}

export function logError(context, err) {
  console.error(
    JSON.stringify({
      ts:      new Date().toISOString(),
      type:    'error',
      context,
      message: err?.message,
      // Do NOT log stack in production — uncomment only for debugging:
      // stack: err?.stack,
    })
  );
}
