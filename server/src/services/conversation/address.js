import { ConversationStep } from '../../utils/enums.js';

/**
 * ADDRESS step handler.
 * Prompts customer for their full delivery address as free text.
 */
export async function handle(_session, _input, _restaurant) {
  return {
    nextStep: ConversationStep.ADDRESS,
    sessionUpdate: {},
    message: {
      type: 'text',
      text: {
        body:
          '📍 Please type your *full delivery address*:\n\n' +
          'Include:\n' +
          '• House No / Hostel / Building\n' +
          '• Street / Area\n' +
          '• Landmark (optional)',
      },
    },
  };
}
