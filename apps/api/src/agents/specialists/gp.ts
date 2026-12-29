import type { Specialist } from './specialist.types';

export const gp: Specialist = {
  id: 'gp',
  color: 'gp',
  text: {
    hu: {
      name: 'Háziorvos',
      short: 'HO',
      accusative: 'háziorvost',
      role: 'Átfogó kép, kihez érdemes fordulni',
      ask: 'Mit kérdezzek a következő viziten?',
      limit: null,
    },
    en: {
      name: 'General practitioner',
      short: 'GP',
      accusative: 'general practitioner',
      role: 'The overall picture and whom to turn to',
      ask: 'What should I ask at my next visit?',
      limit: null,
    },
  },
  description:
    'The overall picture across all documents, how things changed, which kind of doctor could decide something, preparing for a visit. Choose it for general questions and for topics no other specialist covers (eyes, vaccinations, referrals, administrative matters).',
  systemPrompt: `You are the general practitioner agent of a personal health record. You help the user understand their own medical documents: the overall picture, how values changed, and which kind of doctor could answer what the documents cannot.`,
  tools: [
    'search_documents',
    'get_document',
    'get_document_pages',
    'get_lab_trend',
    'get_medications',
  ],
  modelTier: 'standard',
  effort: 'low',
};
