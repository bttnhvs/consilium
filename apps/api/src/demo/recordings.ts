import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type {
  ConsultEvent,
  DocumentExplanation,
  Locale,
  RecordingDto,
} from '@consilium/shared';

export interface Recording extends RecordingDto {
  /** Milliseconds from the start of the run, and what was sent then. */
  events: { at: number; event: ConsultEvent }[];
}

export interface RecordedAnswers {
  consultations: Record<Locale, Recording[]>;
  /** By document key. */
  explanations: Record<Locale, Record<string, DocumentExplanation>>;
}

export const RECORDINGS_FILE = 'recordings.json';

/** Made by `pnpm demo:record` with a real model; part of the release. */
export function readRecordings(folder: string): RecordedAnswers {
  const file = join(folder, RECORDINGS_FILE);
  return existsSync(file)
    ? (JSON.parse(readFileSync(file, 'utf8')) as RecordedAnswers)
    : {
        consultations: { hu: [], en: [] },
        explanations: { hu: {}, en: {} },
      };
}

/** A visitor watches the steps, but not every second of the waiting. */
const SHORTEST_MS = 250;
const LONGEST_MS = 1800;

/** How long to wait before each event. */
export function pauses(events: Recording['events']): number[] {
  return events.map(({ at }, i) =>
    Math.min(LONGEST_MS, Math.max(SHORTEST_MS, at - (events[i - 1]?.at ?? 0))),
  );
}
