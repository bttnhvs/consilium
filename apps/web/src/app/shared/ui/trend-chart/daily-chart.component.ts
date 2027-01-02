import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { BarChart, LineChart } from 'echarts/charts';
import { GridComponent, TooltipComponent } from 'echarts/components';
import * as echarts from 'echarts/core';
import { SVGRenderer } from 'echarts/renderers';
import { NgxEchartsDirective, provideEchartsCore } from 'ngx-echarts';
import { currentTime } from '../../../core/dates';
import { LanguageService } from '../../../core/i18n/language.service';
import { injectTokens } from './chart-colors';
import { type DailyBar, dailyOptions, type DailyTexts } from './daily-options';

echarts.use([
  BarChart,
  LineChart,
  GridComponent,
  TooltipComponent,
  SVGRenderer,
]);

/** Totals of days as bars. One image for screen readers, like the others. */
@Component({
  selector: 'hh-daily-chart',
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
export class DailyChartComponent {
  readonly bars = input.required<readonly DailyBar[]>();
  /** The name of a token, e.g. "--hh-sp-hand". */
  readonly color = input.required<string>();
  /** Distances the value axis may choose from, smallest first. */
  readonly steps = input.required<readonly number[]>();
  readonly texts = input.required<DailyTexts>();
  readonly ariaSummary = input.required<string>();

  private readonly tokens = injectTokens();
  private readonly language = inject(LanguageService);

  protected readonly options = computed(() => {
    const token = this.tokens();
    return dailyOptions(
      this.bars(),
      {
        color: token(this.color()),
        steps: this.steps(),
        texts: this.texts(),
      },
      {
        ink: token('--hh-ink'),
        ink3: token('--hh-ink-3'),
        line: token('--hh-line'),
        surface: token('--hh-surface'),
        font: token('--hh-font-sans'),
      },
      this.language.locale(),
      currentTime(),
    );
  });
}
