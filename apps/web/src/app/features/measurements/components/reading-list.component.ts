import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import {
  KIND_METRIC,
  type MeasurementKind,
  type ReadingDto,
} from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  LucideFileText,
  LucidePencil,
  LucideSmartphone,
  LucideX,
} from '@lucide/angular';
import { LanguageService } from '../../../core/i18n/language.service';
import { WhenPipe } from '../../../shared/ui/format/when.pipe';
import { isHigher, mainText } from '../measurement-view';

/** Readings with their value, source and time; also used by the sources. */
@Component({
  selector: 'hh-reading-list',
  imports: [
    TranslocoPipe,
    WhenPipe,
    LucideFileText,
    LucidePencil,
    LucideSmartphone,
    LucideX,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="panel rows" [class.plain]="!deletable()">
      @for (item of items(); track item.id) {
        <li>
          <div class="reading">
            <span class="line">
              <span class="nowrap"
                ><b>{{ item.value }}</b
                >&nbsp;<span class="unit">{{
                  unitKey() | transloco
                }}</span></span
              >
              @if (item.pulse) {
                <b class="nowrap">{{
                  'measurements.withPulse' | transloco: { n: item.pulse }
                }}</b>
              }
              @if (item.higher) {
                <span class="tag tag-warn">{{
                  'measurements.higher' | transloco
                }}</span>
              }
            </span>
            <span class="source">
              @switch (item.source) {
                @case ('manual') {
                  <svg lucidePencil [size]="16" aria-hidden="true"></svg>
                }
                @case ('import') {
                  <svg lucideFileText [size]="16" aria-hidden="true"></svg>
                }
                @default {
                  <svg lucideSmartphone [size]="16" aria-hidden="true"></svg>
                }
              }
              {{
                item.device ??
                  ('measurements.source.' + item.source | transloco)
              }}
            </span>
          </div>
          <time [attr.datetime]="item.measuredAt">{{
            item.measuredAt | when
          }}</time>
          @if (deletable()) {
            <button
              class="icon-btn"
              type="button"
              [attr.aria-label]="
                'measurements.delete.label'
                  | transloco: { when: (item.measuredAt | when) }
              "
              (click)="remove.emit(item.reading)"
            >
              <svg lucideX aria-hidden="true"></svg>
            </button>
          }
        </li>
      }
    </ul>
  `,
  styles: `
    ul {
      margin: 0;
      padding: 4px 8px 4px 16px;
      list-style: none;
    }
    .plain {
      padding-right: 16px;
    }
    li {
      display: flex;
      align-items: center;
      gap: 8px;
      min-height: 56px;
      padding: 8px 0;
      font-variant-numeric: tabular-nums;
    }
    .reading {
      display: flex;
      flex: 1;
      flex-wrap: wrap;
      align-items: center;
      gap: 0 8px;
      min-width: 0;
    }
    .unit {
      color: var(--hh-ink-3);
      font-size: var(--hh-text-sm);
      font-weight: var(--hh-weight-semibold);
    }
    .nowrap {
      white-space: nowrap;
    }
    .line {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      column-gap: 8px;
    }
    .source {
      display: flex;
      flex-basis: 100%;
      align-items: center;
      gap: 6px;
      color: var(--hh-ink-2);
      font-size: var(--hh-text-sm);
    }
    .source svg {
      flex: none;
    }
    time {
      flex: none;
      color: var(--hh-ink-3);
      font-size: var(--hh-text-sm);
      text-align: right;
    }
  `,
})
export class ReadingListComponent {
  readonly kind = input.required<MeasurementKind>();
  readonly readings = input.required<readonly ReadingDto[]>();
  readonly deletable = input(false);
  readonly remove = output<ReadingDto>();

  private readonly locale = inject(LanguageService).locale;

  protected readonly unitKey = computed(
    () => `measurements.unit.${KIND_METRIC[this.kind()]}`,
  );
  protected readonly items = computed(() =>
    this.readings().map((reading) => ({
      ...reading,
      reading,
      value: mainText(this.kind(), reading.values, this.locale()),
      pulse:
        this.kind() === 'blood_pressure'
          ? reading.values.heart_rate
          : undefined,
      higher: isHigher(this.kind(), reading.values),
    })),
  );
}
