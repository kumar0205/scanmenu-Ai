import { getApp } from 'firebase-admin/app';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { getDb, FieldValue, Timestamp } from '../../_lib/firebase.js';
import { getRestaurant, getCategories } from '../../_lib/firestore.js';
import { log, logError } from '../../_lib/logger.js';

export { getDb, FieldValue, Timestamp, getRestaurant, getCategories, log, logError };

async function verifyFirebaseIdTokenWithJose(token: string, projectId: string): Promise<DecodedIdToken> {
  const { createRemoteJWKSet, jwtVerify } = await import('jose');
  const jwks = createRemoteJWKSet(
    new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
  );
  const issuer = `https://securetoken.google.com/${projectId}`;
  const { payload } = await jwtVerify(token, jwks, {
    issuer,
    audience: projectId,
    algorithms: ['RS256'],
  });
  if (typeof payload.sub !== 'string' || !payload.sub.trim()) {
    throw new Error('UNAUTHORIZED');
  }
  return {
    ...payload,
    aud: String(payload.aud ?? projectId),
    auth_time: Number(payload.auth_time ?? 0),
    exp: Number(payload.exp ?? 0),
    firebase: (payload.firebase as DecodedIdToken['firebase']) ?? { identities: {}, sign_in_provider: 'custom' },
    iat: Number(payload.iat ?? 0),
    iss: String(payload.iss ?? issuer),
    sub: payload.sub,
    uid: payload.sub,
  };
}

export async function getAdminAuth() {
  // Ensure Firebase Admin app is initialized via the existing singleton
  getDb();
  const { getAuth } = await import('firebase-admin/auth');
  return getAuth(getApp());
}

export async function verifyBearerToken(authHeader?: string | string[]): Promise<DecodedIdToken> {
  const raw = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  if (!raw || !raw.startsWith('Bearer ')) {
    throw new Error('UNAUTHORIZED');
  }
  const token = raw.slice('Bearer '.length).trim();
  if (!token) {
    throw new Error('UNAUTHORIZED');
  }

  getDb();
  try {
    const { getAuth } = await import('firebase-admin/auth');
    return await getAuth(getApp()).verifyIdToken(token);
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === 'ERR_REQUIRE_ESM') {
      const projectId =
        process.env.FIREBASE_PROJECT_ID ||
        (getApp().options.projectId as string | undefined) ||
        '';
      if (!projectId) {
        throw err;
      }
      return verifyFirebaseIdTokenWithJose(token, projectId);
    }
    throw err;
  }
}

