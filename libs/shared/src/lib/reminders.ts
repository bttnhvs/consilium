import * as z from 'zod/mini';
import { isoDateSchema } from './documents';

export const reminderKinds = ['checkup', 'screening', 'other'] as const;
/** Months between two occasions; 0 does not repeat. */
export const reminderRepeats = [0, 3, 6, 12, 24, 36] as const;
/** Key of a suggestion the user accepted or refused. */
const suggestionKeySchema = z.string().check(z.regex(/^fu:[0-9a-f:-]{10,80}$/));

/** PUT /reminders/:id */
export const reminderInputSchema = z.object({
  kind: z.enum(reminderKinds),
  title: z.string().check(z.trim(), z.minLength(1), z.maxLength(200)),
  note: z.nullable(
    z.string().check(z.trim(), z.minLength(1), z.maxLength(500)),
  ),
  dueOn: isoDateSchema,
  repeatMonths: z.literal(reminderRepeats),
  sourceDocumentId: z.nullable(z.uuid()),
});
export type ReminderInput = z.infer<typeof reminderInputSchema>;

/** POST /reminders; the key says which suggestion it came from. */
export const reminderCreateSchema = z.extend(reminderInputSchema, {
  suggestionKey: z.optional(suggestionKeySchema),
});
export type ReminderCreate = z.infer<typeof reminderCreateSchema>;

/** POST /reminders/:id/done: the day on the user's clock. */
export const reminderDoneSchema = z.object({ doneOn: isoDateSchema });
export type ReminderDone = z.infer<typeof reminderDoneSchema>;

/** POST /reminders/suggestions/dismiss */
export const reminderDismissSchema = z.object({ key: suggestionKeySchema });
export type ReminderDismiss = z.infer<typeof reminderDismissSchema>;

export interface ReminderDto extends ReminderInput {
  id: string;
  doneOn: string | null;
  sourceTitle: string | null;
}

/** A check-up a document asks for; never added without the user. */
export interface ReminderSuggestionDto {
  key: string;
  title: string;
  dueOn: string;
  page: number | null;
  documentId: string;
  documentTitle: string;
}

/** GET /reminders: open ones by date, done ones latest first. */
export interface RemindersDto {
  open: ReminderDto[];
  done: ReminderDto[];
  suggestions: ReminderSuggestionDto[];
}
