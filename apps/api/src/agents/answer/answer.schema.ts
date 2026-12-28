import { findingBases } from '@consilium/shared';
import * as z from 'zod/mini';

/** What a specialist returns, before its sources are checked. */
export const specialistAnswerSchema = z.object({
  lead: z.string(),
  findings: z.array(
    z.object({
      title: z.nullable(z.string()),
      text: z.string(),
      basis: z.enum(findingBases),
      attention: z.boolean(),
      citations: z.array(
        z.object({ doc: z.string(), page: z.int(), quote: z.string() }),
      ),
    }),
  ),
  missing: z.array(z.string()),
  questions: z.array(z.string()),
  urgent: z.boolean(),
});
export type SpecialistAnswer = z.infer<typeof specialistAnswerSchema>;
