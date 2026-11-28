import { InvalidEnvError, parseEnv } from './env.schema';

describe('parseEnv', () => {
  it('applies defaults for local development', () => {
    const env = parseEnv({});
    expect(env.NODE_ENV).toBe('development');
    expect(env.PORT).toBe(3000);
    expect(env.WEB_ORIGIN).toBe('http://localhost:4200');
  });

  it('coerces the port from a string', () => {
    expect(parseEnv({ PORT: '8080' }).PORT).toBe(8080);
  });

  it('names the invalid variables without echoing their values', () => {
    try {
      parseEnv({ PORT: 'not-a-port', WEB_ORIGIN: 'secret-looking-value' });
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(InvalidEnvError);
      const message = (error as InvalidEnvError).message;
      expect(message).toContain('PORT');
      expect(message).toContain('WEB_ORIGIN');
      expect(message).not.toContain('secret-looking-value');
    }
  });
});
