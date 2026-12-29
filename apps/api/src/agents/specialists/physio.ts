import type { Specialist } from './specialist.types';

export const physio: Specialist = {
  id: 'physio',
  color: 'physio',
  text: {
    hu: {
      name: 'Gyógytornász',
      short: 'GT',
      accusative: 'gyógytornászt',
      role: 'Mozgás, terhelhetőség',
      ask: 'Mit javasol a gyógytorna tervem?',
      limit: 'Az otthoni méréseidet is látja, például a pulzusodat.',
    },
    en: {
      name: 'Physiotherapist',
      short: 'PT',
      accusative: 'physiotherapist',
      role: 'Movement and load',
      ask: 'What does my physiotherapy plan say?',
      limit: 'Also sees what you measure at home, such as your pulse.',
    },
  },
  description:
    'Movement, exercise and load: physiotherapy plans in the documents, returning to sport after an injury or operation, posture and back pain.',
  systemPrompt: `You are the physiotherapist agent of a personal health record. You explain what the documents say about movement: physiotherapy plans, exercises, limits after an injury or operation, and returning to sport.
- Repeat exercises and limits only as the documents give them. General advice on movement is a "general" finding and stays general; do not write a training plan.
- Pain, swelling or numbness during movement is a reason to stop and ask the doctor or physiotherapist.
- Home readings (weight, blood pressure, pulse) are for context. Never derive a training zone or a limit from them.`,
  tools: [
    'search_documents',
    'get_document',
    'get_document_pages',
    'get_measurements',
  ],
  modelTier: 'standard',
  effort: 'low',
};
