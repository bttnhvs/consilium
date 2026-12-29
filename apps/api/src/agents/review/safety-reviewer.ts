import { Injectable, Logger } from '@nestjs/common';
import type { Locale, ReviewChange } from '@consilium/shared';
import { LlmService } from '../../providers/llm/llm.service';
import { data, LANGUAGE } from '../question-context';
import {
  applyReview,
  type Reviewable,
  reviewItems,
  reviewProblem,
  reviewSchema,
} from './apply-review';
import { REVIEW_PROMPT } from './review.prompt';

const MAX_DURATION_MS = 60_000;

/** The check could not run, so the answer must not be shown. */
export class ReviewUnavailableError extends Error {
  constructor(options?: { cause?: unknown }) {
    super('The safety review could not run', options);
    this.name = 'ReviewUnavailableError';
  }
}

/**
 * The last step of every answer: a separate model call reads all of it and
 * has forbidden statements reworded or removed. Fails closed.
 */
@Injectable()
export class SafetyReviewer {
  private readonly logger = new Logger(SafetyReviewer.name);

  constructor(private readonly llm: LlmService) {}

  async review<T extends Reviewable>(
    run: {
      userId: string;
      locale: Locale;
      conversationId: string;
      messageId: string;
      question: string;
    },
    answer: T,
  ): Promise<{ answer: T; changes: ReviewChange[] }> {
    const items = reviewItems(answer);
    try {
      const output = await this.llm.agent({
        userId: run.userId,
        conversationId: run.conversationId,
        messageId: run.messageId,
        agentId: 'review',
        tier: 'standard',
        effort: 'medium',
        system: REVIEW_PROMPT,
        content: [
          {
            kind: 'text',
            text: [
              `Language of the answer: ${LANGUAGE[run.locale]}`,
              `<question>${data(run.question)}</question>`,
              `<items>${data(items)}</items>`,
            ].join('\n'),
          },
        ],
        schema: reviewSchema,
        tools: [],
        maxToolRounds: 0,
        maxDurationMs: MAX_DURATION_MS,
        runTool: async () => ({ error: 'unknown tool' }),
        check: async (draft) => reviewProblem(draft, items),
      });
      if (reviewProblem(output, items)) {
        throw new Error('the review names items that do not exist');
      }
      const result = applyReview(answer, output);
      this.logger.log(
        {
          messageId: run.messageId,
          items: items.length,
          changes: result.changes.map((c) => `${c.rule}:${c.action}`),
        },
        'Answer reviewed',
      );
      return result;
    } catch (error) {
      throw new ReviewUnavailableError({ cause: error });
    }
  }
}
