import type { AbstractControl } from '@angular/forms';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '@consilium/shared';

/** Login and register share one template (auth-form.html). */
export type AuthFormMode = 'login' | 'register';

export interface FieldError {
  key: string;
  params?: Record<string, number>;
}

/** Errors show once the field was left or the form was submitted. */
function visible(control: AbstractControl, submitted: boolean): boolean {
  return control.invalid && (control.touched || submitted);
}

export function emailError(
  control: AbstractControl,
  submitted: boolean,
): FieldError | null {
  if (!visible(control, submitted)) {
    return null;
  }
  if (control.hasError('required')) {
    return { key: 'auth.validation.emailRequired' };
  }
  return { key: 'auth.validation.emailInvalid' };
}

export function passwordError(
  control: AbstractControl,
  submitted: boolean,
): FieldError | null {
  if (!visible(control, submitted)) {
    return null;
  }
  if (control.hasError('required')) {
    return { key: 'auth.validation.passwordRequired' };
  }
  if (control.hasError('minlength')) {
    return {
      key: 'auth.validation.passwordTooShort',
      params: { min: PASSWORD_MIN_LENGTH },
    };
  }
  return {
    key: 'auth.validation.passwordTooLong',
    params: { max: PASSWORD_MAX_LENGTH },
  };
}
