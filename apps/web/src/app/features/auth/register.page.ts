import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { Locale, RegisterDto } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { type ClientErrorCode, isClientError } from '../../core/api/api-error';
import { AuthStore } from '../../core/auth/auth.store';
import { LanguageService } from '../../core/i18n/language.service';
import { AuthFrameComponent } from './auth-frame.component';
import { RegisterFormComponent } from './register-form.component';

/** docs/ux/01-user-flows.md, Flow 1 step 1: email, password, language. */
@Component({
  selector: 'hh-register-page',
  imports: [
    AuthFrameComponent,
    RegisterFormComponent,
    RouterLink,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <hh-auth-frame
      [heading]="'auth.register.heading' | transloco"
      [lead]="'auth.register.lead' | transloco"
    >
      <hh-register-form
        [pending]="pending()"
        [errorCode]="errorCode()"
        [locale]="language.locale()"
        (localeChange)="changeLanguage($event)"
        (submitted)="register($event)"
      />
      <p class="note faint">{{ 'auth.register.noMarketing' | transloco }}</p>
      <p hhAuthFooter class="switch muted">
        {{ 'auth.register.haveAccount' | transloco }}
        <a class="link" routerLink="/login">
          {{ 'auth.register.loginLink' | transloco }}
        </a>
      </p>
    </hh-auth-frame>
  `,
  styles: `
    .switch {
      text-align: center;
    }
    .note {
      font-size: var(--hh-text-sm);
    }
  `,
})
export class RegisterPage {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  protected readonly language = inject(LanguageService);

  protected readonly pending = signal(false);
  protected readonly errorCode = signal<ClientErrorCode | null>(null);

  protected changeLanguage(locale: Locale): void {
    this.language.use(locale);
  }

  protected async register(dto: RegisterDto): Promise<void> {
    this.pending.set(true);
    this.errorCode.set(null);
    try {
      await this.auth.register(dto);
      await this.router.navigateByUrl('/welcome');
    } catch (error) {
      this.errorCode.set(isClientError(error) ? error.code : 'internal_error');
    } finally {
      this.pending.set(false);
    }
  }
}
