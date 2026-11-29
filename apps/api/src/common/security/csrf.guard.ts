import {
  type CanActivate,
  type ExecutionContext,
  HttpStatus,
  Inject,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import { APP_CONFIG, type AppConfig } from '../../config/config.module';
import { ApiException } from '../errors/api.exception';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export interface CsrfHeaders {
  method: string;
  secFetchSite: string | undefined;
  origin: string | undefined;
}

/**
 * Decides whether a state-changing request may proceed.
 *
 * The session cookie is SameSite=Lax, which already stops most cross-site
 * POSTs. On top of that, browsers label every request: Sec-Fetch-Site says
 * where it came from, and Origin names the page. A request is rejected when
 * either header points to another site. A request with neither header is
 * not from a browser, so it carries no ambient cookie to abuse.
 */
export function isCsrfSafe(
  headers: CsrfHeaders,
  allowedOrigins: ReadonlySet<string>,
): boolean {
  if (SAFE_METHODS.has(headers.method.toUpperCase())) {
    return true;
  }
  if (headers.origin !== undefined && !allowedOrigins.has(headers.origin)) {
    return false;
  }
  if (headers.secFetchSite !== undefined) {
    return (
      headers.secFetchSite === 'same-origin' ||
      (headers.origin !== undefined && allowedOrigins.has(headers.origin))
    );
  }
  return true;
}

function header(req: Request, name: string): string | undefined {
  const value = req.headers[name];
  return typeof value === 'string' ? value : undefined;
}

@Injectable()
export class CsrfGuard implements CanActivate {
  private readonly allowedOrigins: ReadonlySet<string>;

  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    this.allowedOrigins = new Set([new URL(config.WEB_ORIGIN).origin]);
  }

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const safe = isCsrfSafe(
      {
        method: req.method,
        secFetchSite: header(req, 'sec-fetch-site'),
        origin: header(req, 'origin'),
      },
      this.allowedOrigins,
    );
    if (!safe) {
      throw new ApiException(
        HttpStatus.FORBIDDEN,
        'forbidden',
        'Cross-site request rejected',
      );
    }
    return true;
  }
}
