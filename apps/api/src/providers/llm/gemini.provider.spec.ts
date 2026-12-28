import { FinishReason, type GenerateContentResponse } from '@google/genai';
import * as z from 'zod/mini';
import { extractionOutputSchema } from '../../ingestion/prompts/extract.prompt';
import { geminiSchema } from './gemini-schema';
import {
  GeminiProvider,
  geminiRequest,
  geminiResponse,
} from './gemini.provider';
import {
  LlmRefusalError,
  type LlmRequest,
  LlmUnavailableError,
} from './llm.types';

const request: LlmRequest = {
  agentId: 'test',
  model: 'some-model',
  effort: 'low',
  system: 'rules',
  content: [
    { kind: 'pdf', data: Buffer.from('pdf') },
    { kind: 'text', text: 'Transcribe.' },
  ],
  schema: extractionOutputSchema,
  maxTokens: 100,
};

const response = (value: object) => value as GenerateContentResponse;
const finished = (finishReason: FinishReason, text = '') =>
  response({ candidates: [{ finishReason, content: { parts: [{ text }] } }] });

describe('geminiSchema', () => {
  const json = JSON.stringify(geminiSchema(extractionOutputSchema));

  it('drops keywords Gemini does not support', () => {
    expect(json).not.toMatch(
      /"(pattern|minimum|maximum|minLength|\$schema|const|\$ref)":/,
    );
  });

  it('keeps field names, required lists and nullability', () => {
    // "title" and "summary" are fields here, not keywords.
    expect(json).toContain('"title":{"type":"object"');
    expect(json).toContain('"summary":{"type":"string"}');
    expect(json).toContain('"required":["isMedicalDocument","extraction"]');
    expect(json).toContain('{"type":"null"}');
  });
});

describe('Gemini tool use', () => {
  const tool = {
    name: 'look',
    description: 'Looks.',
    parameters: z.object({ q: z.string() }),
  };

  it('declares tools and sends earlier turns back unchanged', () => {
    const raw = { role: 'model', parts: [{ thoughtSignature: 'sig' }] };
    const { contents, config } = geminiRequest({
      ...request,
      tools: [tool],
      allowTools: false,
      turns: [
        { kind: 'model', raw },
        {
          kind: 'tool_results',
          results: [{ id: '1', name: 'look', result: { n: 1 } }],
        },
      ],
    });
    expect((contents as unknown[]).slice(1)).toEqual([
      raw,
      {
        role: 'user',
        parts: [
          { functionResponse: { id: '1', name: 'look', response: { n: 1 } } },
        ],
      },
    ]);
    expect(config?.toolConfig?.functionCallingConfig?.mode).toBe('NONE');
    expect(JSON.stringify(config?.tools)).toContain('"name":"look"');
  });

  it('returns the calls the model asks for', () => {
    const content = {
      parts: [{ functionCall: { id: '7', name: 'look', args: { q: 'x' } } }],
    };
    const result = geminiResponse(
      'some-model',
      response({ candidates: [{ finishReason: FinishReason.STOP, content }] }),
    );
    expect(result).toMatchObject({
      toolCalls: [{ id: '7', name: 'look', args: { q: 'x' } }],
      raw: content,
      failure: null,
    });
  });
});

describe('geminiRequest', () => {
  it('sends the PDF inline with the system prompt and schema', () => {
    const result = geminiRequest(request);
    expect(result.contents).toEqual([
      {
        role: 'user',
        parts: [
          {
            inlineData: {
              mimeType: 'application/pdf',
              data: Buffer.from('pdf').toString('base64'),
            },
          },
          { text: 'Transcribe.' },
        ],
      },
    ]);
    expect(result.config).toMatchObject({
      systemInstruction: 'rules',
      responseMimeType: 'application/json',
      thinkingConfig: { thinkingLevel: 'LOW' },
    });
  });
});

describe('geminiResponse', () => {
  it('parses JSON, skips thoughts and maps usage', () => {
    const result = geminiResponse(
      'm',
      response({
        candidates: [
          {
            finishReason: FinishReason.STOP,
            content: {
              parts: [{ text: 'hmm', thought: true }, { text: '{"a":1}' }],
            },
          },
        ],
        usageMetadata: {
          promptTokenCount: 100,
          cachedContentTokenCount: 40,
          candidatesTokenCount: 7,
          thoughtsTokenCount: 3,
        },
      }),
    );
    expect(result).toMatchObject({
      model: 'm',
      output: { a: 1 },
      failure: null,
      usage: {
        inputTokens: 60,
        outputTokens: 10,
        cacheReadTokens: 40,
        cacheWriteTokens: 0,
      },
    });
  });

  it('maps safety stops and blocked prompts to a refusal', () => {
    expect(
      geminiResponse('m', finished(FinishReason.SAFETY)).failure,
    ).toBeInstanceOf(LlmRefusalError);
    expect(
      geminiResponse(
        'm',
        response({ promptFeedback: { blockReason: 'OTHER' } }),
      ).failure,
    ).toBeInstanceOf(LlmRefusalError);
  });

  it('maps truncated, empty and non-JSON answers to unavailable', () => {
    for (const bad of [
      finished(FinishReason.MAX_TOKENS, '{"a":'),
      finished(FinishReason.STOP, 'not json'),
      response({}),
    ]) {
      expect(geminiResponse('m', bad).failure).toBeInstanceOf(
        LlmUnavailableError,
      );
    }
  });
});

describe('GeminiProvider', () => {
  it('fails readably without a key', async () => {
    await expect(
      new GeminiProvider(undefined).generate(request),
    ).rejects.toThrow(/GEMINI_API_KEY/);
  });
});
