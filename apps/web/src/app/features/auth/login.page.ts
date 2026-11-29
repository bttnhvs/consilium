import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type { LoginDto } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { type ClientErrorCode, isClientError } from '../../core/api/api-error';
import { AuthStore } from '../../core/auth/auth.store';
import { safeReturnUrl } from '../../core/auth/return-url';
import { AuthFrameComponent } from './auth-frame.component';
import { LoginFormComponent } from './login-form.component';

@Component({
  selector: 'hh-login-page',
  imports: [AuthFrameComponent, LoginFormComponent, RouterLink, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <hh-auth-frame
      [heading]="'auth.login.heading' | transloco"
      [lead]="'auth.login.lead' | transloco"
    >
      <hh-login-form
        [pending]="pending()"
        [errorCode]="errorCode()"
        (submitted)="login($event)"
      />
      <p hhAuthFooter class="switch muted">
        {{ 'auth.login.noAccount' | transloco }}
        <a class="link" routerLink="/register" queryParamsHandling="preserve">
          {{ 'auth.login.registerLink' | transloco }}
        </a>
      </p>
    </hh-auth-frame>
  `,
  styles: `
    .switch {
      text-align: center;
    }
  `,
})
export class LoginPage {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly pending = signal(false);
  protected readonly errorCode = signal<ClientErrorCode | null>(null);

  protected async login(dto: LoginDto): Promise<void> {
    this.pending.set(true);
    this.errorCode.set(null);
    try {
      await this.auth.login(dto);
      const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
      await this.router.navigateByUrl(safeReturnUrl(returnUrl));
    } catch (error) {
      this.errorCode.set(isClientError(error) ? error.code : 'internal_error');
    } finally {
      this.pending.set(false);
    }
  }
}
