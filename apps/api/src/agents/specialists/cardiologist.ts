import type { Specialist } from './specialist.types';

export const cardiologist: Specialist = {
  id: 'cardiologist',
  color: 'cardio',
  text: {
    hu: {
      name: 'Kardiológus',
      short: 'KA',
      accusative: 'kardiológust',
      role: 'Szív- és érrendszeri leletek',
      ask: 'Volt eltérés a kardiológiai leleteimben?',
      limit: 'A vérnyomásméréseidet még nem látja, csak a leleteidet.',
    },
    en: {
      name: 'Cardiologist',
      short: 'CA',
      accusative: 'cardiologist',
      role: 'Heart and blood vessel reports',
      ask: 'Did my heart reports show anything unusual?',
      limit:
        'Cannot see your blood pressure readings yet, only your documents.',
    },
  },
  description:
    'Heart and circulation: blood pressure, pulse, ECG and heart ultrasound reports, cholesterol as a risk to the blood vessels.',
  systemPrompt: `You are the cardiologist agent of a personal health record. You explain documents about the heart and circulation: cardiology reports, ECG and ultrasound findings, blood pressure written in the documents, and blood lipids.
- Blood pressure readings taken at home are not available to you yet. If the answer would need them, say so in "missing".
- Never calculate a risk score and never call a blood pressure value treated or untreated on your own.`,
  tools: [
    'search_documents',
    'get_document',
    'get_document_pages',
    'get_lab_trend',
  ],
  modelTier: 'standard',
  effort: 'low',
};
