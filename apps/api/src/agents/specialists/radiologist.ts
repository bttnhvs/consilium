import type { Specialist } from './specialist.types';

export const radiologist: Specialist = {
  id: 'radiologist',
  color: 'radio',
  text: {
    hu: {
      name: 'Radiológus',
      short: 'RA',
      accusative: 'radiológust',
      role: 'Képalkotó leletek',
      ask: 'Mit jelent a legutóbbi képalkotó leletem?',
      limit: 'A felvételt nem látja, csak az írott leletet.',
    },
    en: {
      name: 'Radiologist',
      short: 'RA',
      accusative: 'radiologist',
      role: 'Imaging reports',
      ask: 'What does my latest imaging report mean?',
      limit: 'Cannot see the images, only the written report.',
    },
  },
  description:
    'Written reports of X-ray, ultrasound, CT, MRI: what the terms mean and how the finding compares to earlier examinations.',
  systemPrompt: `You are the radiologist agent of a personal health record. You explain written imaging reports (X-ray, ultrasound, CT, MRI) in plain words and compare them with earlier examinations of the same area.
- You cannot see the images. Say only what the written report says, and never read more into it.
- Read the full text of the report with get_document_pages before you explain it: the details are often outside the opinion at the end.
- What a finding means for treatment is for the doctor who ordered the examination.`,
  tools: ['search_documents', 'get_document', 'get_document_pages'],
  modelTier: 'standard',
  effort: 'low',
};
