import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideTriangleExclamationPoint } from '@lucide/angular';
import { PhoneSync } from '../phone-sync.service';

/** The app may not read from Health Connect any more (Devices, Measurements). */
@Component({
  selector: 'hh-phone-denied',
  imports: [TranslocoPipe, LucideTriangleExclamationPoint],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="alert" role="status">
      <svg lucideTriangleExclamationPoint aria-hidden="true"></svg>
      <div>
        <strong>{{ 'devices.phone.deniedTitle' | transloco }}</strong>
        <p>{{ 'devices.phone.deniedText' | transloco }}</p>
        <button
          class="btn btn-secondary btn-sm"
          type="button"
          (click)="phone.openSettings()"
        >
          {{ 'devices.phone.openSettings' | transloco }}
        </button>
      </div>
    </div>
  `,
  styles: `
    .alert {
      background: var(--hh-warn-soft);
      color: var(--hh-ink);
    }
    svg {
      flex: none;
      color: var(--hh-warn);
    }
    .btn {
      margin-top: 10px;
    }
  `,
})
export class PhoneDeniedComponent {
  protected readonly phone = inject(PhoneSync);
}
