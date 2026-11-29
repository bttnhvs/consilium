import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  LucideRefreshCw,
  LucideTriangleExclamationPoint,
} from '@lucide/angular';

/** Says what failed and what to do; offers "Újrapróbálás". */
@Component({
  selector: 'hh-error-state',
  imports: [TranslocoPipe, LucideTriangleExclamationPoint, LucideRefreshCw],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="panel state error" role="alert">
      <div class="ico-wrap" aria-hidden="true">
        <svg lucideTriangleExclamationPoint [size]="24"></svg>
      </div>
      @if (headingLevel() === 1) {
        <h1 tabindex="-1">{{ heading() }}</h1>
      } @else {
        <h2>{{ heading() }}</h2>
      }
      <p>{{ text() }}</p>
      <div class="actions">
        <button class="btn btn-primary" type="button" (click)="retry.emit()">
          <svg lucideRefreshCw aria-hidden="true"></svg>
          {{ 'states.retry' | transloco }}
        </button>
      </div>
    </div>
  `,
  styleUrl: './state.css',
})
export class ErrorStateComponent {
  readonly heading = input.required<string>();
  readonly text = input.required<string>();
  readonly headingLevel = input<1 | 2>(2);
  readonly retry = output();
}
