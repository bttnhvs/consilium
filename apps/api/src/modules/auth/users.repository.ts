import { Inject, Injectable } from '@nestjs/common';
import {
  AI_CONSENT_VERSION,
  type AiProvider,
  type Locale,
} from '@consilium/shared';
import { and, eq, sql } from 'drizzle-orm';
import { DB, type Database } from '../../db/database.module';
import { type NewUserRow, type UserRow, users } from '../../db/schema';

/** Postgres unique_violation. */
const UNIQUE_VIOLATION = '23505';

export class EmailTakenError extends Error {
  constructor() {
    super('Email already registered');
    this.name = 'EmailTakenError';
  }
}

/**
 * Account lookups for authentication. These are the only queries that run
 * before a userId is known (by email at login); everything else filters
 * by userId.
 */
@Injectable()
export class UsersRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  async findByEmail(email: string): Promise<UserRow | undefined> {
    const [row] = await this.db
      .select()
      .from(users)
      .where(eq(sql`lower(${users.email})`, email.toLowerCase()))
      .limit(1);
    return row;
  }

  /** The demo has one patient in each language. */
  async findDemo(locale: Locale): Promise<UserRow | undefined> {
    const [row] = await this.db
      .select()
      .from(users)
      .where(and(eq(users.isDemo, true), eq(users.locale, locale)))
      .limit(1);
    return row;
  }

  async findById(userId: string): Promise<UserRow | undefined> {
    const [row] = await this.db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    return row;
  }

  /** Null withdraws the consent. */
  async setAiConsent(
    userId: string,
    consent: { at: Date; provider: AiProvider } | null,
  ): Promise<UserRow> {
    return this.update(userId, {
      aiConsentAt: consent?.at ?? null,
      aiConsentProvider: consent?.provider ?? null,
      aiConsentVersion: consent ? AI_CONSENT_VERSION : null,
    });
  }

  setLocale(userId: string, locale: Locale): Promise<UserRow> {
    return this.update(userId, { locale });
  }

  private async update(
    userId: string,
    values: Partial<NewUserRow>,
  ): Promise<UserRow> {
    const [row] = await this.db
      .update(users)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();
    if (!row) {
      throw new Error('User not found');
    }
    return row;
  }

  /** Throws EmailTakenError when the email exists (unique index). */
  async create(values: NewUserRow): Promise<UserRow> {
    try {
      const [row] = await this.db.insert(users).values(values).returning();
      if (!row) {
        throw new Error('Insert returned no row');
      }
      return row;
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new EmailTakenError();
      }
      throw error;
    }
  }
}

function isUniqueViolation(error: unknown): boolean {
  // Drizzle wraps driver errors; the pg error sits on `cause`.
  for (let e: unknown = error; e instanceof Error; e = e.cause) {
    if ((e as { code?: unknown }).code === UNIQUE_VIOLATION) {
      return true;
    }
  }
  return false;
}
