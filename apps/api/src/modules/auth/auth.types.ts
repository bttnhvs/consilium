import type { UserDto } from '@consilium/shared';
import type { Request } from 'express';

/** What the session guard attaches to an authenticated request. */
export interface RequestAuth {
  user: UserDto;
  sessionId: string;
}

export interface AuthenticatedRequest extends Request {
  auth?: RequestAuth;
}

/** A new or renewed session whose token must be (re)sent as a cookie. */
export interface IssuedSession {
  token: string;
  expiresAt: Date;
}
