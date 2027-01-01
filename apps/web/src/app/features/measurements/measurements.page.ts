import { currentTime } from '../../core/dates';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  type OnInit,
  signal,
  untracked,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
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
import { SeriesChartComponent } from '../../shared/ui/trend-chart/series-chart.component';
import { PhoneDeniedComponent } from '../devices/components/phone-denied.component';
import { PhoneSync } from '../devices/phone-sync.service';
import { ReadingListComponent } from './components/reading-list.component';
import { MeasurementStatsComponent } from './components/stats.component';
import { VeryHighNoticeComponent } from './components/very-high-notice.component';
import { MeasurementDialogs } from './measurement-dialogs.service';
import {
  chartSeries,
  KIND_VIEW,
  mainText,
  PRESSURE_REFERENCES,
} from './measurement-view';
import { MeasurementsStore } from './measurements.store';

const SHOWN = 8;
const MORE = 20;
const DAY_MS = 86_400_000;

/** docs/ux/05-screens.md, screen 5. Kind and period are in the URL. */
@Component({
  selector: 'hh-measurements-page',
  imports: [
    RouterLink,
    TranslocoPipe,
    WhenPipe,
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
    if (!data || !latest) return null;
    this.locale();
    const kindName: string = this.transloco.translate(
      `measurements.kind.${data.kind}`,
    );
    const unit: string = this.transloco.translate(
      `measurements.unit.${KIND_METRIC[data.kind]}`,
    );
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

  constructor() {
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
