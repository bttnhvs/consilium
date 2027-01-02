import { currentTime, localToday } from '../../core/dates';
import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  type OnInit,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  isDailyKind,
  KIND_METRIC,
  type MeasurementKind,
  measurementKinds,
  type MeasurementPeriod,
  measurementPeriods,
  type ReadingDto,
} from '@consilium/shared';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import {
  LucidePencil,
  LucidePlus,
  LucideRefreshCw,
  LucideSmartphone,
  LucideUpload,
} from '@lucide/angular';
import { LanguageService } from '../../core/i18n/language.service';
import { ConfirmDialogService } from '../../shared/ui/confirm-dialog/confirm-dialog.service';
import { WhenPipe } from '../../shared/ui/format/when.pipe';
import { ErrorStateComponent } from '../../shared/ui/states/error-state.component';
import { SkeletonComponent } from '../../shared/ui/states/skeleton.component';
import { formatNumber } from '../../shared/ui/format/hu-date.pipe';
import { DailyChartComponent } from '../../shared/ui/trend-chart/daily-chart.component';
import { SeriesChartComponent } from '../../shared/ui/trend-chart/series-chart.component';
import { PhoneDeniedComponent } from '../devices/components/phone-denied.component';
import { PhoneSync } from '../devices/phone-sync.service';
import { ReadingListComponent } from './components/reading-list.component';
import { MeasurementStatsComponent } from './components/stats.component';
import { VeryHighNoticeComponent } from './components/very-high-notice.component';
import { MeasurementDialogs } from './measurement-dialogs.service';
import {
  chartSeries,
  dailyBars,
  KIND_VIEW,
  mainText,
  PRESSURE_REFERENCES,
  unitKey,
} from './measurement-view';
import { MeasurementsStore } from './measurements.store';

const SHOWN = 8;
const MORE = 20;
const DAY_MS = 86_400_000;
/** What a grid line may be worth: minutes of sleep, and steps. */
const AXIS_STEPS = {
  sleep: [30, 60, 120, 240, 480],
  steps: [100, 500, 1000, 2000, 4000, 5000, 10_000, 20_000],
};

