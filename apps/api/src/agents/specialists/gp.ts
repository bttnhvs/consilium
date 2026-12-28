import { GP_PROMPT } from './gp.prompt';
import type { Specialist } from './specialist.types';

export const gp: Specialist = {
  id: 'gp',
  name: { hu: 'Háziorvos', en: 'General practitioner' },
  systemPrompt: GP_PROMPT,
  tools: [
    'search_documents',
    'get_document',
    'get_document_pages',
    'get_lab_trend',
  ],
  modelTier: 'standard',
  effort: 'low',
};
