import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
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
import {
  type Locale,
  locales,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  type RegisterDto,
} from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideCircleExclamationPoint } from '@lucide/angular';
import {
  type ClientErrorCode,
  errorMessageKey,
} from '../../core/api/api-error';
import { type AuthFormMode, emailError, passwordError } from './field-errors';
import { PasswordFieldComponent } from './password-field.component';

/** Presentational: emits a valid registration and live language changes. */
@Component({
  selector: 'hh-register-form',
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
export class RegisterFormComponent {
  readonly pending = input(false);
  readonly errorCode = input<ClientErrorCode | null>(null);
  readonly locale = input<Locale>('hu');
  readonly submitted = output<RegisterDto>();
  readonly localeChange = output<Locale>();

  protected readonly mode: AuthFormMode = 'register';
  protected readonly locales = locales;
  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
    password: [
      '',
      [
        Validators.required,
        Validators.minLength(PASSWORD_MIN_LENGTH),
        Validators.maxLength(PASSWORD_MAX_LENGTH),
      ],
    ],
    locale: ['hu' as Locale],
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

  constructor() {
    // Keep the select in step with the active UI language.
    effect(() => {
      this.form.controls.locale.setValue(this.locale(), { emitEvent: false });
    });
    this.form.controls.locale.valueChanges.subscribe((value) =>
      this.localeChange.emit(value),
    );
  }

  protected submit(): void {
    this.attempted.set(true);
    if (this.form.invalid || this.pending()) {
      return;
    }
    this.submitted.emit(this.form.getRawValue());
  }
}
