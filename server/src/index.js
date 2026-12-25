import 'dotenv/config';
import express from 'express';
import { webhookRouter }    from './routes/webhook.js';
import { startOrderWatcher } from './watchers/orderWatcher.js';
import { startRetryWorker }  from './services/notifications/retryQueue.js';
import { log, logError }     from './utils/logger.js';

// Firebase is initialised by the first import that loads config/firebase.js
import './config/firebase.js';

const app  = express();
const PORT = process.env.PORT || 3001;

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(express.json());

// ── Routes ────────────────────────────────────────────────────────────────────
app.use('/webhook', webhookRouter);

app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'scanmenu-whatsapp', ts: new Date().toISOString() });
});

// ── Start ─────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  log('info', { context: 'server', message: `WhatsApp server running on port ${PORT}` });
  startOrderWatcher();
  startRetryWorker();
});

// ── Graceful shutdown ─────────────────────────────────────────────────────────
process.on('unhandledRejection', (reason) => {
  logError('unhandledRejection', reason instanceof Error ? reason : new Error(String(reason)));
});
process.on('uncaughtException', (err) => {
  logError('uncaughtException', err);
  process.exit(1);
});
