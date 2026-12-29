import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { MeasurementCardDto } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideFileText, LucidePlus } from '@lucide/angular';
import { LanguageService } from '../../core/i18n/language.service';
import { EmptyStateComponent } from '../../shared/ui/states/empty-state.component';
import { SkeletonComponent } from '../../shared/ui/states/skeleton.component';
import { PhoneSync } from '../devices/phone-sync.service';
import { MeasurementsApi } from '../measurements/measurements.api';
import { greetingKey, longDate } from './greeting';
import { MeasurementCardsComponent } from './measurement-cards.component';

/**
 * Overview (docs/ux/05-screens.md, screen 1): fresh measurements, or the
 * empty state. Insights, documents and reminders arrive with the phases that
 * produce them.
 */
@Component({
  selector: 'hh-dashboard-page',
  imports: [
    RouterLink,
    TranslocoPipe,
    EmptyStateComponent,
    MeasurementCardsComponent,
    SkeletonComponent,
    LucidePlus,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="screen">
      <header class="greeting">
        <h1 tabindex="-1">{{ greeting() | transloco }}</h1>
        <p>{{ today() }}</p>
      </header>

      @if (cards(); as list) {
        @if (list.length) {
          <hh-measurement-cards [cards]="list" />
        } @else {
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
        }
      } @else {
        <hh-skeleton [blocks]="skeleton" />
      }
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
  private readonly measurements = inject(MeasurementsApi);
  private readonly phone = inject(PhoneSync);
  private readonly language = inject(LanguageService);
  private readonly now = new Date();

  /** Null while loading. */
  protected readonly cards = signal<MeasurementCardDto[] | null>(null);
  protected readonly skeleton = [{ height: 180 }];
  protected readonly emptyIcon = LucideFileText;
  protected readonly greeting = computed(() => greetingKey(this.now));
  protected readonly today = computed(() =>
    longDate(this.now, this.language.locale()),
  );

  constructor() {
    // Now, and again whenever the phone brought something.
    effect(() => {
      this.phone.finished();
      untracked(() => void this.load());
    });
  }

  private async load(): Promise<void> {
    try {
      this.cards.set((await this.measurements.overview()).cards);
    } catch {
      // The rest of the page works without the cards.
      if (!this.cards()) this.cards.set([]);
    }
  }
}
