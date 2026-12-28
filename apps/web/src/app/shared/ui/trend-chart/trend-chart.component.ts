import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { LineChart } from 'echarts/charts';
import {
  GridComponent,
  MarkAreaComponent,
  MarkLineComponent,
  TooltipComponent,
} from 'echarts/components';
import * as echarts from 'echarts/core';
import { LabelLayout } from 'echarts/features';
import { SVGRenderer } from 'echarts/renderers';
import { NgxEchartsDirective, provideEchartsCore } from 'ngx-echarts';
import { LanguageService } from '../../../core/i18n/language.service';
import { ThemeService } from '../../../core/theme/theme.service';
import {
  type TrendColors,
  trendOptions,
  type TrendPoint,
  type TrendRange,
} from './trend-options';

echarts.use([
  LineChart,
  GridComponent,
  MarkAreaComponent,
  MarkLineComponent,
  TooltipComponent,
  LabelLayout,
  SVGRenderer,
]);

/**
 * hh-trend-chart (docs/ux/04-components.md). ECharts is imported only here,
 * so only pages that show a chart load it. The chart is one image for
 * screen readers; the page shows the same values in a table.
 */
@Component({
  selector: 'hh-trend-chart',
  imports: [NgxEchartsDirective],
  providers: [provideEchartsCore({ echarts })],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      echarts
      class="chart"
      role="img"
      [attr.aria-label]="ariaSummary()"
      [options]="options()"
      [initOpts]="{ renderer: 'svg' }"
    ></div>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
      contain: inline-size;
    }
    .chart {
      height: 260px;
    }
  `,
})
export class TrendChartComponent {
  readonly points = input.required<readonly TrendPoint[]>();
  readonly range = input<TrendRange | null>(null);
  readonly unit = input('');
  readonly ariaSummary = input.required<string>();

  private readonly document = inject(DOCUMENT);
  private readonly theme = inject(ThemeService);
  private readonly language = inject(LanguageService);
  private readonly systemDark = signal(false);

  /** Read again when the theme changes, so the chart is recoloured. */
  private readonly colors = computed((): TrendColors => {
    this.theme.preference();
    this.systemDark();
    const style = getComputedStyle(this.document.documentElement);
    const token = (name: string) => style.getPropertyValue(name).trim();
    return {
      series: token('--hh-sp-lab'),
      warn: token('--hh-warn'),
      band: token('--hh-range-band'),
      accent: token('--hh-accent'),
      ink: token('--hh-ink'),
      ink3: token('--hh-ink-3'),
      line: token('--hh-line'),
      surface: token('--hh-surface'),
      font: token('--hh-font-sans'),
    };
  });

  protected readonly options = computed(() =>
    trendOptions(
      this.points(),
      this.range(),
      this.unit(),
      this.colors(),
      this.language.locale(),
    ),
  );

  constructor() {
    const media = this.document.defaultView?.matchMedia?.(
      '(prefers-color-scheme: dark)',
    );
    if (media) {
      this.systemDark.set(media.matches);
      const update = () => this.systemDark.set(media.matches);
      media.addEventListener('change', update);
      inject(DestroyRef).onDestroy(() =>
        media.removeEventListener('change', update),
      );
    }
  }
}
