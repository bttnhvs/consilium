import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { type LoginDto, locales, PASSWORD_MAX_LENGTH } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideCircleExclamationPoint } from '@lucide/angular';
import {
  type ClientErrorCode,
  errorMessageKey,
} from '../../core/api/api-error';
import { type AuthFormMode, emailError, passwordError } from './field-errors';
import { PasswordFieldComponent } from './password-field.component';

/** Presentational: emits valid credentials; knows nothing about the API. */
@Component({
  selector: 'hh-login-form',
  imports: [
    ReactiveFormsModule,
    TranslocoPipe,
    PasswordFieldComponent,
    LucideCircleExclamationPoint,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './auth-form.html',
  styleUrl: './auth-form.css',
})
export class LoginFormComponent {
  readonly pending = input(false);
  readonly errorCode = input<ClientErrorCode | null>(null);
  readonly submitted = output<LoginDto>();

  protected readonly mode: AuthFormMode = 'login';
  protected readonly locales = locales;
  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
    password: [
      '',
      [Validators.required, Validators.maxLength(PASSWORD_MAX_LENGTH)],
    ],
    locale: ['hu' as const],
  });

  private readonly attempted = signal(false);
  private readonly events = toSignal(this.form.events);

  protected readonly emailError = computed(() => {
    this.events();
    return emailError(this.form.controls.email, this.attempted());
  });
  protected readonly passwordError = computed(() => {
    this.events();
    return passwordError(this.form.controls.password, this.attempted());
  });
  protected readonly serverError = computed(() => {
    const code = this.errorCode();
    return code ? errorMessageKey(code) : null;
  });

  protected submit(): void {
    this.attempted.set(true);
    if (this.form.invalid || this.pending()) {
      return;
    }
    const { email, password } = this.form.getRawValue();
    this.submitted.emit({ email, password });
  }
}
