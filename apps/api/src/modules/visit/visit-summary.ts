import {
  type LabAnalyteDto,
  type Locale,
  type MeasurementKind,
  type MeasurementStats,
  type MeasurementValues,
  isDailyKind,
  KIND_METRIC,
  METRIC_LIMITS,
  type ProfileDto,
  type SymptomDto,
  type VisitPart,
  visitParts,
  type VisitQuestionDto,
  type VisitSummaryDto,
} from '@consilium/shared';
import { VISIT_TEXTS } from './visit-texts';

/** Enough for the doctor, and still about one page. */
const MAX_LINES = 12;

export interface VisitData {
  questions: VisitQuestionDto[];
  profile: ProfileDto;
  analytes: LabAnalyteDto[];
  readings: { kind: MeasurementKind; stats: MeasurementStats }[];
  symptoms: SymptomDto[];
}

/** "a, b" without the missing ones. */
const join = (...parts: (string | number | null | undefined | false)[]) =>
  parts.filter(Boolean).join(', ');

function ageOn(birthDate: string, today: string): number {
  const years = Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4));
  return today.slice(5) < birthDate.slice(5) ? years - 1 : years;
}

/**
 * The words of the page, from stored data only: nothing is judged or filled
 * in, and where there is no data it says so.
 */
export function visitSummary(
  data: VisitData,
  locale: Locale,
  today: string,
): VisitSummaryDto {
  const t = VISIT_TEXTS[locale];
  const tag = locale === 'en' ? 'en-GB' : 'hu-HU';
  const date = (iso: string) =>
    new Intl.DateTimeFormat(tag, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(`${iso}T12:00:00Z`));
  const number = (value: number, digits = 3) =>
    new Intl.NumberFormat(tag, { maximumFractionDigits: digits }).format(value);

  const lab = ({ name, unit, latest }: LabAnalyteDto): string => {
    const { value, refLow, refHigh, flag } = latest;
    const range =
      refLow !== null && refHigh !== null
        ? `${number(refLow)}–${number(refHigh)}`
        : refHigh !== null
          ? `< ${number(refHigh)}`
          : refLow !== null
            ? `> ${number(refLow)}`
            : null;
    const note = join(
      flag && flag !== 'normal' && t.flags[flag],
      range && `${t.range}: ${range}`,
    );
    return join(
      `${name[locale]}: ${[number(value), unit].filter(Boolean).join(' ')}${note && ` (${note})`}`,
      latest.date && date(latest.date),
      latest.institution,
    );
  };

  const reading = ({ kind, stats }: VisitData['readings'][number]): string => {
    const value = (values: MeasurementValues) =>
      kind === 'blood_pressure'
        ? `${values.bp_systolic ?? '–'}/${values.bp_diastolic ?? '–'}`
        : kind === 'sleep'
          ? t.duration(
              Math.floor((values.sleep_minutes ?? 0) / 60),
              (values.sleep_minutes ?? 0) % 60,
            )
          : number(
              values[KIND_METRIC[kind]] ?? NaN,
              METRIC_LIMITS[KIND_METRIC[kind]].decimals,
            );
    const note = (isDailyKind(kind) ? t.days : t.readings)(
      stats.count,
      value(stats.lowest),
      value(stats.highest),
    );
    const average = [value(stats.average), t.units[kind]]
      .filter(Boolean)
      .join(' ');
    return `${t.kinds[kind]}: ${average} (${note})`;
  };

  const { profile } = data;
  const lines: Record<VisitPart, string[]> = {
    questions: data.questions.map(({ text }) => text),
    basics: [
      profile.birthDate &&
        t.born(date(profile.birthDate), ageOn(profile.birthDate, today)),
      profile.sex && t.sex[profile.sex],
      profile.heightCm && t.height(profile.heightCm),
      profile.bloodType && t.bloodType(profile.bloodType),
      ...(profile.allergies.length
        ? profile.allergies.map(({ substance, reaction, severity }) => {
            const note = join(
              reaction,
              severity && t.allergySeverity[severity],
            );
            return `${t.allergy}: ${substance}${note && ` (${note})`}`;
          })
        : [t.noAllergy]),
    ].filter((line): line is string => Boolean(line)),
    conditions: profile.conditions.map(({ name, sinceYear, status }) =>
      join(
        name,
        sinceYear && t.since(sinceYear),
        status === 'resolved' && t.resolved,
      ),
    ),
    medications: profile.medications
      .filter(({ endDate }) => !endDate || endDate >= today)
      .map(({ name, dose, schedule }) => join(name, dose, schedule)),
    labs: data.analytes
      .filter(({ latest }) => latest.flag && latest.flag !== 'normal')
      .map(lab),
    readings: data.readings.map(reading),
    symptoms: data.symptoms.map(
      ({ date: day, text, severity }) =>
        `${date(day)} ${text} (${t.symptomSeverity[severity]})`,
    ),
  };
  return {
    title: t.title,
    date: date(today),
    footer: t.footer,
    questions: data.questions,
    sections: visitParts.map((part) => {
      const all = lines[part];
      // Questions and medications are never cut: leaving one out misleads.
      const cut =
        part === 'questions' || part === 'medications' || part === 'basics'
          ? all.length
          : MAX_LINES;
      const shown = all.slice(0, cut);
      if (all.length > cut) shown.push(t.more(all.length - cut));
      if (shown.length === 0 && t.empty[part]) shown.push(t.empty[part]);
      return { part, title: t.sections[part], lines: shown };
    }),
  };
}
