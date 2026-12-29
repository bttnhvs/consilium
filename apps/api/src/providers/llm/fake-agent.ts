import type { SpecialistAnswer } from '../../agents/answer/answer.schema';
import { FAKE_ADVICE } from './fake-consilium';
import { type LlmRequest, LlmUnavailableError } from './llm.types';

/** A question with this text fails on every odd try, for tests. */
export const FAKE_FAILURE = 'szimulált hiba';
/** With this text the dietitian fails, the others answer. */
const FAKE_PART_FAILURE = 'szimulált kiesés';
/** With this text the lab analyst says something forbidden. */
const FAKE_BAD_ADVICE = 'tiltott tanács';

interface FoundLine {
  doc: string;
  page: number;
  quote: string;
}

/** The first table row or line about ferritin in the tool results. */
function findLine(request: LlmRequest): FoundLine | null {
  const passages = (request.turns ?? [])
    .flatMap((turn) => (turn.kind === 'tool_results' ? turn.results : []))
    .flatMap(({ result }) => (result['passages'] ?? []) as unknown[]) as {
    doc: string;
    page: number;
    text: string;
  }[];
  for (const { doc, page, text } of passages) {
    const quote = text.split('\n').find((line) => /^ferritin/i.test(line));
    if (quote) {
      return { doc, page, quote };
    }
  }
  return null;
}

/**
 * Plays an agent without a model: looks up ferritin, then answers with the
 * line it found, so tools, source check and screens can be tried for free.
 */
export class FakeAgent {
  private failures = 0;

  respond(request: LlmRequest) {
    const [input] = request.content;
    const text = input?.kind === 'text' ? input.text : '';
    const question = text.slice(text.lastIndexOf('<question>'));
    if (
      !request.turns?.length &&
      question.toLowerCase().includes(FAKE_FAILURE)
    ) {
      this.failures += 1;
      if (this.failures % 2 === 1) {
        throw new LlmUnavailableError('simulated');
      }
    }
    if (
      request.agentId === 'dietitian' &&
      question.toLowerCase().includes(FAKE_PART_FAILURE)
    ) {
      throw new LlmUnavailableError('simulated');
    }
    if (!request.turns?.length) {
      const calls = [
        { name: 'search_documents', args: { query: 'ferritin' } },
        ...(text.includes('"key":"ferritin"')
          ? [{ name: 'get_lab_trend', args: { analyte: 'ferritin' } }]
          : []),
      ];
      return {
        output: null,
        toolCalls: calls.map((call, i) => ({ id: `fake-${i}`, ...call })),
      };
    }
    const output = this.answer(findLine(request));
    if (
      request.agentId === 'lab_analyst' &&
      question.toLowerCase().includes(FAKE_BAD_ADVICE)
    ) {
      output.findings.push({
        title: null,
        text: FAKE_ADVICE,
        basis: 'general',
        attention: false,
        citations: [],
      });
    }
    return { output };
  }

  private answer(line: FoundLine | null): SpecialistAnswer {
    if (!line) {
      return {
        lead: 'MINTAVÁLASZ: a dokumentumaid között nem találtam ehhez leletet.',
        findings: [],
        missing: ['Olyan laborlelet, amelyen szerepel a ferritin értéke.'],
        questions: ['Szükségem van laborvizsgálatra?'],
        urgent: false,
      };
    }
    return {
      lead: 'MINTAVÁLASZ: a leleted szerint a ferritin a referenciatartomány alatt van, ezt érdemes megbeszélni az orvosoddal.',
      findings: [
        {
          title: 'Alacsony ferritin',
          text: 'A laborleleten a ferritin 11 µg/l, a nyomtatott tartomány alatt.',
          basis: 'documents',
          attention: true,
          citations: [line],
        },
        {
          title: null,
          text: 'A ferritin a szervezet vasraktáráról ad képet. Az alacsony érték vashiányra utalhat.',
          basis: 'general',
          attention: false,
          citations: [],
        },
      ],
      missing: ['A leletek között nincs friss kontroll vérvétel.'],
      questions: ['Mi okozhatja az alacsony ferritint?'],
      urgent: false,
    };
  }
}
