import { FakeAgent } from './fake-agent';
import { fakeConsilium } from './fake-consilium';
import { FAKE_OUTPUTS, fakeEarlierReport } from './fake-outputs';
import {
  LlmProvider,
  type LlmRequest,
  type LlmResponse,
  LlmUnavailableError,
  NO_USAGE,
} from './llm.types';

/**
 * Canned fictional answers (LLM_PROVIDER=fake): free, offline and the same
 * every time, for development, CI and end-to-end tests. They are not about
 * the document, so the env schema forbids it in production.
 */
export class FakeProvider extends LlmProvider {
  private readonly agent = new FakeAgent();

  async generate(request: LlmRequest): Promise<LlmResponse> {
    if (request.tools?.length) {
      const answer = this.agent.respond(request);
      return { model: 'fake', usage: NO_USAGE, failure: null, ...answer };
    }
    const output =
      fakeConsilium(request) ??
      fakeEarlierReport(request) ??
      FAKE_OUTPUTS[request.agentId];
    if (output === undefined) {
      throw new LlmUnavailableError(`no fake output for ${request.agentId}`);
    }
    return { model: 'fake', usage: NO_USAGE, output, failure: null };
  }
}
