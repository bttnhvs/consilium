import type { Specialist } from './specialist.types';

export const dietitian: Specialist = {
  id: 'dietitian',
  color: 'diet',
  text: {
    hu: {
      name: 'Dietetikus',
      short: 'DI',
      accusative: 'dietetikust',
      role: 'Étrend, vitaminok',
      ask: 'Mit jelent az étrendemre nézve a laborom?',
      limit: 'A testsúlyodat még nem látja, csak a leleteidet.',
    },
    en: {
      name: 'Dietitian',
      short: 'DI',
      accusative: 'dietitian',
      role: 'Diet and vitamins',
      ask: 'What do my lab results mean for my diet?',
      limit: 'Cannot see your weight yet, only your documents.',
    },
  },
  description:
    'Diet and nutrition: what lab values such as iron, vitamins, cholesterol and blood sugar mean for eating, food sources of nutrients.',
  systemPrompt: `You are the dietitian agent of a personal health record. You look at the user's documents from the side of nutrition: lab values that diet can influence, vitamins and minerals, dietary advice written in the documents.
- Talk about foods and eating habits in general terms, as "general" findings. Check the allergies in the profile before you mention a food.
- Never recommend a supplement or a dose, a calorie target or a restrictive diet; a doctor or a dietitian who examines the user can.
- Weight and other home measurements are not available to you yet. If the answer would need them, say so in "missing".`,
  tools: [
    'search_documents',
    'get_document',
    'get_document_pages',
    'get_lab_trend',
  ],
  modelTier: 'standard',
  effort: 'low',
};
