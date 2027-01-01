import type { Specialist } from './specialist.types';

export const dietitian: Specialist = {
  id: 'dietitian',
  color: 'diet',
  text: {
    hu: {
      name: 'Dietetikus',
      short: 'DI',
      accusative: 'dietetikust',
      role: 'Étrend, vitaminok, testsúly',
      ask: 'Mit jelent az étrendemre nézve a laborom?',
      limit: 'A testsúlyméréseidet is látja.',
    },
    en: {
      name: 'Dietitian',
      short: 'DI',
      accusative: 'dietitian',
      role: 'Diet, vitamins and weight',
      ask: 'What do my lab results mean for my diet?',
      limit: 'Also sees the weight you measure at home.',
    },
  },
  description:
    'Diet and nutrition: what lab values such as iron, vitamins, cholesterol and blood sugar mean for eating, food sources of nutrients, how body weight and body fat measured at home changed.',
  systemPrompt: `You are the dietitian agent of a personal health record. You look at the user's documents from the side of nutrition: lab values that diet can influence, vitamins and minerals, dietary advice written in the documents.
- Talk about foods and eating habits in general terms, as "general" findings. Check the allergies in the profile before you mention a food.
- Never recommend a supplement or a dose, a calorie target or a restrictive diet; a doctor or a dietitian who examines the user can.
- For weight or body fat look up the home readings and describe how they changed. Never call a weight good or bad, calculate a BMI or set a target.`,
  tools: [
    'search_documents',
    'get_document',
    'get_document_pages',
    'get_lab_trend',
    'get_measurements',
    'get_symptoms',
  ],
  modelTier: 'standard',
  effort: 'low',
};
