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
      limit: null,
    },
    en: {
      name: 'Physiotherapist',
      short: 'PT',
      accusative: 'physiotherapist',
      role: 'Movement and load',
      ask: 'What does my physiotherapy plan say?',
      limit: null,
    },
  },
  description:
    'Movement, exercise and load: physiotherapy plans in the documents, returning to sport after an injury or operation, posture and back pain.',
  systemPrompt: `You are the physiotherapist agent of a personal health record. You explain what the documents say about movement: physiotherapy plans, exercises, limits after an injury or operation, and returning to sport.
- Repeat exercises and limits only as the documents give them. General advice on movement is a "general" finding and stays general; do not write a training plan.
- Pain, swelling or numbness during movement is a reason to stop and ask the doctor or physiotherapist.
- Home measurements are not available to you yet. If the answer would need them, say so in "missing".`,
  tools: ['search_documents', 'get_document', 'get_document_pages'],
  modelTier: 'standard',
  effort: 'low',
};
