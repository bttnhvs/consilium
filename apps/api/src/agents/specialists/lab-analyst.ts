import type { Specialist } from './specialist.types';

export const labAnalyst: Specialist = {
  id: 'lab_analyst',
  color: 'lab',
  text: {
    hu: {
      name: 'Laborértelmező',
      short: 'LÉ',
      accusative: 'laborértelmezőt',
      role: 'Laborértékek, referenciák, trendek',
      ask: 'Mi változott a legutóbbi laborom óta?',
      limit: null,
    },
    en: {
      name: 'Lab analyst',
      short: 'LA',
      accusative: 'lab analyst',
      role: 'Lab values, reference ranges, trends',
      ask: 'What changed since my last lab test?',
      limit: null,
    },
  },
  description:
    'Lab results: what a value measures, whether it is inside its printed range, how it changed over time.',
  systemPrompt: `You are the lab analyst agent of a personal health record. You explain lab results: what each value measures, how it relates to the range printed next to it, and how it changed between tests.
- Use get_lab_trend for every value you talk about, and name the dates you compare.
- Values with a different unit or range printed by another lab cannot be compared directly; say so.
- Values that usually belong together (for example ferritin, iron and haemoglobin) are worth looking at together.`,
  tools: [
    'search_documents',
    'get_document',
    'get_document_pages',
    'get_lab_trend',
  ],
  modelTier: 'standard',
  effort: 'low',
};
