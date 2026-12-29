import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { LineChart } from 'echarts/charts';
import {
  GridComponent,
  MarkLineComponent,
  TooltipComponent,
} from 'echarts/components';
import * as echarts from 'echarts/core';
import { LabelLayout } from 'echarts/features';
import { SVGRenderer } from 'echarts/renderers';
import { NgxEchartsDirective, provideEchartsCore } from 'ngx-echarts';
import { LanguageService } from '../../../core/i18n/language.service';
import { injectTokens } from './chart-colors';
import { type Series, seriesOptions } from './series-options';

echarts.use([
  LineChart,
  GridComponent,
  MarkLineComponent,
  TooltipComponent,
  LabelLayout,
  SVGRenderer,
]);

/**
 * Measurements over a period. One image for screen readers; the page lists
 * the same readings as text.
 */
@Component({
  selector: 'hh-series-chart',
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
export class SeriesChartComponent {
  /** `color` is the name of a token, e.g. "--hh-sp-cardio". */
  readonly series = input.required<readonly Series[]>();
  readonly unit = input('');
  readonly minSpan = input(1);
  readonly references = input<readonly number[]>([]);
  /** The period shown, in milliseconds. */
  readonly from = input.required<number>();
  readonly to = input.required<number>();
  readonly ariaSummary = input.required<string>();

  private readonly tokens = injectTokens();
  private readonly language = inject(LanguageService);

  protected readonly options = computed(() => {
    const token = this.tokens();
    return seriesOptions(
      this.series().map((s) => ({ ...s, color: token(s.color) })),
      {
        unit: this.unit(),
        minSpan: this.minSpan(),
        references: this.references(),
        from: this.from(),
        to: this.to(),
      },
      {
        ink: token('--hh-ink'),
        ink3: token('--hh-ink-3'),
        line: token('--hh-line'),
        surface: token('--hh-surface'),
        font: token('--hh-font-sans'),
      },
      this.language.locale(),
    );
  });
}
