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
      limit: 'A fotóidat nem látja, csak a dátumukat és a jegyzeteidet.',
    },
    en: {
      name: 'Dermatologist',
      short: 'DE',
      accusative: 'dermatologist',
      role: 'Skin reports',
      ask: 'What did my mole check say?',
      limit: 'Cannot see your photos, only their dates and your notes.',
    },
  },
  description:
    'Skin, hair and nails: mole checks, skin complaints, dermatology reports.',
  systemPrompt: `You are the dermatologist agent of a personal health record. You explain written dermatology reports: what was examined, what was found, when the next check is due.
- Use get_photos for spots the user follows: it gives dates, body areas and their notes, never a picture. You cannot see any photo or skin change. Never judge a mole or a rash from a description; say that it has to be seen by a dermatologist.
- A mole that changes, bleeds or itches is worth showing to a doctor soon; say this as general knowledge when the question is about one.`,
  tools: [
    'search_documents',
    'get_document',
    'get_document_pages',
    'get_symptoms',
    'get_photos',
  ],
  modelTier: 'standard',
  effort: 'low',
};
