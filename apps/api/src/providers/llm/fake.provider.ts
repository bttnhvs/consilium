import { FAKE_OUTPUTS } from './fake-outputs';
import {
  LlmProvider,
  type LlmRequest,
  type LlmResponse,
  LlmUnavailableError,
  NO_USAGE,
} from './llm.types';

/**
 * Canned fictional answers (LLM_PROVIDER=fake): free, offline and the same
 * every time, for development, CI and end-to-end tests. It never looks at
 * the document, so the env schema forbids it in production.
 */
export class FakeProvider extends LlmProvider {
  async generate(request: LlmRequest): Promise<LlmResponse> {
    const output = FAKE_OUTPUTS[request.agentId];
    if (output === undefined) {
      throw new LlmUnavailableError(`no fake output for ${request.agentId}`);
    }
    return { model: 'fake', usage: NO_USAGE, output, failure: null };
  }
}
