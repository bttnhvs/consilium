import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { isDailyKind, type MeasurementCardDto } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  LucideActivity,
  LucideFootprints,
  LucideHeart,
  LucideMoon,
  LucidePercent,
  LucideScale,
} from '@lucide/angular';
import { LanguageService } from '../../core/i18n/language.service';
import { WhenPipe } from '../../shared/ui/format/when.pipe';
import { SparklineComponent } from '../../shared/ui/sparkline/sparkline.component';
import {
  changeText,
  durationParts,
  KIND_VIEW,
  mainText,
  unitKey,
} from '../measurements/measurement-view';

/** The newest value of each kind; a card opens its chart. */
@Component({
  selector: 'hh-measurement-cards',
  imports: [
    RouterLink,
    TranslocoPipe,
    WhenPipe,
    SparklineComponent,
    LucideActivity,
    LucideFootprints,
    LucideHeart,
    LucideMoon,
    LucidePercent,
    LucideScale,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section aria-labelledby="cards-title">
      <div class="section-head">
        <h2 class="section-title" id="cards-title">
          {{ 'dashboard.measurements.title' | transloco }}
        </h2>
        <a class="link" routerLink="/measurements">{{
          'dashboard.measurements.all' | transloco
        }}</a>
      </div>
      <div class="cards">
        @for (card of items(); track card.kind) {
          <a
            class="panel card"
            routerLink="/measurements"
            [queryParams]="{ kind: card.kind }"
          >
            <span class="label">
              @switch (card.kind) {
                @case ('weight') {
                  <svg lucideScale [size]="16" aria-hidden="true"></svg>
                }
                @case ('body_fat') {
                  <svg lucidePercent [size]="16" aria-hidden="true"></svg>
                }
                @case ('blood_pressure') {
                  <svg lucideHeart [size]="16" aria-hidden="true"></svg>
                }
                @case ('sleep') {
                  <svg lucideMoon [size]="16" aria-hidden="true"></svg>
                }
                @case ('steps') {
                  <svg lucideFootprints [size]="16" aria-hidden="true"></svg>
                }
                @default {
                  <svg lucideActivity [size]="16" aria-hidden="true"></svg>
                }
              }
              {{ 'measurements.kind.' + card.kind | transloco }}
            </span>
            <span class="value">
              @for (part of card.parts; track $index) {
                {{ part.value }} <small>{{ part.unit }}</small>
              } @empty {
                {{ card.value }} <small>{{ card.unitKey | transloco }}</small>
              }
            </span>
            @if (card.noteKey) {
              <span class="note">{{
                card.noteKey
                  | transloco
                    : { value: card.note, unit: (card.unitKey | transloco) }
              }}</span>
            }
            @if (card.points.length > 1) {
              <hh-sparkline
                [points]="card.points"
                [style.color]="'var(' + card.color + ')'"
              />
            }
            <span class="meta"
              >{{
                card.latest.device ??
                  ('measurements.source.' + card.latest.source | transloco)
              }}, {{ card.latest.measuredAt | when: card.part }}</span
            >
          </a>
        }
      </div>
    </section>
  `,
  styles: `
    .section-head {
      margin-bottom: 12px;
    }
    .link {
      font-size: var(--hh-text-sm);
    }
    .cards {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }
    .card {
      display: grid;
      align-content: start;
      gap: 4px;
      padding: 14px;
      color: inherit;
      text-decoration: none;
    }
    .card:hover {
      border-color: var(--hh-line-strong);
    }
    .label {
      display: flex;
      align-items: center;
      gap: 6px;
      color: var(--hh-ink-2);
      font-size: var(--hh-text-sm);
      font-weight: var(--hh-weight-semibold);
    }
    .value {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      column-gap: 5px;
      font-size: 1.5rem;
      font-weight: var(--hh-weight-bold);
      line-height: 1.1;
      font-variant-numeric: tabular-nums;
    }
    .value small {
      color: var(--hh-ink-2);
      font-size: var(--hh-text-sm);
      font-weight: var(--hh-weight-semibold);
    }
    .note {
      color: var(--hh-ink-2);
      font-size: var(--hh-text-xs);
      font-weight: var(--hh-weight-semibold);
    }
    .meta {
      color: var(--hh-ink-3);
      font-size: var(--hh-text-xs);
    }
    @container app (min-width: 900px) {
      .cards {
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 16px;
      }
      .value {
        font-size: 1.75rem;
      }
    }
  `,
})
export class MeasurementCardsComponent {
  readonly cards = input.required<readonly MeasurementCardDto[]>();

  private readonly locale = inject(LanguageService).locale;

  protected readonly items = computed(() =>
    this.cards().map((card) => {
      const locale = this.locale();
      const daily = isDailyKind(card.kind);
      const averaged =
        daily || card.kind === 'blood_pressure' || card.kind === 'pulse';
      const average =
        averaged && card.stats && card.stats.count > 1
          ? mainText(card.kind, card.stats.average, locale)
          : null;
      const change =
        !averaged && card.change !== null
          ? changeText(card.change, locale)
          : null;
      return {
        ...card,
        value: mainText(card.kind, card.latest.values, locale),
        parts:
          card.kind === 'sleep'
            ? durationParts(card.latest.values.sleep_minutes ?? 0, locale)
            : [],
        unitKey: unitKey(card.kind) ?? '',
        part: daily ? ('day' as const) : undefined,
        color: KIND_VIEW[card.kind].color,
        note: average ?? change,
        noteKey: average
          ? 'dashboard.measurements.average'
          : change
            ? card.change === 0
              ? 'dashboard.measurements.unchanged'
              : 'dashboard.measurements.change'
            : null,
      };
    }),
  );
}
