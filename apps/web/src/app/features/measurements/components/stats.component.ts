import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import type { MeasurementKind, MeasurementStats } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LanguageService } from '../../../core/i18n/language.service';
import { mainText } from '../measurement-view';

/** Three numbers the server calculated for the period. */
@Component({
  selector: 'hh-measurement-stats',
  imports: [TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dl>
      @for (item of items(); track item.key) {
        <div>
          <dt>{{ 'measurements.stats.' + item.key | transloco }}</dt>
          <dd>{{ item.value }}</dd>
        </div>
      }
    </dl>
  `,
  styles: `
    dl {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
      margin: 0;
    }
    dt {
      color: var(--hh-ink-3);
      font-size: var(--hh-text-xs);
      font-weight: var(--hh-weight-semibold);
    }
    dd {
      margin: 0;
      font-size: var(--hh-text-lg);
      font-weight: var(--hh-weight-bold);
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class MeasurementStatsComponent {
  readonly kind = input.required<MeasurementKind>();
  readonly stats = input.required<MeasurementStats>();

  private readonly locale = inject(LanguageService).locale;

  protected readonly items = computed(() => {
    const { count, average, lowest, highest } = this.stats();
    const text = (values: MeasurementStats['average']) =>
      mainText(this.kind(), values, this.locale());
    if (this.kind() === 'sleep' || this.kind() === 'steps') {
      const sleep = this.kind() === 'sleep';
      return [
        { key: 'dailyAverage', value: text(average) },
        { key: sleep ? 'shortest' : 'least', value: text(lowest) },
        { key: sleep ? 'longest' : 'most', value: text(highest) },
      ];
    }
    return [
      { key: 'average', value: text(average) },
      this.kind() === 'blood_pressure'
        ? { key: 'count', value: String(count) }
        : { key: 'lowest', value: text(lowest) },
      { key: 'highest', value: text(highest) },
    ];
  });
}
