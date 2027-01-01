import * as z from 'zod/mini';
import { pastDateSchema } from './symptoms';

const text = (max: number) =>
  z.string().check(z.trim(), z.minLength(1), z.maxLength(max));

export const MAX_TIMES_PER_DAY = 5;

/** POST /rehab-plans, PUT /rehab-plans/:id */
export const rehabPlanInputSchema = z.object({
  title: text(100),
  startedOn: pastDateSchema,
  note: z.nullable(text(500)),
  sourceDocumentId: z.nullable(z.uuid()),
});
export type RehabPlanInput = z.infer<typeof rehabPlanInputSchema>;

/** POST /rehab-plans/:id/exercises, PUT /rehab-exercises/:id */
export const rehabExerciseInputSchema = z.object({
  name: text(100),
  /** Free text such as "3 × 10"; the app does not count with it. */
  amount: text(100),
  timesPerDay: z.int().check(z.minimum(1), z.maximum(MAX_TIMES_PER_DAY)),
  instructions: z.nullable(text(500)),
});
export type RehabExerciseInput = z.infer<typeof rehabExerciseInputSchema>;

/** PUT /rehab-exercises/:id/log/:day: the final count, so it can be repeated. */
export const rehabLogSchema = z.object({
  times: z.int().check(z.minimum(0), z.maximum(MAX_TIMES_PER_DAY)),
});
export type RehabLog = z.infer<typeof rehabLogSchema>;

export type RehabExerciseDto = RehabExerciseInput & {
  id: string;
  doneToday: number;
};

export type RehabPlanDto = RehabPlanInput & {
  id: string;
  sourceTitle: string | null;
  exercises: RehabExerciseDto[];
  /** The last seven days, today last. */
  week: { day: string; times: number }[];
};

/** GET /rehab-plans */
export interface RehabDto {
  /** The day of the server the ticks belong to. */
  today: string;
  /** One plan runs at a time. */
  current: RehabPlanDto | null;
  closed: { id: string; title: string; startedOn: string; endedOn: string }[];
}
