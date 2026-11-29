import { InvalidEnvError, parseEnv } from './env.schema';

const required = { DATABASE_URL: 'postgres://u:p@localhost:5433/db' };

describe('parseEnv', () => {
  it('applies defaults for local development', () => {
    const env = parseEnv(required);
    expect(env.NODE_ENV).toBe('development');
    expect(env.API_PORT).toBe(3000);
    expect(env.WEB_ORIGIN).toBe('http://localhost:4200');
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
