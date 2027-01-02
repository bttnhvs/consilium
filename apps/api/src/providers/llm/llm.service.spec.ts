import type { Clock } from '../../common/clock';
import type { AppConfig } from '../../config/config.module';
import { extractionOutputSchema } from '../../ingestion/prompts/extract.prompt';
import { transcriptionOutputSchema } from '../../ingestion/prompts/transcribe.prompt';
import type { AgentRunsRepository } from './agent-runs.repository';
import { FakeProvider } from './fake.provider';
import { type AgentCall, LlmService, type StructuredCall } from './llm.service';
import {
  LlmProvider,
  LlmRefusalError,
  type LlmRequest,
  type LlmResponse,
  LlmUnavailableError,
} from './llm.types';

const usage = {
  inputTokens: 10,
  outputTokens: 5,
  cacheReadTokens: 0,
  cacheWriteTokens: 0,
};

function setup(provider: LlmProvider, config: Partial<AppConfig> = {}) {
  const insert = vi.fn().mockResolvedValue(undefined);
  const service = new LlmService(
    {
      LLM_PROVIDER: 'gemini',
      LLM_MODEL_STANDARD: 'model-standard',
      ...config,
    } as AppConfig,
    provider,
    { insert } as unknown as AgentRunsRepository,
    { now: () => new Date(0) } as Clock,
  );
  return { service, insert };
}

const answering = (response: Partial<LlmResponse>): LlmProvider => ({
  generate: async (request) => ({
    model: request.model,
    usage,
    output: null,
    failure: null,
    ...response,
  }),
});

const call: StructuredCall<typeof transcriptionOutputSchema> = {
  userId: 'user-1',
  agentId: 'ingestion.transcribe',
  tier: 'standard',
  effort: 'low',
  system: 'system',
  content: [{ kind: 'text', text: 'x' }],
  schema: transcriptionOutputSchema,
};

describe('LlmService', () => {
  it('returns validated output and records the run', async () => {
    const output = { legibility: 'readable', markdown: 'a' };
    const { service, insert } = setup(answering({ output }));
    await expect(service.structured(call)).resolves.toEqual(output);
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'model-standard',
        status: 'ok',
        inputTokens: 10,
      }),
    );
  });

  it('rejects output that breaks the schema, keeping the token count', async () => {
    const { service, insert } = setup(answering({ output: { markdown: 1 } }));
    await expect(service.structured(call)).rejects.toBeInstanceOf(
      LlmUnavailableError,
    );
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'error', inputTokens: 10 }),
    );
  });

  it('passes refusals through', async () => {
    const { service } = setup(
      answering({ failure: new LlmRefusalError('SAFETY') }),
    );
    await expect(service.structured(call)).rejects.toBeInstanceOf(
      LlmRefusalError,
    );
  });

  it('treats an unexpected SDK error as unavailable', async () => {
    const { service } = setup({
      generate: () => Promise.reject(new TypeError('fetch failed')),
    });
    await expect(service.structured(call)).rejects.toBeInstanceOf(
      LlmUnavailableError,
    );
  });

  it('fails readably without a model ID', async () => {
    const { service } = setup(answering({}), { LLM_MODEL_STANDARD: undefined });
    await expect(service.structured(call)).rejects.toThrow(
      /LLM_MODEL_STANDARD/,
    );
  });
});

describe('LlmService.agent', () => {
  const answer = { legibility: 'readable', markdown: 'a' };
  const toolCall = { id: '1', name: 'look', args: { q: 'x' } };

  /** Answers with the given responses in order, the last one repeated. */
  function scripted(responses: Partial<LlmResponse>[]) {
    const requests: LlmRequest[] = [];
    const provider: LlmProvider = {
      generate: async (request) => {
        requests.push(request);
        return {
          model: request.model,
          usage,
          output: null,
          failure: null,
          raw: `raw-${requests.length}`,
          ...responses[Math.min(requests.length, responses.length) - 1],
        };
      },
    };
    return { ...setup(provider), requests };
  }

  const agentCall = (
    changes: Partial<AgentCall<typeof transcriptionOutputSchema>> = {},
  ): AgentCall<typeof transcriptionOutputSchema> => ({
    ...call,
    tools: [],
    maxToolRounds: 2,
    maxDurationMs: 1000,
    runTool: vi.fn().mockResolvedValue({ found: 1 }),
    check: async () => null,
    ...changes,
  });

  it('feeds tool results back and records every round by tool name', async () => {
    const { service, requests, insert } = scripted([
      { toolCalls: [toolCall] },
      { output: answer },
    ]);
    const agent = agentCall();
    await expect(service.agent(agent)).resolves.toEqual(answer);
    expect(agent.runTool).toHaveBeenCalledWith('look', { q: 'x' });
    expect(requests[1]?.turns).toEqual([
      { kind: 'model', raw: 'raw-1' },
      {
        kind: 'tool_results',
        results: [{ id: '1', name: 'look', result: { found: 1 } }],
      },
    ]);
    expect(insert).toHaveBeenCalledTimes(2);
    expect(insert).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ toolCalls: ['look'] }),
    );
  });

  it('turns tools off after the last round', async () => {
    const { service, requests } = scripted([{ toolCalls: [toolCall] }]);
    await expect(service.agent(agentCall())).rejects.toThrow(/last round/);
    expect(requests.map((request) => request.allowTools)).toEqual([
      true,
      true,
      false,
    ]);
  });

  it('asks for one correction, then takes what it gets', async () => {
    const { service, requests } = scripted([{ output: answer }]);
    const check = vi.fn().mockResolvedValue('fix it');
    await service.agent(agentCall({ check }));
    expect(check).toHaveBeenCalledTimes(1);
    expect(requests).toHaveLength(2);
    expect(requests[1]?.turns?.at(-1)).toEqual({
      kind: 'user',
      text: 'fix it',
    });
  });

  it('asks again when a letter is broken and never hides the gap', async () => {
    const broken = { ...answer, markdown: 'Ferritin 9 \u0095g/l' };
    const { service, requests } = scripted([{ output: broken }]);
    const result = await service.agent(agentCall());
    expect(requests).toHaveLength(2);
    expect(requests[1]?.turns?.at(-1)).toMatchObject({ kind: 'user' });
    expect(result.markdown).toBe('Ferritin 9 \u{fffd}g/l');
  });
});

describe('FakeProvider', () => {
  const { service } = setup(new FakeProvider(), {
    LLM_PROVIDER: 'fake',
    LLM_MODEL_STANDARD: undefined,
  });

  it('gives a valid answer to both ingestion calls, marked as sample data', async () => {
    const page = await service.structured(call);
    expect(page.markdown).toContain('MINTAADAT');
    const result = await service.structured({
      ...call,
      agentId: 'ingestion.extract',
      schema: extractionOutputSchema,
    });
    expect(result.extraction.title.value).toContain('MINTAADAT');
    expect(result.extraction.summary).toContain('MINTAADAT');
  });
});
