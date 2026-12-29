import type { LabAnalyteDto, Locale, ProfileDto } from '@consilium/shared';
import type { DocumentRow } from '../db/schema';
import { titleOf } from './tools/agent-tools';

export interface HistoryTurn {
  question: string;
  /** Lead and findings of the answer, without sources. */
  answer: string;
}

export interface QuestionContext {
  today: Date;
  locale: Locale;
  profile: ProfileDto;
  documents: ReadonlyMap<string, DocumentRow>;
  /** Documents that are not processed (yet). */
  unread: number;
  analytes: LabAnalyteDto[];
  history: HistoryTurn[];
  question: string;
}

const LANGUAGE: Record<Locale, string> = {
  hu: 'Hungarian',
  en: 'English',
};

/** Free text must not be able to close its own tag. */
const data = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c');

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
      // What the user wrote down; "until" means no longer taken.
      medications: profile.medications.map((medication) => ({
        name: medication.name,
        kind: medication.kind,
        activeIngredient: medication.activeIngredient,
        dose: medication.dose,
        schedule: medication.schedule,
        since: medication.startDate,
        until: medication.endDate,
      })),
    })}</profile>`,
    `<documents unprocessed="${context.unread}">${data(documents)}</documents>`,
    `<lab_analytes>${data(analytes)}</lab_analytes>`,
    `<conversation>${data(context.history)}</conversation>`,
    `<question>${data(context.question)}</question>`,
  ].join('\n');
}
