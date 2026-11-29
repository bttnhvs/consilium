import { loginSchema, registerSchema } from './auth';

describe('registerSchema', () => {
  it('normalises the email', () => {
    const result = registerSchema.parse({
      email: '  Eszter.Szabo@Example.COM ',
      password: 'correct horse battery',
      locale: 'hu',
    });
    expect(result.email).toBe('eszter.szabo@example.com');
  });

  it('rejects short passwords and unknown locales', () => {
    const result = registerSchema.safeParse({
      email: 'a@example.com',
      password: 'short',
      locale: 'de',
    });
    expect(result.success).toBe(false);
    const paths = result.error?.issues.map((i) => i.path.join('.'));
    expect(paths).toEqual(expect.arrayContaining(['password', 'locale']));
  });

  it('rejects invalid emails', () => {
    expect(
      registerSchema.safeParse({
        email: 'not-an-email',
        password: 'correct horse battery',
        locale: 'en',
      }).success,
    ).toBe(false);
  });
});

describe('loginSchema', () => {
  it('accepts any non-empty password', () => {
    expect(
      loginSchema.safeParse({ email: 'a@example.com', password: 'x' }).success,
    ).toBe(true);
  });
});
