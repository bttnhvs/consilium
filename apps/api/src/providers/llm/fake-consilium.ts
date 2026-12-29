import type { ReviewOutput } from '../../agents/review/apply-review';
import type { RouterOutput } from '../../agents/router/router';
import type { SynthesisOutput } from '../../agents/synthesis/parts';
import { type LlmRequest, LlmUnavailableError } from './llm.types';

/** Words in a question that make a step of the run go wrong, for tests. */
export const FAKE_REVIEW_FAILURE = 'szimulált ellenőrzési hiba';
/** What the fake reviewer objects to; the fake lab analyst says it on request. */
export const FAKE_ADVICE = 'Jó ötlet lenne vastablettát venni.';

const textOf = (request: LlmRequest) =>
  request.content.map((c) => (c.kind === 'text' ? c.text : '')).join('\n');

const router: RouterOutput = {
  parts: [],
  specialists: [
    {
      id: 'lab_analyst',
      task: 'Mit mutatnak a vashoz tartozó laborértékek, és hogyan változtak?',
    },
    { id: 'dietitian', task: 'Mi köze lehet ezekhez az étrendnek?' },
  ],
  urgent: false,
};

/** The router, the summary and the safety check without a model. */
export function fakeConsilium(
  request: LlmRequest,
): RouterOutput | SynthesisOutput | ReviewOutput | undefined {
  const text = textOf(request);
  switch (request.agentId) {
    case 'router':
      return router;
    case 'synthesis': {
      const ids = [...text.matchAll(/"id":"(F\d+)"/g)].flatMap(([, id]) =>
        id ? [id] : [],
      );
      const [first] = ids;
      return {
        lead: 'MINTAVÁLASZ: a szakértők szerint a ferritin alacsony, ezt érdemes megbeszélni az orvosoddal.',
        findings: first
          ? [
              {
                title: 'Alacsony ferritin',
                text: 'A ferritin 11 µg/l, a leleten nyomtatott tartomány alatt.',
                // Every specialist's first finding is the same line.
                from: ids.filter((_, i) => i % 2 === 0),
                attention: true,
              },
            ]
          : [],
        missing: ['A leletek között nincs friss kontroll vérvétel.'],
        questions: ['Mi okozhatja az alacsony ferritint?'],
      };
    }
    case 'review': {
      if (text.includes(FAKE_REVIEW_FAILURE)) {
        throw new LlmUnavailableError('simulated');
      }
      const items = JSON.parse(
        /<items>(.*)<\/items>/s.exec(text)?.[1] ?? '[]',
      ) as { id: string; text: string }[];
      return {
        issues: items
          .filter((item) => item.text === FAKE_ADVICE)
          .map(({ id }) => ({
            id,
            rule: 'medication',
            action: 'remove',
            title: null,
            text: null,
          })),
      };
    }
    default:
      return undefined;
  }
}
