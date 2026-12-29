import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideTriangleExclamationPoint } from '@lucide/angular';

/** Very high blood pressure: fixed text, never written by a model. */
@Component({
  selector: 'hh-very-high-notice',
  imports: [TranslocoPipe, LucideTriangleExclamationPoint],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="urgent" role="alert">
      <svg lucideTriangleExclamationPoint aria-hidden="true"></svg>
      <div>
        <strong>{{ 'measurements.veryHigh.title' | transloco }}</strong>
        <p>{{ 'measurements.veryHigh.text' | transloco }}</p>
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
export class VeryHighNoticeComponent {}
