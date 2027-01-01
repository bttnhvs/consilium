import * as z from 'zod/mini';
import { localeSchema, PASSWORD_MAX_LENGTH } from './auth';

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

/** DELETE /account: asked again, since it cannot be undone. */
export const accountDeleteSchema = z.object({
  password: z.string().check(z.minLength(1), z.maxLength(PASSWORD_MAX_LENGTH)),
});
export type AccountDelete = z.infer<typeof accountDeleteSchema>;
