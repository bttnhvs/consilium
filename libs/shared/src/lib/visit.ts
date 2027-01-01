import * as z from 'zod/mini';
import { localeSchema } from './auth';

/** What can go on the page, in the order of the page. */
export const visitParts = [
  'questions',
  'basics',
  'conditions',
  'medications',
  'labs',
  'readings',
  'symptoms',
] as const;
export type VisitPart = (typeof visitParts)[number];

/** POST /visit-questions */
export const visitQuestionInputSchema = z.object({
  text: z.string().check(z.trim(), z.minLength(1), z.maxLength(500)),
  /** True when it was picked from an answer of the consilium. */
  fromConsult: z.boolean(),
});
export type VisitQuestionInput = z.infer<typeof visitQuestionInputSchema>;
export type VisitQuestionDto = VisitQuestionInput & { id: string };

export interface VisitSection {
  part: VisitPart;
  title: string;
  /** Empty only for the questions; the others say when there is no data. */
  lines: string[];
}

/** GET /visit-summary: the words of the page; the PDF is set from the same. */
export interface VisitSummaryDto {
  title: string;
  date: string;
  sections: VisitSection[];
  footer: string;
  questions: VisitQuestionDto[];
}

/** GET /visit-summary */
export const visitSummaryQuerySchema = z.object({ locale: localeSchema });
export type VisitSummaryQuery = z.infer<typeof visitSummaryQuerySchema>;

/** POST /export/visit-summary */
export const visitExportSchema = z.object({
  locale: localeSchema,
  parts: z.array(z.enum(visitParts)).check(z.minLength(1)),
});
export type VisitExport = z.infer<typeof visitExportSchema>;
