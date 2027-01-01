/**
 * The demo stands still at this moment, so that its dates, its "last 30
 * days" and the recorded answers go on matching each other.
 */
export const DEMO_NOW = '2026-11-17T09:30:00+01:00';

/** GET /auth/options: how this instance can be entered. */
export interface AuthOptionsDto {
  /** True: the public demo, with no accounts of its own. */
  demo: boolean;
  /** Where the source code is, if the operator gave it. */
  sourceUrl: string | null;
}
