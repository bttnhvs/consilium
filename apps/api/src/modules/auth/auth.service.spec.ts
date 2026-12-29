import { randomUUID } from 'node:crypto';
import { AI_CONSENT_VERSION, type AiProvider } from '@consilium/shared';
import type { Clock } from '../../common/clock';
import { ApiException } from '../../common/errors/api.exception';
import type { AppConfig } from '../../config/config.module';
import type { NewUserRow, SessionRow, UserRow } from '../../db/schema';
import { AuthService, SESSION_TOUCH_INTERVAL_MS } from './auth.service';
import type { PasswordService } from './password.service';
import { hashSessionToken } from './session-token';
import type { SessionsRepository } from './sessions.repository';
import { EmailTakenError, type UsersRepository } from './users.repository';

class FakeUsers {
  rows: UserRow[] = [];
  async findByEmail(email: string) {
    return this.rows.find((r) => r.email.toLowerCase() === email.toLowerCase());
  }
  async findById(id: string) {
    return this.rows.find((r) => r.id === id);
  }
  async setAiConsent(
    id: string,
    consent: { at: Date; provider: AiProvider } | null,
  ): Promise<UserRow> {
    const row = this.rows.find((r) => r.id === id);
    if (!row) throw new Error('User not found');
    row.aiConsentAt = consent?.at ?? null;
    row.aiConsentProvider = consent?.provider ?? null;
    row.aiConsentVersion = consent ? AI_CONSENT_VERSION : null;
    return row;
  }
  async create(values: NewUserRow): Promise<UserRow> {
    if (await this.findByEmail(values.email)) {
      throw new EmailTakenError();
    }
    const row: UserRow = {
      id: randomUUID(),
      email: values.email,
      passwordHash: values.passwordHash,
      locale: values.locale ?? 'hu',
      isDemo: values.isDemo ?? false,
      aiConsentAt: null,
      aiConsentProvider: null,
      aiConsentVersion: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.rows.push(row);
    return row;
  }
}

class FakeSessions {
  rows: SessionRow[] = [];
  constructor(private readonly clock: FakeClock) {}
  async create(userId: string, tokenHash: string, expiresAt: Date) {
    const now = this.clock.now();
    const row: SessionRow = {
      id: randomUUID(),
      userId,
      tokenHash,
      createdAt: now,
      lastSeenAt: now,
      expiresAt,
    };
    this.rows.push(row);
    return row;
  }
  async findByTokenHash(tokenHash: string) {
    return this.rows.find((r) => r.tokenHash === tokenHash);
  }
  async touch(userId: string, id: string, lastSeenAt: Date, expiresAt: Date) {
    const row = this.rows.find((r) => r.id === id && r.userId === userId);
    if (row) {
      row.lastSeenAt = lastSeenAt;
      row.expiresAt = expiresAt;
    }
  }
  async delete(userId: string, id: string) {
    this.rows = this.rows.filter((r) => !(r.id === id && r.userId === userId));
  }
}

/** Plain-text "hash" keeps these tests fast; argon2 has its own spec. */
class FakePasswords {
  async hash(password: string) {
    return `hashed:${password}`;
  }
  async verify(hash: string | undefined, password: string) {
    return hash === `hashed:${password}`;
  }
}

class FakeClock {
  current = new Date('2026-11-28T10:00:00Z');
  now() {
    return new Date(this.current);
  }
  advance(ms: number) {
    this.current = new Date(this.current.getTime() + ms);
  }
}

const DAY = 24 * 60 * 60 * 1000;

function setup() {
  const clock = new FakeClock();
  const users = new FakeUsers();
  const sessions = new FakeSessions(clock);
  const config = {
    SESSION_TTL_DAYS: 14,
    LLM_PROVIDER: 'fake',
  } as AppConfig;
  const service = new AuthService(
    users as unknown as UsersRepository,
    sessions as unknown as SessionsRepository,
    new FakePasswords() as unknown as PasswordService,
    clock as unknown as Clock,
    config,
  );
  return { service, users, sessions, clock, config };
}

const registration = {
  email: 'eszter@example.com',
  password: 'correct horse battery',
  locale: 'hu' as const,
};

async function expectApiError(promise: Promise<unknown>, code: string) {
  await expect(promise).rejects.toBeInstanceOf(ApiException);
  await promise.catch((error: ApiException) => {
    expect(error.body.code).toBe(code);
  });
}

describe('AuthService', () => {
  it('registers, stores only the token hash and resolves the session', async () => {
    const { service, sessions } = setup();
    const { user, session } = await service.register(registration);

    expect(user).toMatchObject({ email: 'eszter@example.com', locale: 'hu' });
    expect(sessions.rows[0]?.tokenHash).toBe(hashSessionToken(session.token));
    expect(sessions.rows[0]?.tokenHash).not.toBe(session.token);

    const resolved = await service.resolve(session.token);
    expect(resolved?.auth.user.id).toBe(user.id);
  });

  it('rejects a second registration with the same email', async () => {
    const { service } = setup();
    await service.register(registration);
    await expectApiError(service.register(registration), 'email_taken');
  });

  it('logs in with the right password only', async () => {
    const { service } = setup();
    await service.register(registration);

    const ok = await service.login({
      email: registration.email,
      password: registration.password,
    });
    expect(ok.user.email).toBe(registration.email);

    await expectApiError(
      service.login({ email: registration.email, password: 'wrong' }),
      'invalid_credentials',
    );
  });

  it('gives the same error for an unknown email', async () => {
    const { service } = setup();
    await expectApiError(
      service.login({ email: 'nobody@example.com', password: 'x' }),
      'invalid_credentials',
    );
  });

  it('does not resolve an unknown token', async () => {
    const { service } = setup();
    expect(await service.resolve('made-up-token')).toBeUndefined();
  });

  it('expires sessions and deletes the expired row', async () => {
    const { service, sessions, clock } = setup();
    const { session } = await service.register(registration);

    clock.advance(15 * DAY);
    expect(await service.resolve(session.token)).toBeUndefined();
    expect(sessions.rows).toHaveLength(0);
  });

  it('slides the expiry, but writes at most once per interval', async () => {
    const { service, sessions, clock } = setup();
    const { session } = await service.register(registration);
    const firstExpiry = sessions.rows[0]?.expiresAt.getTime();

    clock.advance(SESSION_TOUCH_INTERVAL_MS / 2);
    const quiet = await service.resolve(session.token);
    expect(quiet?.renewed).toBeUndefined();

    clock.advance(SESSION_TOUCH_INTERVAL_MS);
    const renewed = await service.resolve(session.token);
    expect(renewed?.renewed?.expiresAt.getTime()).toBeGreaterThan(
      firstExpiry ?? 0,
    );
    expect(sessions.rows[0]?.expiresAt.getTime()).toBe(
      renewed?.renewed?.expiresAt.getTime(),
    );

    // An active user is never logged out by the original expiry.
    clock.advance(13 * DAY);
    expect(await service.resolve(session.token)).toBeDefined();
  });

  it('records and withdraws AI consent', async () => {
    const { service, clock } = setup();
    const { user } = await service.register(registration);
    expect(user.aiConsentAt).toBeNull();

    const granted = await service.setAiConsent(user.id, {
      granted: true,
      provider: 'fake',
      version: AI_CONSENT_VERSION,
    });
    expect(granted.aiConsentAt).toBe(clock.now().toISOString());

    const withdrawn = await service.setAiConsent(user.id, { granted: false });
    expect(withdrawn.aiConsentAt).toBeNull();
  });

  it('consent counts only for the provider it was given for', async () => {
    const { service, users, config } = setup();
    const { user, session } = await service.register(registration);
    await service.setAiConsent(user.id, {
      granted: true,
      provider: 'fake',
      version: AI_CONSENT_VERSION,
    });

    config.LLM_PROVIDER = 'gemini';
    const resolved = await service.resolve(session.token);
    expect(resolved?.auth.user.aiConsentAt).toBeNull();

    // The dialog showed another provider than the one now configured.
    await expectApiError(
      service.setAiConsent(user.id, {
        granted: true,
        provider: 'fake',
        version: AI_CONSENT_VERSION,
      }),
      'conflict',
    );
    expect(users.rows[0]?.aiConsentProvider).toBe('fake');
  });

  it('asks again when the consent text covers more than before', async () => {
    const { service, users } = setup();
    const { user, session } = await service.register(registration);
    const consent = { granted: true, provider: 'fake' } as const;
    await service.setAiConsent(user.id, {
      ...consent,
      version: AI_CONSENT_VERSION,
    });
    const row = users.rows[0];
    if (!row) throw new Error('expected a user');
    row.aiConsentVersion = AI_CONSENT_VERSION - 1;
    const resolved = await service.resolve(session.token);
    expect(resolved?.auth.user.aiConsentAt).toBeNull();
    expect(resolved?.auth.user.aiConsentOutdated).toBe(true);

    // A page opened earlier still shows the old text.
    await expectApiError(
      service.setAiConsent(user.id, {
        ...consent,
        version: AI_CONSENT_VERSION - 1,
      }),
      'conflict',
    );
  });

  it('asks again when an older consent names no provider', async () => {
    const { service, users } = setup();
    const { session } = await service.register(registration);
    const row = users.rows[0];
    if (!row) throw new Error('expected a user');
    row.aiConsentAt = new Date();
    const resolved = await service.resolve(session.token);
    expect(resolved?.auth.user.aiConsentAt).toBeNull();
  });

  it('logout deletes the session', async () => {
    const { service } = setup();
    const { session } = await service.register(registration);
    const resolved = await service.resolve(session.token);
    if (!resolved) {
      throw new Error('expected a session');
    }

    await service.logout(resolved.auth);
    expect(await service.resolve(session.token)).toBeUndefined();
  });
});