/** docs/ux/05-screens.md, screen 5. Kind and period are in the URL. */
@Component({
  selector: 'hh-measurements-page',
  imports: [
    RouterLink,
    TranslocoPipe,
    WhenPipe,
    DailyChartComponent,
    ErrorStateComponent,
    MeasurementStatsComponent,
    PhoneDeniedComponent,
    ReadingListComponent,
    SeriesChartComponent,
    SkeletonComponent,
    VeryHighNoticeComponent,
    LucidePencil,
    LucidePlus,
    LucideRefreshCw,
    LucideSmartphone,
    LucideUpload,
  ],
  providers: [MeasurementsStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './measurements.page.html',
  styleUrls: ['./measurements.page.css', './segmented.css'],
})
export class MeasurementsPage implements OnInit {
  /** Query parameters (withComponentInputBinding). */
  readonly kind = input<string>();
  readonly days = input<string>();

  protected readonly store = inject(MeasurementsStore);
  protected readonly phone = inject(PhoneSync);
  private readonly dialogs = inject(MeasurementDialogs);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly router = inject(Router);
  private readonly transloco = inject(TranslocoService);
  private readonly locale = inject(LanguageService).locale;

  protected readonly kinds = measurementKinds;
  protected readonly periods = measurementPeriods;
  protected readonly skeleton = [{ height: 44 }, { height: 400 }];

  protected readonly query = computed(() => ({
    kind: measurementKinds.find((k) => k === this.kind()) ?? 'weight',
    days: measurementPeriods.find((d) => String(d) === this.days()) ?? 30,
  }));

  private readonly shownCount = signal(SHOWN);
  protected readonly shown = computed(
    () => this.store.data()?.readings.slice(0, this.shownCount()) ?? [],
  );
  protected readonly hidden = computed(
    () => (this.store.data()?.readings.length ?? 0) - this.shown().length,
  );

  protected readonly chart = computed(() => {
    const data = this.store.data();
    const latest = data?.readings[0];
    if (!data || !latest || isDailyKind(data.kind)) return null;
    this.locale();
    const kindName: string = this.transloco.translate(
      `measurements.kind.${data.kind}`,
    );
    const unit: string = this.transloco.translate(unitKey(data.kind) ?? '');
    const now = currentTime().getTime();
    return {
      unit,
      series: chartSeries(data).map((series) => ({
        ...series,
        name: this.transloco.translate<string>(
          `measurements.series.${series.name}`,
        ),
      })),
      minSpan: KIND_VIEW[data.kind].minSpan,
      references: data.kind === 'blood_pressure' ? PRESSURE_REFERENCES : [],
      from: now - data.days * DAY_MS,
      to: now,
      aria: this.transloco.translate<string>('measurements.chartAria', {
        kind: kindName,
        days: data.days,
        count: data.readings.length,
        average: mainText(data.kind, data.stats?.average ?? {}, this.locale()),
        latest: mainText(data.kind, latest.values, this.locale()),
        unit,
      }),
    };
  });

  /** Sleep and steps: whole days as bars. */
  protected readonly daily = computed(() => {
    const data = this.store.data();
    const last = data?.daily.at(-1);
    if (!data || !last || !isDailyKind(data.kind)) return null;
    const { kind } = data;
    const locale = this.locale();
    const say = (key: string, params?: Record<string, unknown>) =>
      this.transloco.translate<string>(`measurements.${key}`, params);
    const number = (value: number) => formatNumber(value, locale);
    const clock = (value: number) =>
      `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}`;
    const value = (n: number) =>
      kind === 'sleep'
        ? mainText(kind, { sleep_minutes: n }, locale)
        : `${number(n)} ${say('unit.steps')}`;
    return {
      unit: say(kind === 'sleep' ? 'daily.hours' : 'unit.steps'),
      color: KIND_VIEW[kind].color,
      bars: dailyBars(data, localToday()),
      steps: AXIS_STEPS[kind],
      texts: {
        daily: say('daily.each'),
        average: say('series.weekly'),
        soFar: say('daily.soFar'),
        value,
        label: kind === 'sleep' ? clock : number,
        tick: kind === 'sleep' ? (n: number) => number(n / 60) : number,
      },
      withAverage: data.days > 7,
      note: `measurements.daily.note.${kind}`,
      aria: say('daily.chartAria', {
        kind: say(`kind.${kind}`),
        days: data.days,
        count: data.daily.length,
        average: data.stats
          ? value(data.stats.average[KIND_METRIC[kind]] ?? 0)
          : '–',
        latest: value(last.value),
      }),
    };
  });

  private readonly chips = viewChild<ElementRef<HTMLElement>>('chips');

  constructor() {
    // On a phone the row is wider than the screen: show the chosen one.
    afterRenderEffect(() => {
      this.query();
      const row = this.chips()?.nativeElement;
      const chip = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (!row || !chip) return;
      row.scrollLeft =
        chip.offsetLeft -
        row.offsetLeft -
        (row.clientWidth - chip.offsetWidth) / 2;
    });
    effect(() => {
      // Zero before the first sync: the first load is in ngOnInit.
      if (this.phone.finished()) untracked(() => this.reload());
    });
  }

  ngOnInit(): void {
    this.store.load(this.query);
  }

  protected choose(
    kind: MeasurementKind,
    days: MeasurementPeriod = this.query().days,
  ): void {
    this.shownCount.set(SHOWN);
    void this.router.navigate(['/measurements'], {
      queryParams: { kind, days },
      replaceUrl: true,
    });
  }

  protected more(): void {
    this.shownCount.update((n) => n + MORE);
  }

  protected reload(): void {
    this.store.load(this.query());
  }

  protected async add(): Promise<void> {
    const { kind } = this.query();
    const saved = await this.dialogs.addReading(
      this.store.data()?.hasAny ? kind : 'blood_pressure',
    );
    if (!saved) return;
    // Body fat is typed with the weight: stay where the user was.
    if (saved === kind || (saved === 'weight' && kind === 'body_fat')) {
      this.reload();
    } else this.choose(saved);
  }

  protected async importFile(): Promise<void> {
    if (await this.dialogs.importFile()) this.reload();
  }

  protected async remove(reading: ReadingDto): Promise<void> {
    const several = Object.keys(reading.values).length > 1;
    const confirmed = await this.confirm.ask({
      title: 'measurements.delete.title',
      text: several
        ? 'measurements.delete.textAll'
        : 'measurements.delete.text',
      confirm: 'measurements.delete.confirm',
    });
    if (confirmed && (await this.store.remove(reading.id))) this.reload();
  }
}
