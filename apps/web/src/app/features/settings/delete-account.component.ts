import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideCircleExclamationPoint } from '@lucide/angular';
import { ApiClient } from '../../core/api/api-client';
import { toClientError } from '../../core/api/api-error';
import { AuthStore } from '../../core/auth/auth.store';
import { DrawerFrameComponent } from '../../shared/ui/drawer/drawer-frame.component';
import { ToastService } from '../../shared/ui/toast/toast.service';
import { PasswordFieldComponent } from '../auth/password-field.component';

/** Says what is lost and asks for the password; there is no way back. */
@Component({
  selector: 'hh-delete-account',
  imports: [
    ReactiveFormsModule,
    TranslocoPipe,
    DrawerFrameComponent,
    PasswordFieldComponent,
    LucideCircleExclamationPoint,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <hh-drawer-frame [heading]="'settings.account.ask.title' | transloco">
      <form
        class="panel item-form"
        [formGroup]="form"
        (ngSubmit)="submit()"
        novalidate
      >
        <p>{{ 'settings.account.ask.text' | transloco }}</p>
        <p>{{ 'settings.account.ask.export' | transloco }}</p>
        <div class="field">
          <label for="delete-password">{{
            'settings.account.ask.password' | transloco
          }}</label>
          <hh-password-field
            inputId="delete-password"
            [control]="password"
            [invalid]="error() !== null"
            [describedBy]="error() ? 'delete-error' : null"
          />
          @if (error(); as key) {
            <p class="error" id="delete-error" role="alert">
              <svg
                lucideCircleExclamationPoint
                [size]="16"
                aria-hidden="true"
              ></svg>
              {{ key | transloco }}
            </p>
          }
        </div>
        <div class="buttons">
          <button
            class="btn delete"
            type="submit"
            [disabled]="pending()"
            [attr.aria-busy]="pending()"
          >
            {{ 'settings.account.ask.confirm' | transloco }}
          </button>
          <button class="btn btn-secondary" type="button" (click)="ref.close()">
            {{ 'states.cancel' | transloco }}
          </button>
        </div>
      </form>
    </hh-drawer-frame>
  `,
  styles: `
    .delete {
      background: var(--hh-critical);
      color: var(--hh-surface);
    }
  `,
  styleUrl: '../../shared/ui/forms/form.css',
})
export class DeleteAccountComponent {
  protected readonly ref = inject(MatDialogRef);
  private readonly api = inject(ApiClient);
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly toasts = inject(ToastService);

  protected readonly password = new FormControl('', { nonNullable: true });
  /** Without a group the browser itself would submit the form. */
  protected readonly form = new FormGroup({ password: this.password });
  protected readonly pending = signal(false);
  /** i18n key */
  protected readonly error = signal<string | null>(null);

  protected async submit(): Promise<void> {
    if (this.password.value === '') {
      this.error.set('settings.account.ask.missing');
      return;
    }
    this.pending.set(true);
    this.error.set(null);
    try {
      await this.api.delete('/account', { password: this.password.value });
    } catch (error) {
      this.error.set(`errors.${toClientError(error).code}`);
      this.pending.set(false);
      return;
    }
    this.auth.sessionExpired();
    this.ref.close();
    await this.router.navigateByUrl('/login');
    this.toasts.show('settings.account.deleted');
  }
}
