import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { LanguageService } from '../../../core/i18n/language.service';
import { formatNumber } from '../format/hu-date.pipe';

export type RangeFlag = 'low' | 'high' | 'in';

export interface RangeGeometry {
  bandLeft: number;
  bandWidth: number;
  dot: number;
  flag: RangeFlag;
}

/**
 * Where a value sits against its reference range, in percent of the bar.
 * Same scale rule as the prototype's rangeBar(): some room on both sides.
 */
export function rangeGeometry(
  value: number,
  low: number | null,
  high: number | null,
): RangeGeometry {
  const lo = low ?? 0;
  const hi = high ?? lo;
  const span = hi - lo || Math.abs(hi) || 1;
  let min = Math.min(lo - span * 0.35, value - span * 0.08);
  if (lo === 0) min = 0;
  min = Math.max(0, min);
  const max = Math.max(hi + span * 0.2, value + span * 0.08);
  const pct = (x: number) => ((x - min) / (max - min)) * 100;
  const flag: RangeFlag =
    low !== null && value < low
      ? 'low'
      : high !== null && value > high
        ? 'high'
        : 'in';
  return {
    bandLeft: pct(lo),
    bandWidth: pct(hi) - pct(lo),
    dot: Math.min(100, Math.max(0, pct(value))),
    flag,
  };
}

/**
 * The reference range as the main visual unit (docs/ux/03-design-system.md).
 * role="img" with a full sentence; colour is never the only signal.
 */
@Component({
  selector: 'hh-range-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="range"
      [attr.data-flag]="geometry().flag"
      role="img"
      [attr.aria-label]="label()"
    >
      <div class="range-track">
        <div
          class="range-band"
          [style.left.%]="geometry().bandLeft"
          [style.width.%]="geometry().bandWidth"
        ></div>
        <div class="range-dot" [style.left.%]="geometry().dot"></div>
      </div>
    </div>
  `,
  styles: `
    .range {
      display: grid;
      min-width: 96px;
    }
    .range-track {
      position: relative;
      height: 10px;
      border-radius: var(--hh-radius-xs);
      background: var(--hh-surface-2);
    }
    .range-band {
      position: absolute;
      top: 0;
      bottom: 0;
      border-radius: 2px;
      background: color-mix(in srgb, var(--hh-accent) 26%, var(--hh-surface));
      border-left: 2px solid var(--hh-accent);
      border-right: 2px solid var(--hh-accent);
    }
    .range-dot {
      position: absolute;
      top: 50%;
      width: 14px;
      height: 14px;
      margin: -7px 0 0 -7px;
      border-radius: 50%;
      background: var(--hh-ink);
      border: 2px solid var(--hh-surface);
      box-shadow: 0 0 0 1px var(--hh-ink);
    }
    .range[data-flag='low'] .range-dot,
    .range[data-flag='high'] .range-dot {
      background: var(--hh-warn);
      box-shadow: 0 0 0 1px var(--hh-warn);
    }
  `,
})
export class RangeBarComponent {
  readonly value = input.required<number>();
  readonly low = input<number | null>(null);
  readonly high = input<number | null>(null);
  readonly unit = input<string | null>(null);

  private readonly transloco = inject(TranslocoService);
  private readonly language = inject(LanguageService);

  protected readonly geometry = computed(() =>
    rangeGeometry(this.value(), this.low(), this.high()),
  );

  /** "38 nmol/l, referencia 75–250, alacsony" */
  protected readonly label = computed(() => {
    const locale = this.language.locale();
    const n = (x: number) => formatNumber(x, locale);
    const low = this.low();
    const high = this.high();
    const range =
      low !== null && high !== null
        ? `${n(low)}–${n(high)}`
        : high !== null
          ? `< ${n(high)}`
          : low !== null
            ? `> ${n(low)}`
            : '';
    return this.transloco.translate('documents.range.label', {
      value: `${n(this.value())} ${this.unit() ?? ''}`.trim(),
      range,
      flag: this.transloco.translate(`documents.range.${this.geometry().flag}`),
    });
  });
}
