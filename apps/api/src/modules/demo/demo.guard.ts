import {
  type CanActivate,
  type ExecutionContext,
  HttpStatus,
  Inject,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiException } from '../../common/errors/api.exception';
import { APP_CONFIG, type AppConfig } from '../../config/config.module';
import type { AuthenticatedRequest } from '../auth/auth.types';

const ALLOWED_IN_DEMO = 'allowedInDemo';
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** For the few POSTs that store nothing of the patient. */
export const AllowInDemo = () => SetMetadata(ALLOWED_IN_DEMO, true);

/**
 * The demo is read-only, whatever the client shows. Everything that is not
 * a plain read is refused unless it is marked, so a new endpoint is safe
 * without anybody thinking of it.
 */
@Injectable()
export class DemoGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context
      .switchToHttp()
      .getRequest<Partial<AuthenticatedRequest> & { method: string }>();
    const demo = this.config.DEMO_MODE === 'on' || req.auth?.user.isDemo;
    if (
      !demo ||
      SAFE_METHODS.has(req.method) ||
      this.reflector.get<boolean | undefined>(
        ALLOWED_IN_DEMO,
        context.getHandler(),
      )
    ) {
      return true;
    }
    throw new ApiException(
      HttpStatus.FORBIDDEN,
      'demo_read_only',
      'The demo is read-only',
    );
  }
}
