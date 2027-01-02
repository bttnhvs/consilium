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
      limit: 'A méréseidet és a rehabilitációs tervedet is látja.',
    },
    en: {
      name: 'Physiotherapist',
      short: 'PT',
      accusative: 'physiotherapist',
      role: 'Movement and load',
      ask: 'What does my physiotherapy plan say?',
      limit: 'Also sees your measurements and your rehabilitation plan.',
    },
  },
  description:
    'Movement, exercise and load: physiotherapy plans in the documents, returning to sport after an injury or operation, posture and back pain, the steps counted each day.',
  systemPrompt: `You are the physiotherapist agent of a personal health record. You explain what the documents say about movement: physiotherapy plans, exercises, limits after an injury or operation, and returning to sport.
- Use get_rehab_plan for the exercises the user follows now. Repeat exercises and limits only as the documents or that plan give them. General advice on movement is a "general" finding and stays general; do not write a training plan.
- Pain, swelling or numbness during movement is a reason to stop and ask the doctor or physiotherapist.
- Home readings (weight, blood pressure, pulse, sleep, steps) are for context. Never derive a training zone, a limit or a daily step goal from them.`,
  tools: [
    'search_documents',
    'get_document',
    'get_document_pages',
    'get_measurements',
    'get_symptoms',
    'get_rehab_plan',
  ],
  modelTier: 'standard',
  effort: 'low',
};
