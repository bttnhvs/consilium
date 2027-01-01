import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Put,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import {
  type AiConsentDto,
  aiConsentSchema,
  type AuthOptionsDto,
  type LocaleInput,
  localeInputSchema,
  type LoginDto,
  loginSchema,
  type RegisterDto,
  registerSchema,
  type UserDto,
} from '@consilium/shared';
import type { Response } from 'express';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import { APP_CONFIG, type AppConfig } from '../../config/config.module';
import { AllowInDemo } from '../demo/demo.guard';
import { AuthService } from './auth.service';
import type { RequestAuth } from './auth.types';
import { CurrentAuth } from './current-auth.decorator';
import { Public } from './public.decorator';
import { SessionCookieService } from './session-cookie.service';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly cookies: SessionCookieService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  /** Creates the account and signs it in. */
  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('register')
  async register(
    @Body(new ZodValidationPipe(registerSchema)) body: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<UserDto> {
    const { user, session } = await this.auth.register(body);
    this.cookies.write(res, session);
    return user;
  }

  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body(new ZodValidationPipe(loginSchema)) body: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<UserDto> {
    const { user, session } = await this.auth.login(body);
    this.cookies.write(res, session);
    return user;
  }

  /** Asked before anybody signs in. */
  @Public()
  @Get('options')
  options(): AuthOptionsDto {
    return {
      demo: this.config.DEMO_MODE === 'on',
      sourceUrl: this.config.SOURCE_URL ?? null,
    };
  }

  @Public()
  @AllowInDemo()
  @UseGuards(ThrottlerGuard)
  @Post('demo')
  @HttpCode(HttpStatus.OK)
  async enterDemo(
    @Body(new ZodValidationPipe(localeInputSchema)) { locale }: LocaleInput,
    @Res({ passthrough: true }) res: Response,
  ): Promise<UserDto> {
    const { user, session } = await this.auth.enterDemo(locale);
    this.cookies.write(res, session);
    return user;
  }

  @AllowInDemo()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @CurrentAuth() auth: RequestAuth,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.auth.logout(auth);
    this.cookies.clear(res);
  }

  @Get('me')
  me(@CurrentAuth() auth: RequestAuth): UserDto {
    return auth.user;
  }

  @Put('locale')
  setLocale(
    @CurrentAuth() auth: RequestAuth,
    @Body(new ZodValidationPipe(localeInputSchema)) { locale }: LocaleInput,
  ): Promise<UserDto> {
    return this.auth.setLocale(auth.user.id, locale);
  }

  /** docs/ux/01-user-flows.md, Flow 1 step 2. Withdrawable at any time. */
  @Put('ai-consent')
  setAiConsent(
    @CurrentAuth() auth: RequestAuth,
    @Body(new ZodValidationPipe(aiConsentSchema)) body: AiConsentDto,
  ): Promise<UserDto> {
    return this.auth.setAiConsent(auth.user.id, body);
  }
}
