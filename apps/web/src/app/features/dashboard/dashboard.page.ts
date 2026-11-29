import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideFileText, LucidePlus } from '@lucide/angular';
import { LanguageService } from '../../core/i18n/language.service';
import { EmptyStateComponent } from '../../shared/ui/states/empty-state.component';
import { greetingKey, longDate } from './greeting';

/**
 * Overview (docs/ux/05-screens.md, screen 1). Phase 0 has no data yet, so
 * the approved empty state is shown under the greeting. Tiles, insights,
 * documents and reminders arrive with the phases that produce them.
 */
@Component({
  selector: 'hh-dashboard-page',
  imports: [RouterLink, TranslocoPipe, EmptyStateComponent, LucidePlus],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="screen">
      <header class="greeting">
        <h1 tabindex="-1">{{ greeting() | transloco }}</h1>
        <p>{{ today() }}</p>
      </header>

      <hh-empty-state
        [icon]="emptyIcon"
        [heading]="'dashboard.empty.title' | transloco"
        [text]="'dashboard.empty.text' | transloco"
      >
        <a hhStateAction class="btn btn-primary" routerLink="/documents">
          <svg lucidePlus aria-hidden="true"></svg>
          {{ 'dashboard.empty.action' | transloco }}
        </a>
      </hh-empty-state>
    </div>
  `,
  styles: `
    .greeting h1 {
      font-size: var(--hh-text-xl);
    }
    .greeting p {
      color: var(--hh-ink-2);
      margin-top: 4px;
    }
  `,
})
export class DashboardPage {
  private readonly language = inject(LanguageService);
  private readonly now = new Date();

  protected readonly emptyIcon = LucideFileText;
  protected readonly greeting = computed(() => greetingKey(this.now));
  protected readonly today = computed(() =>
    longDate(this.now, this.language.locale()),
  );
}
