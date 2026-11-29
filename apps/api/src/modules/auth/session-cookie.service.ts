import { Inject, Injectable } from '@nestjs/common';
import type { Request, Response } from 'express';
import { APP_CONFIG, type AppConfig } from '../../config/config.module';
import type { IssuedSession } from './auth.types';
import { sessionCookieName, sessionCookieOptions } from './session-token';

/** Reads and writes the session cookie with the right name and flags. */
@Injectable()
export class SessionCookieService {
  private readonly production: boolean;
  private readonly name: string;

  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    this.production = config.NODE_ENV === 'production';
    this.name = sessionCookieName(this.production);
  }

  read(req: Request): string | undefined {
    const cookies: unknown = req.cookies;
    if (typeof cookies !== 'object' || cookies === null) {
      return undefined;
    }
    const value: unknown = (cookies as Record<string, unknown>)[this.name];
    return typeof value === 'string' && value.length > 0 ? value : undefined;
  }

  write(res: Response, session: IssuedSession): void {
    res.cookie(
      this.name,
      session.token,
      sessionCookieOptions(this.production, session.expiresAt),
    );
  }

  clear(res: Response): void {
    // Same flags as when set, otherwise the browser keeps the cookie.
    res.clearCookie(this.name, {
      httpOnly: true,
      secure: this.production,
      sameSite: 'lax',
      path: '/',
    });
  }
}
