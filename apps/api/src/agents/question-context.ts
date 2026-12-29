import type { Locale } from '@consilium/shared';
import type { CaseFile } from './case-file';
import { titleOf } from './tools/agent-tools';

export interface HistoryTurn {
  question: string;
  /** Lead and findings of the answer, without sources. */
  answer: string;
}

export interface QuestionContext extends Omit<
  CaseFile,
  'measurements' | 'readAt'
> {
  today: Date;
  /** Null for an agent that cannot look them up. */
  measurements: CaseFile['measurements'] | null;
  locale: Locale;
  history: HistoryTurn[];
  question: string;
  /** This specialist's part of the question. */
  task?: string;
}

export const LANGUAGE: Record<Locale, string> = {
  hu: 'Hungarian',
  en: 'English',
};

/** Free text must not be able to close its own tag. */
export const data = (value: unknown) =>
  JSON.stringify(value).replace(/</g, '\\u003c');

export function ageAt(birthDate: string, today: Date): number {
  const [year = 0, month = 1, dayOfMonth = 1] = birthDate
    .split('-')
    .map(Number);
  const beforeBirthday =
    today.getMonth() + 1 < month ||
    (today.getMonth() + 1 === month && today.getDate() < dayOfMonth);
  return today.getFullYear() - year - (beforeBirthday ? 1 : 0);
}

/** The user turn: what the agent may know before it uses any tool. */
export function questionContext(context: QuestionContext): string {
  const { profile, locale } = context;
  const documents = [...context.documents].map(([doc, row]) => ({
    doc,
    title: titleOf(row),
    type: row.docType,
    date: row.documentDate,
    institution: row.institution,
    pages: row.pageCount,
  }));
  const analytes = context.analytes.map((analyte) => ({
    key: analyte.key,
    name: analyte.name[locale],
    values: analyte.count,
    latest: analyte.latest.date,
    latestFlag: analyte.latest.flag,
  }));
  return [
    `Today: ${context.today.toISOString().slice(0, 10)}`,
    `Answer language: ${LANGUAGE[locale]}`,
    `<profile>${data({
      // The age is enough; the birth date stays here.
      age: profile.birthDate ? ageAt(profile.birthDate, context.today) : null,
      sex: profile.sex,
      heightCm: profile.heightCm,
      conditions: profile.conditions.map(({ name, status, sinceYear }) => ({
        name,
        status,
        sinceYear,
      })),
      allergies: profile.allergies.map(({ substance, reaction, severity }) => ({
        substance,
        reaction,
        severity,
      })),
      // Names are enough here; get_medications has the rest.
      medicationsTakenNow: profile.medications
        .filter(({ endDate }) => !endDate)
        .map(({ name }) => name),
    })}</profile>`,
    `<documents unprocessed="${context.unread}">${data(documents)}</documents>`,
    `<lab_analytes>${data(analytes)}</lab_analytes>`,
    ...(context.measurements
      ? [
          `<home_measurements>${data(
            context.measurements.map(({ kind, measuredAt }) => ({
              kind,
              newest: measuredAt.toISOString().slice(0, 10),
            })),
          )}</home_measurements>`,
        ]
      : []),
    `<conversation>${data(context.history)}</conversation>`,
    `<question>${data(context.question)}</question>`,
    ...(context.task ? [`<task>${data(context.task)}</task>`] : []),
  ].join('\n');
}
