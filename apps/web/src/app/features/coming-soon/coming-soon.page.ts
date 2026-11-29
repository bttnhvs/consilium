import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideHouse } from '@lucide/angular';
import { findNavItem } from '../../core/layout/navigation';
import { EmptyStateComponent } from '../../shared/ui/states/empty-state.component';

/**
 * Placeholder for destinations built in later phases, so the navigation
 * is complete from Phase 0. Route data: { titleKey, navId }.
 */
@Component({
  selector: 'hh-coming-soon-page',
  imports: [RouterLink, TranslocoPipe, EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="screen">
      <hh-empty-state
        [headingLevel]="1"
        [icon]="icon()"
        [heading]="titleKey() | transloco"
        [text]="'comingSoon.text' | transloco"
      >
        <a hhStateAction class="btn btn-secondary" routerLink="/">
          {{ 'comingSoon.back' | transloco }}
        </a>
      </hh-empty-state>
    </div>
  `,
})
export class ComingSoonPage {
  /** Bound from route data (withComponentInputBinding). */
  readonly titleKey = input.required<string>();
  readonly navId = input.required<string>();

  protected readonly icon = computed(
    () => findNavItem(this.navId())?.icon ?? LucideHouse,
  );
}
