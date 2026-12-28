import { DEV_ONLY_SECRETS, InvalidEnvError, parseEnv } from './env.schema';

const required = {
  DATABASE_URL: 'postgres://u:p@localhost:5433/db',
  S3_ENDPOINT: 'http://localhost:9000',
  S3_BUCKET: 'test-bucket',
  S3_ACCESS_KEY: 'key',
  S3_SECRET_KEY: 'secret',
  ...DEV_ONLY_SECRETS,
};

describe('parseEnv', () => {
  it('applies defaults for local development', () => {
    const env = parseEnv(required);
    expect(env.NODE_ENV).toBe('development');
    expect(env.API_PORT).toBe(3100);
    expect(env.WEB_ORIGIN).toBe('http://localhost:4320');
  });

  it('coerces the port from a string', () => {
    expect(parseEnv({ ...required, API_PORT: '8080' }).API_PORT).toBe(8080);
  });

  it('requires a postgres DATABASE_URL', () => {
    expect(() => parseEnv({})).toThrow(/DATABASE_URL/);
    expect(() => parseEnv({ DATABASE_URL: 'mysql://localhost/db' })).toThrow(
      /DATABASE_URL/,
    );
  });

  it('rejects a file key that is not 32 bytes', () => {
    expect(() =>
      parseEnv({ ...required, FILE_ENCRYPTION_KEY: 'c2hvcnQ=' }),
    ).toThrow(/FILE_ENCRYPTION_KEY/);
  });

  it('refuses the dev-only secrets in production', () => {
    expect(() => parseEnv({ ...required, NODE_ENV: 'production' })).toThrow(
      /FILE_ENCRYPTION_KEY, FILE_URL_SECRET/,
    );
    expect(() =>
      parseEnv({ ...required, NODE_ENV: 'development' }),
    ).not.toThrow();
  });

  it('defaults to Gemini and refuses fake answers in production', () => {
    expect(parseEnv(required).LLM_PROVIDER).toBe('gemini');
    expect(parseEnv({ ...required, LLM_PROVIDER: 'fake' }).LLM_PROVIDER).toBe(
      'fake',
    );
    expect(() =>
      parseEnv({
        ...required,
        NODE_ENV: 'production',
        LLM_PROVIDER: 'fake',
      }),
    ).toThrow(/LLM_PROVIDER/);
  });

  it('pairs the embedding provider with the model provider', () => {
    const provider = (vars: Record<string, string>) =>
      parseEnv({ ...required, ...vars }).EMBEDDING_PROVIDER;
    expect(provider({ LLM_PROVIDER: 'fake' })).toBe('fake');
    expect(provider({ LLM_PROVIDER: 'gemini' })).toBe('gemini');
    expect(provider({ LLM_PROVIDER: 'anthropic' })).toBe('gemini');
    expect(provider({ EMBEDDING_PROVIDER: 'fake' })).toBe('fake');
    expect(() =>
      provider({ NODE_ENV: 'production', EMBEDDING_PROVIDER: 'fake' }),
    ).toThrow(/EMBEDDING_PROVIDER/);
  });

  it('names the invalid variables without echoing their values', () => {
    try {
      parseEnv({
        ...required,
        API_PORT: 'not-a-port',
        WEB_ORIGIN: 'secret-looking-value',
      });
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(InvalidEnvError);
      const message = (error as InvalidEnvError).message;
      expect(message).toContain('API_PORT');
      expect(message).toContain('WEB_ORIGIN');
      expect(message).not.toContain('secret-looking-value');
    }
  });
});
