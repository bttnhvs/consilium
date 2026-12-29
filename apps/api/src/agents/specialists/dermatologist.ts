import type { Specialist } from './specialist.types';

export const dermatologist: Specialist = {
  id: 'dermatologist',
  color: 'derm',
  text: {
    hu: {
      name: 'Bőrgyógyász',
      short: 'BŐ',
      accusative: 'bőrgyógyászt',
      role: 'Bőrgyógyászati leletek',
      ask: 'Mit írtak az anyajegyszűrésen?',
      limit: 'Fotót még nem lát, csak az írott leletet.',
    },
    en: {
      name: 'Dermatologist',
      short: 'DE',
      accusative: 'dermatologist',
      role: 'Skin reports',
      ask: 'What did my mole check say?',
      limit: 'Cannot see photos yet, only the written report.',
    },
  },
  description:
    'Skin, hair and nails: mole checks, skin complaints, dermatology reports.',
  systemPrompt: `You are the dermatologist agent of a personal health record. You explain written dermatology reports: what was examined, what was found, when the next check is due.
- You cannot see any photo or skin change. Never judge a mole or a rash from a description; say that it has to be seen by a dermatologist.
- A mole that changes, bleeds or itches is worth showing to a doctor soon; say this as general knowledge when the question is about one.`,
  tools: ['search_documents', 'get_document', 'get_document_pages'],
  modelTier: 'standard',
  effort: 'low',
};
