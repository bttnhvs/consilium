import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { Router } from '@angular/router';
import type { LabPointDto, LabTrendDto } from '@consilium/shared';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { LucideLink } from '@lucide/angular';
import { LanguageService } from '../../core/i18n/language.service';
import {
  formatDate,
  formatNumber,
  formatRange,
  HuDatePipe,
  HuNumberPipe,
} from '../../shared/ui/format/hu-date.pipe';
import { SourceLinkComponent } from '../../shared/ui/source-link/source-link.component';
import { SpecialistCapComponent } from '../../shared/ui/specialist-cap/specialist-cap.component';
import { TrendChartComponent } from '../../shared/ui/trend-chart/trend-chart.component';
import {
  datedPoints,
  isOutside,
  printedNames,
  rangesDiffer,
} from './trend-view';

/** The right column of /labs: one analyte's chart, values and sources. */
@Component({
  selector: 'hh-analyte-trend',
  imports: [
    TranslocoPipe,
    HuDatePipe,
    HuNumberPipe,
    TrendChartComponent,
    SourceLinkComponent,
    SpecialistCapComponent,
    LucideLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './analyte-trend.component.html',
  styleUrl: './analyte-trend.component.css',
})
export class AnalyteTrendComponent {
  readonly trend = input.required<LabTrendDto>();

  private readonly transloco = inject(TranslocoService);
  private readonly locale = inject(LanguageService).locale;
  private readonly router = inject(Router);

  protected readonly name = computed(() => this.trend().name[this.locale()]);
  protected readonly dated = computed(() => datedPoints(this.trend().points));
  protected readonly latest = computed(
    () => this.dated().at(-1) ?? this.trend().points.at(-1),
  );
  protected readonly chartPoints = computed(() =>
    this.dated().map(({ date, value, flag }) => ({
      date,
      value,
      outside: isOutside(flag),
    })),
  );
  protected readonly anyOutside = computed(() =>
    this.chartPoints().some((p) => p.outside),
  );
  protected readonly rangesDiffer = computed(() => rangesDiffer(this.dated()));
  protected readonly range = computed(() => {
    const latest = this.latest();
    if (!latest || (latest.refLow === null && latest.refHigh === null)) {
      return null;
    }
    return {
      low: latest.refLow,
      high: latest.refHigh,
      label: this.transloco.translate('labs.chart.range', {
        range: this.rangeText(latest),
      }),
    };
  });
  protected readonly summary = computed(() => {
    const latest = this.latest();
    const range = latest ? this.rangeText(latest) : '';
    const values = this.dated()
      .map(
        (p) =>
          `${formatDate(p.date, this.locale(), 'short')} ${this.valueText(p)}`,
      )
      .join(', ');
    const text = this.transloco.translate('labs.chart.aria', {
      name: this.name(),
      count: this.dated().length,
      values,
    });
    return range
      ? `${text} ${this.transloco.translate('labs.chart.ariaRange', { range })}`
      : text;
  });

  protected readonly names = computed(() => printedNames(this.trend().points));
  protected readonly quotedNames = computed(() =>
    this.names()
      .map((name) => (this.locale() === 'hu' ? `„${name}”` : `“${name}”`))
      .join(', '),
  );

  /** Newest first in the table. */
  protected readonly rows = computed(() =>
    [
      ...[...this.dated()].reverse(),
      ...this.trend().points.filter((p) => p.date === null),
    ].map((point) => ({
      point,
      range: this.rangeText(point),
      flagKey: isOutside(point.flag) ? `documents.flag.${point.flag}` : null,
      printed: point.converted
        ? `${formatNumber(point.printed.value, this.locale())} ${point.printed.unit ?? ''}`.trim()
        : null,
    })),
  );

  /** Fills the question in; the user sends it. */
  protected askLabAnalyst(): void {
    const draft: string = this.transloco.translate('labs.askDraft', {
      name: this.name(),
    });
    void this.router.navigate(['/consult'], {
      state: { draft, specialist: 'lab_analyst' },
    });
  }

  private rangeText({ refLow, refHigh }: LabPointDto): string {
    return formatRange(refLow, refHigh, this.locale());
  }

  private valueText({ value }: LabPointDto): string {
    return `${formatNumber(value, this.locale())} ${this.trend().unit ?? ''}`.trim();
  }
}
