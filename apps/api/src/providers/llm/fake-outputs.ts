import type { Extraction } from '@consilium/shared';
import type { LlmRequest } from './llm.types';

const at = <T>(value: T) => ({ value, page: 1, confidence: 'high' as const });

const lab = (
  name: string,
  valueNum: number,
  unit: string,
  refLow: number | null,
  refHigh: number | null,
  flag: 'low' | 'high' | 'normal',
): Extraction['labValues'][number] => ({
  name,
  valueNum,
  valueText: null,
  unit,
  refLow,
  refHigh,
  flag,
  page: 1,
  confidence: 'high',
});

/** Fictional, and says so: nobody should take it for their own results. */
const extraction: Extraction = {
  docType: at('lab' as const),
  title: at('MINTAADAT – laborlelet'),
  documentDate: at('2026-10-14'),
  institution: at('Példa Labor Kft.'),
  doctor: { value: 'Dr. Minta Béla', page: 1, confidence: 'low' },
  specialty: at('laboratory' as const),
  language: at('hu'),
  diagnoses: [
    { name: 'Vashiány', icd10: 'E61.1', page: 1, confidence: 'high' },
  ],
  medications: [
    {
      name: 'Mintavas kapszula',
      dose: '1 kapszula',
      schedule: 'naponta',
      page: 1,
      confidence: 'high',
    },
  ],
  labValues: [
    lab('Hemoglobin', 138, 'g/l', 120, 160, 'normal'),
    lab('Ferritin', 11, 'µg/l', 15, 150, 'low'),
    lab('LDL-koleszterin', 3.6, 'mmol/l', null, 3.4, 'high'),
  ],
  followUps: [
    {
      text: 'Kontroll vérvétel 3 hónap múlva.',
      // Always ahead, so it is offered as a reminder.
      dueDate: new Date(Date.now() + 45 * 86_400_000)
        .toISOString()
        .slice(0, 10),
      page: 1,
      confidence: 'high',
    },
  ],
  summary:
    'MINTAADAT: ez nem a feltöltött dokumentum tartalma, hanem a fejlesztői mód előre megírt válasza. Egy kitalált laborlelet három értékkel. A ferritin a referencia alatt, az LDL-koleszterin felette van; ezt érdemes megkérdezni az orvosodtól.',
};

export const FAKE_OUTPUTS: Record<string, unknown> = {
  'ingestion.transcribe': {
    legibility: 'readable',
    markdown: `# MINTAADAT – laborlelet

Példa Labor Kft. – 2026.10.14. – Dr. Minta Béla

| Vizsgálat | Eredmény | Egység | Referencia |
| --- | --- | --- | --- |
| Hemoglobin | 138 | g/l | 120–160 |
| Ferritin | 11 L | µg/l | 15–150 |
| LDL-koleszterin | 3,6 H | mmol/l | < 3,4 |

Diagnózis: Vashiány (E61.1)

Javaslat: kontroll vérvétel 3 hónap múlva.`,
  },
  'ingestion.extract': { isMedicalDocument: true, extraction },
  'document.explain': {
    paragraphs: [
      'MINTAADAT: ez egy kitalált laborlelet magyarázata. A vizsgálat a véred néhány összetevőjét mérte meg.',
      'A ferritin a leleten megadott tartomány alatt, az LDL-koleszterin felette van. Hogy ez nálad mit jelent, azt az orvosod tudja megítélni.',
    ],
    terms: [
      { term: 'Ferritin', meaning: 'A vasat raktározó fehérje.' },
      {
        term: 'LDL-koleszterin',
        meaning: 'A koleszterin egyik fajtája, amely az érfalban lerakódhat.',
      },
    ],
  },
};

/** A document with this text in it gets the values of half a year earlier. */
const EARLIER = 'korabbi minta';

const earlierExtraction: Extraction = {
  ...extraction,
  documentDate: at('2026-03-10'),
  labValues: [
    lab('Hemoglobin', 139, 'g/l', 120, 160, 'normal'),
    lab('Ferritin', 21, 'µg/l', 15, 150, 'normal'),
    lab('LDL-koleszterin', 3.1, 'mmol/l', null, 3.4, 'normal'),
  ],
  followUps: [],
};

/** Two reports that differ, so a change can be seen without a model. */
export function fakeEarlierReport({ agentId, content }: LlmRequest): unknown {
  const [input] = content;
  if (agentId === 'ingestion.transcribe') {
    return input?.kind === 'pdf' && input.data.includes(EARLIER)
      ? { legibility: 'readable', markdown: `MINTAADAT, ${EARLIER}` }
      : undefined;
  }
  return agentId === 'ingestion.extract' &&
    content.some((c) => c.kind === 'text' && c.text.includes(EARLIER))
    ? { isMedicalDocument: true, extraction: earlierExtraction }
    : undefined;
}
