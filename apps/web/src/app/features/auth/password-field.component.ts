import {
  ChangeDetectionStrategy,
  Component,
  input,
  signal,
} from '@angular/core';
import { type FormControl, ReactiveFormsModule } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideEye, LucideEyeOff } from '@lucide/angular';

/** Password input with a show/hide toggle (fewer typos on phones). */
@Component({
  selector: 'hh-password-field',
  imports: [ReactiveFormsModule, TranslocoPipe, LucideEye, LucideEyeOff],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="wrap">
      <input
        class="input"
        [id]="inputId()"
        [type]="visible() ? 'text' : 'password'"
        [formControl]="control()"
        [attr.autocomplete]="autocomplete()"
        [attr.aria-invalid]="invalid()"
        [attr.aria-describedby]="describedBy()"
        spellcheck="false"
      />
      <button
        type="button"
        class="icon-btn toggle"
        [attr.aria-pressed]="visible()"
        [attr.aria-label]="
          (visible() ? 'auth.hidePassword' : 'auth.showPassword') | transloco
        "
        (click)="toggle()"
      >
        @if (visible()) {
          <svg lucideEyeOff aria-hidden="true"></svg>
        } @else {
          <svg lucideEye aria-hidden="true"></svg>
        }
      </button>
    </div>
  `,
  styles: `
    .wrap {
      position: relative;
    }
    .input {
      padding-right: 48px;
    }
    .toggle {
      position: absolute;
      top: 0;
      right: 0;
    }
  `,
})
export class PasswordFieldComponent {
  readonly control = input.required<FormControl<string>>();
  readonly inputId = input.required<string>();
  readonly autocomplete = input<'current-password' | 'new-password'>(
    'current-password',
  );
  readonly invalid = input(false);
  readonly describedBy = input<string | null>(null);

  protected readonly visible = signal(false);

  protected toggle(): void {
    this.visible.update((v) => !v);
  }
}
