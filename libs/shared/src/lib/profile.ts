import * as z from 'zod/mini';
import { isoDateSchema } from './documents';

export const sexes = ['female', 'male'] as const;
export const bloodTypes = [
  '0-',
  '0+',
  'A-',
  'A+',
  'B-',
  'B+',
  'AB-',
  'AB+',
] as const;
export const conditionStatuses = ['active', 'resolved'] as const;
export const medicationKinds = ['drug', 'supplement'] as const;
export const allergySeverities = ['mild', 'moderate', 'severe'] as const;

const text = (max: number) =>
  z.string().check(z.trim(), z.minLength(1), z.maxLength(max));

/** PUT /profile. Every field is optional to give: null means "not given". */
export const profileBasicsSchema = z.object({
  birthDate: z.nullable(
    isoDateSchema.check(
      z.refine(
        (date) =>
          date >= '1900-01-01' && date <= new Date().toISOString().slice(0, 10),
      ),
    ),
  ),
  sex: z.nullable(z.enum(sexes)),
  heightCm: z.nullable(z.int().check(z.minimum(30), z.maximum(250))),
  bloodType: z.nullable(z.enum(bloodTypes)),
});
export type ProfileBasics = z.infer<typeof profileBasicsSchema>;

/** POST /conditions, PUT /conditions/:id */
export const conditionInputSchema = z.object({
  name: text(200),
  status: z.enum(conditionStatuses),
  sinceYear: z.nullable(z.int().check(z.minimum(1900), z.maximum(2100))),
  icd10Code: z.nullable(text(20)),
  /** The document a suggestion came from. */
  sourceDocumentId: z.nullable(z.uuid()),
});
export type ConditionInput = z.infer<typeof conditionInputSchema>;
export type ConditionDto = ConditionInput & { id: string };

/** POST /allergies, PUT /allergies/:id */
export const allergyInputSchema = z.object({
  substance: text(200),
  reaction: z.nullable(text(200)),
  severity: z.nullable(z.enum(allergySeverities)),
});
export type AllergyInput = z.infer<typeof allergyInputSchema>;
export type AllergyDto = AllergyInput & { id: string };

/**
 * POST /medications, PUT /medications/:id. A note of what the user takes, in
 * their words; the app never derives a dose from it.
 */
export const medicationInputSchema = z
  .object({
    name: text(200),
    kind: z.enum(medicationKinds),
    activeIngredient: z.nullable(text(200)),
    dose: z.nullable(text(100)),
    schedule: z.nullable(text(200)),
    startDate: z.nullable(isoDateSchema),
    /** Given when the user no longer takes it. */
    endDate: z.nullable(isoDateSchema),
  })
  .check(
    z.refine(
      ({ startDate, endDate }) =>
        !startDate || !endDate || startDate <= endDate,
    ),
  );
export type MedicationInput = z.infer<typeof medicationInputSchema>;
export type MedicationDto = MedicationInput & { id: string };

interface SuggestionSource {
  documentId: string;
  documentTitle: string;
  documentDate: string | null;
  page: number | null;
}

/** A medication read from a document that is not in the profile. */
export interface MedicationSuggestionDto extends SuggestionSource {
  kind: 'medication';
  key: string;
  name: string;
  dose: string | null;
  schedule: string | null;
}

/** A diagnosis read from a document that is not in the profile. */
export interface ConditionSuggestionDto extends SuggestionSource {
  kind: 'condition';
  /** Identifies the diagnosis across documents. */
  key: string;
  name: string;
  icd10Code: string | null;
}

export type ProfileSuggestionDto =
  ConditionSuggestionDto | MedicationSuggestionDto;

/** POST /profile/suggestions/dismiss */
export const dismissSuggestionSchema = z.object({ key: text(220) });
export type DismissSuggestion = z.infer<typeof dismissSuggestionSchema>;

/** GET /profile */
export interface ProfileDto extends ProfileBasics {
  conditions: ConditionDto[];
  allergies: AllergyDto[];
  medications: MedicationDto[];
  suggestions: ProfileSuggestionDto[];
}
