import * as z from 'zod/mini';
import type { UrgentKind } from './consult';
import { isoDateSchema } from './documents';

export const symptomSeverities = ['mild', 'moderate', 'severe'] as const;
export type SymptomSeverity = (typeof symptomSeverities)[number];

const DAY_MS = 86_400_000;
/** A day that has come somewhere on Earth; clocks and zones differ. */
export const pastDateSchema = isoDateSchema.check(
  z.refine(
    (date) =>
      date >= '1900-01-01' &&
      date <= new Date(Date.now() + DAY_MS).toISOString().slice(0, 10),
  ),
);

/** POST /symptoms, PUT /symptoms/:id */
export const symptomInputSchema = z.object({
  date: pastDateSchema,
  text: z.string().check(z.trim(), z.minLength(1), z.maxLength(1000)),
  severity: z.enum(symptomSeverities),
  tags: z
    .array(
      z
        .string()
        .check(z.trim(), z.toLowerCase(), z.minLength(1), z.maxLength(40)),
    )
    .check(z.maxLength(10)),
});
export type SymptomInput = z.infer<typeof symptomInputSchema>;
export type SymptomDto = SymptomInput & { id: string };

/** GET /symptoms: latest day first. */
export interface SymptomsDto {
  items: SymptomDto[];
}

/**
 * What saving answers. The entry is stored either way; words of an emergency
 * bring up a fixed notice.
 */
export interface SymptomSavedDto {
  urgent: UrgentKind | null;
}
