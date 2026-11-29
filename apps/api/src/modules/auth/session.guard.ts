import {
  type CanActivate,
  type ExecutionContext,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Response } from 'express';
import { ApiException } from '../../common/errors/api.exception';
import { AuthService } from './auth.service';
import type { AuthenticatedRequest } from './auth.types';
import { IS_PUBLIC } from './public.decorator';
import { SessionCookieService } from './session-cookie.service';

/** Global guard: resolves the session cookie or rejects with 401. */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AuthService,
    private readonly cookies: SessionCookieService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(
      IS_PUBLIC,
      [context.getHandler(), context.getClass()],
    );
    if (isPublic) {
      return true;
    }

    const http = context.switchToHttp();
    const req = http.getRequest<AuthenticatedRequest>();
    const res = http.getResponse<Response>();
    const token = this.cookies.read(req);
    const resolved = token ? await this.auth.resolve(token) : undefined;

    if (!resolved) {
      if (token) {
        this.cookies.clear(res);
      }
      throw new ApiException(
        HttpStatus.UNAUTHORIZED,
        'unauthorized',
        'Not signed in',
      );
    }
    if (resolved.renewed) {
      this.cookies.write(res, resolved.renewed);
    }
    req.auth = resolved.auth;
    return true;
  }
}
