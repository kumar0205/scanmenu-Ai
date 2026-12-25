import { ConversationStep } from '../../utils/enums.js';
import { formatCurrency } from '../../utils/formatter.js';

/**
 * DELIVERY_PLACE step handler.
 * Shows configured delivery places as an interactive list.
 * Falls back to ADDRESS step if no places configured.
 */
export async function handle(session, _input, restaurant) {
  const currency = restaurant.currency ?? '₹';
  const places   = restaurant.settings?.delivery?.places
                ?? restaurant.deliveryPlaces
                ?? [];

  if (!places || places.length === 0) {
    // No places configured — skip to ADDRESS
    return {
      nextStep: ConversationStep.ADDRESS,
      sessionUpdate: {},
      message: {
        type: 'text',
        text: { body: '📍 Please type your *full delivery address*:\n\nInclude house number, street, area, and any landmark.' },
      },
    };
  }

  const rows = places.slice(0, 10).map((place, i) => ({
    id:          `place_${i}_${place.name?.replace(/\s+/g, '_')}`,
    title:       place.name?.slice(0, 24) ?? `Zone ${i + 1}`,
    description: `Delivery fee: ${formatCurrency(place.fee ?? place.deliveryFee ?? 0, currency)}`.slice(0, 72),
  }));

  return {
    nextStep: ConversationStep.DELIVERY_PLACE,
    sessionUpdate: {},
    message: {
      type: 'interactive',
      interactive: {
        type: 'list',
        body: { text: '📍 *Select your delivery location:*' },
        action: {
          button: 'Choose Location',
          sections: [{ title: 'Delivery Zones', rows }],
        },
      },
    },
  };
}
