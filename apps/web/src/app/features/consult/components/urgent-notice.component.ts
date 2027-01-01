import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { UrgentKind } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideTriangleExclamationPoint } from '@lucide/angular';

/** Emergency notice, always before the answer. */
@Component({
  selector: 'hh-urgent-notice',
  imports: [TranslocoPipe, LucideTriangleExclamationPoint],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="urgent" role="alert">
      <svg lucideTriangleExclamationPoint aria-hidden="true"></svg>
      <div>
        <strong>{{ 'consult.urgent.' + kind() + '.title' | transloco }}</strong>
        <p>{{ 'consult.urgent.' + kind() + '.text' | transloco }}</p>
        <ng-content />
      </div>
    </div>
  `,
  styles: `
    .urgent {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      gap: 12px;
      padding: 14px 16px;
      border: 2px solid var(--hh-critical);
      border-radius: var(--hh-radius-md);
      background: var(--hh-critical-soft);
      color: var(--hh-ink);
    }
    svg,
    strong {
      color: var(--hh-critical);
    }
    p {
      margin-top: 4px;
      font-size: var(--hh-text-sm);
    }
  `,
})
export class UrgentNoticeComponent {
  readonly kind = input.required<UrgentKind>();
}
