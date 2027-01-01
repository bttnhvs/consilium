import * as z from 'zod/mini';
import { localeSchema } from './auth';

/** What the AI was used for, in the order of the settings page. */
export const usagePurposes = [
  'questions',
  'documents',
  'explanations',
  'search',
] as const;
export type UsagePurpose = (typeof usagePurposes)[number];

/** GET /usage: this calendar month. */
export interface UsageDto {
  items: { purpose: UsagePurpose; count: number; tokens: number }[];
  questionsToday: number;
  dailyLimit: number;
}

/** PUT /auth/locale */
export const localeInputSchema = z.object({ locale: localeSchema });
export type LocaleInput = z.infer<typeof localeInputSchema>;
