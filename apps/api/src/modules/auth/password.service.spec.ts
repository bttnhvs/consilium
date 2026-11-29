import { PasswordService } from './password.service';
import { generateSessionToken, hashSessionToken } from './session-token';

describe('PasswordService', () => {
  const service = new PasswordService();
  beforeAll(() => service.onModuleInit());

  it('hashes with argon2id and verifies', async () => {
    const hash = await service.hash('correct horse battery');
    expect(hash.startsWith('$argon2id$')).toBe(true);
    expect(await service.verify(hash, 'correct horse battery')).toBe(true);
    expect(await service.verify(hash, 'wrong')).toBe(false);
  });

  it('returns false for an unknown user without throwing', async () => {
    expect(await service.verify(undefined, 'anything')).toBe(false);
  });

  it('returns false for a malformed hash', async () => {
    expect(await service.verify('not-a-hash', 'x')).toBe(false);
  });
});

describe('session tokens', () => {
  it('are random, URL-safe and hash deterministically', () => {
    const a = generateSessionToken();
    const b = generateSessionToken();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(hashSessionToken(a)).toBe(hashSessionToken(a));
    expect(hashSessionToken(a)).toMatch(/^[0-9a-f]{64}$/);
  });
});
