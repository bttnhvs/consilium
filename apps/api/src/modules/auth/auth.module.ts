import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { Clock } from '../../common/clock';
import { CsrfGuard } from '../../common/security/csrf.guard';
import { APP_CONFIG, type AppConfig } from '../../config/config.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { PasswordService } from './password.service';
import { SessionCookieService } from './session-cookie.service';
import { SessionGuard } from './session.guard';
import { SessionsRepository } from './sessions.repository';
import { UsersRepository } from './users.repository';

@Module({
  imports: [
    // Login and register: AUTH_RATE_LIMIT attempts per minute per IP
    // (default 10). argon2 makes each guess slow on top of that.
    ThrottlerModule.forRootAsync({
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => [
        { ttl: 60_000, limit: config.AUTH_RATE_LIMIT },
      ],
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    PasswordService,
    SessionCookieService,
    UsersRepository,
    SessionsRepository,
    Clock,
    // Global guards run in this order: CSRF check, then the session.
    { provide: APP_GUARD, useClass: CsrfGuard },
    { provide: APP_GUARD, useClass: SessionGuard },
  ],
  exports: [PasswordService, SessionCookieService, UsersRepository],
})
export class AuthModule {}
