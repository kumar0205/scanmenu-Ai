import { createWriteStream, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import 'dotenv/config';

const __dirname = dirname(fileURLToPath(import.meta.url));
const LOG_DIR   = join(__dirname, '..', '..', '..', 'logs');
const LOG_MODE  = process.env.LOG_MODE || 'both';

// Ensure logs directory exists
try { mkdirSync(LOG_DIR, { recursive: true }); } catch {}

let fileStream = null;
if (LOG_MODE === 'file' || LOG_MODE === 'both') {
  const dateStr = new Date().toISOString().split('T')[0];
  fileStream = createWriteStream(join(LOG_DIR, `whatsapp-${dateStr}.log`), { flags: 'a' });
}

/**
 * @param {'incoming'|'outgoing'|'error'|'retry'|'info'} type
 * @param {object} data
 */
export function log(type, data = {}) {
  const entry = JSON.stringify({
    ts: new Date().toISOString(),
    type,
    ...data,
  });

  if (LOG_MODE === 'console' || LOG_MODE === 'both') {
    const colour = type === 'error' ? '\x1b[31m' : type === 'incoming' ? '\x1b[36m' : type === 'outgoing' ? '\x1b[32m' : '\x1b[33m';
    console.log(`${colour}[${type.toUpperCase()}]\x1b[0m ${entry}`);
  }

  if (fileStream) {
    fileStream.write(entry + '\n');
  }
}

export function logError(context, err) {
  log('error', { context, message: err?.message, stack: err?.stack });
}
