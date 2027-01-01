import { currentTime } from '../../core/dates';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import type {
  DocumentListItemDto,
  LabInsightDto,
  MeasurementCardDto,
} from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideFileText, LucidePlus } from '@lucide/angular';
import { filter } from 'rxjs';
import { DocumentEventsService } from '../../core/documents/document-events.service';
import { DocumentsApi } from '../../core/documents/documents.api';
import { toClientError } from '../../core/api/api-error';
import { LanguageService } from '../../core/i18n/language.service';
import { EmptyStateComponent } from '../../shared/ui/states/empty-state.component';
import { SkeletonComponent } from '../../shared/ui/states/skeleton.component';
import { ToastService } from '../../shared/ui/toast/toast.service';
import { DocumentRowComponent } from '../documents/components/document-row.component';
import { PhoneSync } from '../devices/phone-sync.service';
import { InsightsStore } from '../insights/insights.store';
import { MeasurementsApi } from '../measurements/measurements.api';
import { greetingKey, longDate } from './greeting';
import { AskBoxComponent } from './ask-box.component';
import { HowAreYouComponent } from './how-are-you.component';
import { UpcomingComponent } from './upcoming.component';
import { InsightBlockComponent } from './insight-block.component';
import { MeasurementCardsComponent } from './measurement-cards.component';

const RECENT = 4;

/**
 * Overview (docs/ux/05-screens.md, screen 1): fresh measurements, or the
 * empty state, the newest thing a document changed, and what comes next.
 */
@Component({
  selector: 'hh-dashboard-page',
  imports: [
    AskBoxComponent,
    DocumentRowComponent,
    HowAreYouComponent,
    UpcomingComponent,
    RouterLink,
    TranslocoPipe,
    EmptyStateComponent,
    InsightBlockComponent,
    MeasurementCardsComponent,
    SkeletonComponent,
    LucidePlus,
  ],
  providers: [InsightsStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="screen">
      <header class="greeting">
        <h1 tabindex="-1">{{ greeting() | transloco }}</h1>
        <p>{{ today() }}</p>
      </header>

      @if (insight(); as latest) {
        <hh-insight-block
          [insight]="latest"
          (hide)="insights.setStatus(latest.id, 'dismissed')"
        />
      }

      @if (cards(); as list) {
        @if (list.length) {
          <hh-measurement-cards [cards]="list" />
        } @else if (!documents()?.length) {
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
        <div class="grid">
          @if (list.length || documents()?.length) {
            <div class="stack">
              <hh-ask-box />
              @if (documents(); as docs) {
                @if (docs.length) {
                  <section class="stack" aria-labelledby="documents-title">
                    <div class="section-head">
                      <h2 class="section-title" id="documents-title">
                        {{ 'dashboard.documents.title' | transloco }}
                      </h2>
                      <a class="link small" routerLink="/documents">{{
                        'dashboard.documents.all' | transloco
                      }}</a>
                    </div>
                    <div class="panel rows">
                      @for (doc of docs; track doc.id) {
                        <hh-document-row
                          [doc]="doc"
                          (retry)="reprocess($event)"
                        />
                      }
                    </div>
                  </section>
                }
              }
            </div>
          }
          <div class="stack">
            <hh-how-are-you />
            <hh-upcoming />
          </div>
        </div>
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
    .grid {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      align-items: start;
      gap: 24px;
    }
    @container app (min-width: 900px) {
      .grid:has(> :nth-child(2)) {
        grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
      }
    }
  `,
})
export class DashboardPage {
  private readonly documentsApi = inject(DocumentsApi);
  private readonly toasts = inject(ToastService);
  private readonly measurements = inject(MeasurementsApi);
  private readonly phone = inject(PhoneSync);
  private readonly language = inject(LanguageService);
  private readonly now = currentTime();
  protected readonly insights = inject(InsightsStore);

  protected readonly insight = computed(() =>
    this.insights
      .shown()
      .find((item): item is LabInsightDto => item.kind === 'labs'),
  );

  /** The newest ones; null while loading. */
  protected readonly documents = signal<DocumentListItemDto[] | null>(null);
  /** Null while loading. */
  protected readonly cards = signal<MeasurementCardDto[] | null>(null);
  protected readonly skeleton = [{ height: 180 }];
  protected readonly emptyIcon = LucideFileText;
  protected readonly greeting = computed(() => greetingKey(this.now));
  protected readonly today = computed(() =>
    longDate(this.now, this.language.locale()),
  );

  constructor() {
    void this.insights.load();
    void this.loadDocuments();
    // A document that just became ready may have changed something.
    inject(DocumentEventsService)
      .statuses$.pipe(
        filter(({ status }) => status === 'ready' || status === 'failed'),
        takeUntilDestroyed(),
      )
      .subscribe(() => {
        void this.insights.load();
        void this.loadDocuments();
      });
    // Now, and again whenever the phone brought something.
    effect(() => {
      this.phone.finished();
      untracked(() => void this.load());
    });
  }

  protected async reprocess(id: string): Promise<void> {
    try {
      await this.documentsApi.reprocess(id);
    } catch (error) {
      this.toasts.show(`errors.${toClientError(error).code}`);
    }
    await this.loadDocuments();
  }

  private async loadDocuments(): Promise<void> {
    try {
      const { items } = await this.documentsApi.list();
      this.documents.set(items.slice(0, RECENT));
    } catch {
      // The rest of the page works without the list.
    }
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
