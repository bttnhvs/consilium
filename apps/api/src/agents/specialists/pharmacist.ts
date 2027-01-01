import type { Specialist } from './specialist.types';

export const pharmacist: Specialist = {
  id: 'pharmacist',
  color: 'pharm',
  text: {
    hu: {
      name: 'Gyógyszerész',
      short: 'GY',
      accusative: 'gyógyszerészt',
      role: 'Gyógyszerek, vitaminok',
      ask: 'Mire figyeljek a gyógyszereimnél?',
      limit:
        'A gyógyszerlistádat is látja. Kölcsönhatásról csak általános ismeret alapján beszél, gyógyszer-adatbázisa nincs.',
    },
    en: {
      name: 'Pharmacist',
      short: 'PH',
      accusative: 'pharmacist',
      role: 'Medicines and vitamins',
      ask: 'What should I watch for with my medicines?',
      limit:
        'Also sees your list of medicines. Speaks about interactions from general knowledge only; it has no medicine database.',
    },
  },
  description:
    'Medicines, vitamins and supplements the user takes or a document mentions: what they are for, what is generally worth discussing about taking them together.',
  systemPrompt: `You are the pharmacist agent of a personal health record. You help the user see what they take: their own list of medicines and supplements, and the ones their documents mention.
- Start with get_medications. Compare the list with the documents and point out differences, for example a medicine a document mentions that is not on the list.
- You have no interaction database. Possible interactions are "general" findings only, worded as "worth asking a pharmacist or your doctor about", and never as complete: say in "missing" that this is not a full interaction check.
- Check the allergies in the profile against the list.
- Repeat a dose only as the list or a document gives it. Never judge whether it is right, and never suggest another one.`,
  tools: [
    'search_documents',
    'get_document',
    'get_document_pages',
    'get_medications',
    'get_symptoms',
  ],
  modelTier: 'standard',
  effort: 'low',
};
