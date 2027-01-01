import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  AI_CONSENT_VERSION,
  type AiConsentDto,
  type AiProvider,
  type Locale,
  type LoginDto,
  type RegisterDto,
  type UserDto,
} from '@consilium/shared';
import { Clock } from '../../common/clock';
import { ApiException } from '../../common/errors/api.exception';
import { APP_CONFIG, type AppConfig } from '../../config/config.module';
import type { UserRow } from '../../db/schema';
import { consentAt, consentOutdated } from './ai-consent';
import type { IssuedSession, RequestAuth } from './auth.types';
import { PasswordService } from './password.service';
import { generateSessionToken, hashSessionToken } from './session-token';
import { SessionsRepository } from './sessions.repository';
import { EmailTakenError, UsersRepository } from './users.repository';

const DAY_MS = 24 * 60 * 60 * 1000;
/** last_seen_at is written at most this often, not on every request. */
export const SESSION_TOUCH_INTERVAL_MS = 10 * 60 * 1000;

export interface AuthResult {
  user: UserDto;
  session: IssuedSession;
}

export interface ResolvedSession {
  auth: RequestAuth;
  /** Set when the expiry moved, so the cookie must be re-sent. */
  renewed?: IssuedSession;
}

export function toUserDto(row: UserRow, provider: AiProvider): UserDto {
  return {
    id: row.id,
    email: row.email,
    locale: row.locale,
    isDemo: row.isDemo,
    aiConsentAt: consentAt(row, provider)?.toISOString() ?? null,
    aiConsentOutdated: consentOutdated(row, provider),
  };
}

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersRepository,
    private readonly sessions: SessionsRepository,
    private readonly passwords: PasswordService,
    private readonly clock: Clock,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async register(dto: RegisterDto): Promise<AuthResult> {
    const passwordHash = await this.passwords.hash(dto.password);
    try {
      const row = await this.users.create({
        email: dto.email,
        passwordHash,
        locale: dto.locale,
      });
      return {
        user: this.toDto(row),
        session: await this.startSession(row.id),
      };
    } catch (error) {
      if (error instanceof EmailTakenError) {
        throw new ApiException(
          HttpStatus.CONFLICT,
          'email_taken',
          'Email already registered',
        );
      }
      throw error;
    }
  }

  async login(dto: LoginDto): Promise<AuthResult> {
    const row = await this.users.findByEmail(dto.email);
    // Always verify, even for an unknown email, so timing does not reveal
    // which addresses have accounts.
    const ok = await this.passwords.verify(row?.passwordHash, dto.password);
    if (!row || !ok) {
      throw new ApiException(
        HttpStatus.UNAUTHORIZED,
        'invalid_credentials',
        'Invalid email or password',
      );
    }
    return { user: this.toDto(row), session: await this.startSession(row.id) };
  }

  /** Lets a visitor of the public demo in as the fictional patient. */
  async enterDemo(locale: Locale): Promise<AuthResult> {
    const row =
      this.config.DEMO_MODE === 'on'
        ? await this.users.findDemo(locale)
        : undefined;
    if (!row) {
      throw new ApiException(HttpStatus.NOT_FOUND, 'not_found', 'No demo here');
    }
    // Visitors rarely sign out, so old sessions are cleared on the way in.
    await this.sessions.deleteExpired(this.clock.now());
    return { user: this.toDto(row), session: await this.startSession(row.id) };
  }

  /** Gives or withdraws consent to send document content to AI providers. */
  async setAiConsent(userId: string, dto: AiConsentDto): Promise<UserDto> {
    const provider = this.config.LLM_PROVIDER;
    if (
      dto.granted &&
      (dto.provider !== provider || dto.version !== AI_CONSENT_VERSION)
    ) {
      // The provider or the text changed after the user read it: ask again.
      throw new ApiException(
        HttpStatus.CONFLICT,
        'conflict',
        'AI consent changed',
      );
    }
    const row = await this.users.setAiConsent(
      userId,
      dto.granted ? { at: this.clock.now(), provider } : null,
    );
    return this.toDto(row);
  }

  async setLocale(userId: string, locale: Locale): Promise<UserDto> {
    return this.toDto(await this.users.setLocale(userId, locale));
  }

  private toDto(row: UserRow): UserDto {
    return toUserDto(row, this.config.LLM_PROVIDER);
  }

  async logout(auth: RequestAuth): Promise<void> {
    await this.sessions.delete(auth.user.id, auth.sessionId);
  }

  /** Resolves a cookie token to a user, sliding the expiry when due. */
  async resolve(token: string): Promise<ResolvedSession | undefined> {
    const session = await this.sessions.findByTokenHash(
      hashSessionToken(token),
    );
    if (!session) {
      return undefined;
    }
    const now = this.clock.now();
    if (session.expiresAt <= now) {
      await this.sessions.delete(session.userId, session.id);
      return undefined;
    }
    const row = await this.users.findById(session.userId);
    if (!row) {
      return undefined;
    }

    const auth: RequestAuth = { user: this.toDto(row), sessionId: session.id };
    if (
      now.getTime() - session.lastSeenAt.getTime() <
      SESSION_TOUCH_INTERVAL_MS
    ) {
      return { auth };
    }
    const expiresAt = this.expiryFrom(now);
    await this.sessions.touch(row.id, session.id, now, expiresAt);
    return { auth, renewed: { token, expiresAt } };
  }

  private async startSession(userId: string): Promise<IssuedSession> {
    const token = generateSessionToken();
    const expiresAt = this.expiryFrom(this.clock.now());
    await this.sessions.create(userId, hashSessionToken(token), expiresAt);
    return { token, expiresAt };
  }

  private expiryFrom(now: Date): Date {
    return new Date(now.getTime() + this.config.SESSION_TTL_DAYS * DAY_MS);
  }
}
