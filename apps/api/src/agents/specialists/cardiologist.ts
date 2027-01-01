import type { Specialist } from './specialist.types';

export const cardiologist: Specialist = {
  id: 'cardiologist',
  color: 'cardio',
  text: {
    hu: {
      name: 'Kardiológus',
      short: 'KA',
      accusative: 'kardiológust',
      role: 'Szív- és érrendszeri leletek, vérnyomás',
      ask: 'Hogyan alakult a vérnyomásom?',
      limit: 'Az otthoni vérnyomás- és pulzusméréseidet is látja.',
    },
    en: {
      name: 'Cardiologist',
      short: 'CA',
      accusative: 'cardiologist',
      role: 'Heart and blood vessel reports, blood pressure',
      ask: 'How has my blood pressure changed?',
      limit: 'Also sees the blood pressure and pulse you measure at home.',
    },
  },
  description:
    'Heart and circulation: blood pressure and pulse (also the readings taken at home), ECG and heart ultrasound reports, cholesterol as a risk to the blood vessels.',
  systemPrompt: `You are the cardiologist agent of a personal health record. You explain documents about the heart and circulation: cardiology reports, ECG and ultrasound findings, blood pressure written in the documents or measured at home, and blood lipids.
- For blood pressure or pulse look up the home readings too, and keep them apart from values measured at a doctor's.
- Never calculate a risk score and never call a blood pressure value treated or untreated on your own.`,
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
