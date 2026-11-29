import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { AuthenticatedRequest, RequestAuth } from './auth.types';

/**
 * The authenticated user and session of this request. Services take the
 * userId from here, never from the request body.
 */
export const CurrentAuth = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): RequestAuth => {
    const auth = ctx.switchToHttp().getRequest<AuthenticatedRequest>().auth;
    if (!auth) {
      // Only reachable if a route is both public and uses @CurrentAuth.
      throw new Error('CurrentAuth used on a route without a session');
    }
    return auth;
  },
);
