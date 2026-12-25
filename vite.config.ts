import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { IncomingMessage, ServerResponse } from 'http';

if (typeof globalThis.crypto === 'undefined') {
  globalThis.crypto = crypto.webcrypto as Crypto;
}

function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
    req.on('end', () => {
      if (chunks.length === 0) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

function readEnvFiles(dir: string, mode: string): Record<string, string> {
  const result: Record<string, string> = {};
  const files = ['.env', '.env.local', `.env.${mode}`, `.env.${mode}.local`];
  for (const name of files) {
    const filePath = path.join(dir, name);
    if (!fs.existsSync(filePath)) continue;
    const content = fs.readFileSync(filePath, 'utf8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq === -1) continue;
      const key = line.slice(0, eq).trim();
      let val = line.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      result[key] = val;
    }
  }
  return result;
}

function localAiApiPlugin(): Plugin {
  const ROUTES: Record<string, string> = {
    '/api/ai/chat': '/api/ai/chat.ts',
    '/api/ai/index-menu': '/api/ai/index-menu.ts',
    '/api/product-chat': '/api/product-chat.ts',
  };

  return {
    name: 'local-ai-api',
    apply: 'serve',
    configureServer(server) {
      // Load server-only env vars (.env / .env.local) into process.env for local API routes.
      // Vite only exposes VITE_* vars to the browser bundle.
      const env = loadEnv(server.config.mode, process.cwd(), '');
      for (const [k, v] of Object.entries(env)) {
        if (process.env[k] === undefined && v) {
          process.env[k] = v;
        }
      }

      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next) => {
        const rawUrl = req.url || '';
        const urlObj = new URL(rawUrl, 'http://localhost');
        const modulePath = ROUTES[urlObj.pathname];
        if (!modulePath) return next();

        // Read directly from disk so edits to .env / .env.local take effect immediately
        // without Vite's loadEnv returning stale empty process.env values.
        const latestEnv = readEnvFiles(process.cwd(), server.config.mode);
        for (const [k, v] of Object.entries(latestEnv)) {
          if ((k.startsWith('GEMINI_') || k.startsWith('PRODUCT_GEMINI_') || k.startsWith('FIREBASE_')) && v) {
            process.env[k] = v;
          }
        }

        const sendJson = (statusCode: number, data: unknown) => {
          res.statusCode = statusCode;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(data));
        };

        try {
          const requiredKeys = ['FIREBASE_PROJECT_ID', 'FIREBASE_CLIENT_EMAIL', 'FIREBASE_PRIVATE_KEY'] as const;
          const missingKeys = requiredKeys.filter((k) => !process.env[k]?.trim());
          if (missingKeys.length > 0) {
            return sendJson(503, {
              error: `Missing Firebase Admin SDK env vars: ${missingKeys.join(', ')}.`,
              code: 'FIREBASE_ADMIN_NOT_CONFIGURED',
            });
          }

          const body = req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH'
            ? await readJsonBody(req)
            : {};
          const query: Record<string, string> = {};
          urlObj.searchParams.forEach((value, key) => {
            query[key] = value;
          });

          const mod = await server.ssrLoadModule(modulePath);
          const handler = mod?.default;
          if (typeof handler !== 'function') {
            return sendJson(500, { error: `Handler not found in ${modulePath}` });
          }

          let statusCode = 200;
          const apiRes = {
            status(code: number) {
              statusCode = code;
              return apiRes;
            },
            setHeader(name: string, value: string) {
              res.setHeader(name, value);
            },
            json(data: unknown) {
              sendJson(statusCode, data);
            },
          };

          await handler(
            {
              method: req.method,
              headers: req.headers,
              body,
              query,
            },
            apiRes
          );
        } catch (err) {
          console.error('[local-ai-api]', err);
          if (!res.headersSent) {
            sendJson(500, {
              error: err instanceof Error ? err.message : 'Local API handler failed',
            });
          }
        }
      });
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    localAiApiPlugin(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['apple-touch-icon.png', 'scanmenu-logo.svg'],
      manifest: {
        name: 'ScanMenu',
        short_name: 'ScanMenu',
        description: 'Digital Menu & Ordering System',
        theme_color: '#7C3AED',
        background_color: '#111111',
        display: 'standalone',
        icons: [
          {
            src: '/scanmenu-logo.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any'
          },
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png'
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/firestore\.googleapis\.com\/.*/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'firestore-cache',
              expiration: {
                maxEntries: 100,
                maxAgeSeconds: 60 * 60 * 24 * 7 // 1 week
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          },
          {
            urlPattern: /^https:\/\/images\.unsplash\.com\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'unsplash-image-cache',
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 60 * 60 * 24 * 30 // 30 days
              }
            }
          },
          {
            urlPattern: /^https:\/\/firebasestorage\.googleapis\.com\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'firebase-image-cache',
              expiration: {
                maxEntries: 100,
                maxAgeSeconds: 60 * 60 * 24 * 30 // 30 days
              }
            }
          }
        ]
      }
    })
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom'],
          firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore'],
          recharts: ['recharts'],
          icons: ['lucide-react']
        }
      }
    }
  },
  server: {
    port: 3000,
    strictPort: true,
  }
});
