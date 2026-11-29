import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { type LucideIcon, LucideDynamicIcon } from '@lucide/angular';

/**
 * Says what will appear here and offers the one action that fills it.
 * Project the action with the `hhStateAction` attribute.
 */
@Component({
  selector: 'hh-empty-state',
  imports: [LucideDynamicIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="panel state">
      <div class="ico-wrap" aria-hidden="true">
        <svg [lucideIcon]="icon()" [size]="24"></svg>
      </div>
      @if (headingLevel() === 1) {
        <h1 tabindex="-1">{{ heading() }}</h1>
      } @else {
        <h2>{{ heading() }}</h2>
      }
      <p>{{ text() }}</p>
      <div class="actions"><ng-content select="[hhStateAction]" /></div>
    </div>
  `,
  styleUrl: './state.css',
})
export class EmptyStateComponent {
  readonly icon = input.required<LucideIcon>();
  readonly heading = input.required<string>();
  readonly text = input.required<string>();
  /** 1 when the state is the whole screen, so the page still has an h1. */
  readonly headingLevel = input<1 | 2>(2);
}
