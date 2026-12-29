import { Injectable } from '@nestjs/common';
import type { AnswerBody } from '@consilium/shared';
import { LlmService } from '../../providers/llm/llm.service';
import type { VerifiedCitation } from '../answer/check-answer';
import { data, LANGUAGE } from '../question-context';
import type { SpecialistRun } from '../specialist-runner';
import { findSpecialist } from '../specialists';
import {
  type CheckedPart,
  checkSynthesis,
  numbered,
  synthesisSchema,
} from './parts';
import { SYNTHESIS_PROMPT } from './synthesis.prompt';

const MAX_DURATION_MS = 60_000;

/** Writes one answer from what the specialists found, and from nothing else. */
@Injectable()
export class Synthesizer {
  constructor(private readonly llm: LlmService) {}

  /** Null when nothing of the summary could be kept. */
  async summarise(
    run: Omit<SpecialistRun, 'onStep' | 'task'>,
    parts: CheckedPart[],
    citations: VerifiedCitation[],
    failed: string[],
  ): Promise<AnswerBody | null> {
    const findings = numbered(parts);
    const nameOf = (id: string) => findSpecialist(id)?.text.en.name ?? id;
    const output = await this.llm.agent({
      userId: run.userId,
      conversationId: run.conversationId,
      messageId: run.messageId,
      agentId: 'synthesis',
      tier: 'standard',
      effort: 'low',
      system: SYNTHESIS_PROMPT,
      content: [
        {
          kind: 'text',
          text: [
            `Answer language: ${LANGUAGE[run.locale]}`,
            `<question>${data(run.question)}</question>`,
            ...parts.map(
              ({ agentId, body }) =>
                `<specialist name="${nameOf(agentId)}">${data({
                  lead: body.lead,
                  findings: findings
                    .filter((finding) => finding.agentId === agentId)
                    .map(({ id, title, text, basis, attention }) => ({
                      id,
                      title,
                      text,
                      basis,
                      attention,
                    })),
                  missing: body.missing,
                  questions: body.questions,
                })}</specialist>`,
            ),
            ...failed.map(
              (id) => `<specialist name="${nameOf(id)}">no answer</specialist>`,
            ),
          ].join('\n'),
        },
      ],
      schema: synthesisSchema,
      tools: [],
      maxToolRounds: 0,
      maxDurationMs: MAX_DURATION_MS,
      runTool: async () => ({ error: 'unknown tool' }),
      check: async (draft) => {
        const { problems } = checkSynthesis(draft, findings, citations);
        return problems.length > 0
          ? `The check found these problems:\n${problems.map((p) => `- ${p}`).join('\n')}\n\nReturn the whole answer again with these corrected.`
          : null;
      },
    });
    const { body } = checkSynthesis(output, findings, citations);
    return body.lead || body.findings.length > 0 ? body : null;
  }
}
