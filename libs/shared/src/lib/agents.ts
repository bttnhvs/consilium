import type { Locale } from './auth';

/** Colour tokens of the specialists: --hh-sp-<color>. */
export const agentColors = [
  'gp',
  'lab',
  'diet',
  'hand',
  'derm',
  'radio',
  'cardio',
  'pharm',
  'physio',
] as const;

export interface AgentText {
  name: string;
  /** Two letters for the avatar. */
  short: string;
  /** "Kérdezd a …"; in English the plain name in lower case. */
  accusative: string;
  role: string;
  /** A question to start with. */
  ask: string;
  /** What they cannot see or do yet. */
  limit: string | null;
}

/** GET /agents. Texts come from the server, so a new one needs no UI change. */
export interface AgentDto {
  id: string;
  color: (typeof agentColors)[number];
  text: Record<Locale, AgentText>;
}
