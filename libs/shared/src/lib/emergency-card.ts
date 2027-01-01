import * as z from 'zod/mini';

export const emergencyRows = [
  'born',
  'allergies',
  'medications',
  'conditions',
  'bloodType',
] as const;
export type EmergencyRow = (typeof emergencyRows)[number];

interface Bilingual {
  hu: string;
  en: string;
}

/**
 * GET /emergency-card: the words of the page, in both languages at once.
 * The PDF is set from the same.
 */
export interface EmergencyCardDto {
  title: Bilingual;
  name: Bilingual;
  rows: { row: EmergencyRow; label: Bilingual; lines: string[] }[];
  contact: Bilingual;
  footer: Bilingual;
  date: string;
}

const line = z
  .string()
  .check(z.trim(), z.maxLength(100), z.regex(/^[^\n\r\t]*$/));

/**
 * POST /export/emergency-card. Only for the page: these are neither stored
 * nor logged. Empty ones leave a line to write on.
 */
export const emergencyExportSchema = z.object({
  name: line,
  contactName: line,
  contactPhone: line,
});
export type EmergencyExport = z.infer<typeof emergencyExportSchema>;
