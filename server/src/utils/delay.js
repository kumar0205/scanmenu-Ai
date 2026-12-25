import { TYPING_DELAY_MS } from './constants.js';

/**
 * Wait for a short delay to simulate typing — makes the bot feel natural.
 * @param {number} [ms] - override the default delay
 */
export async function typingDelay(ms = TYPING_DELAY_MS) {
  await new Promise(resolve => setTimeout(resolve, ms));
}
