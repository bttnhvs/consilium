import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { RouterLink } from '@angular/router';
import {
  type MeasurementCitationDto,
  measurementPeriods,
  type MeasurementSeriesDto,
} from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideX } from '@lucide/angular';
import { HuDatePipe } from '../../../shared/ui/format/hu-date.pipe';
import { ErrorStateComponent } from '../../../shared/ui/states/error-state.component';
import { SkeletonComponent } from '../../../shared/ui/states/skeleton.component';
import { ReadingListComponent } from '../../measurements/components/reading-list.component';
import { MeasurementStatsComponent } from '../../measurements/components/stats.component';
import { MeasurementsApi } from '../../measurements/measurements.api';

/** The source panel of home measurements: what the specialist worked from. */
@Component({
  selector: 'hh-series-drawer',
  imports: [
    RouterLink,
    TranslocoPipe,
    HuDatePipe,
    ErrorStateComponent,
    SkeletonComponent,
    ReadingListComponent,
    MeasurementStatsComponent,
    LucideX,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header>
      <h2 id="drawer-title">{{ 'consult.source.series' | transloco }}</h2>
      <button
        class="icon-btn"
        type="button"
        cdkFocusInitial
        [attr.aria-label]="'shell.close' | transloco"
        (click)="ref.close()"
      >
        <svg lucideX aria-hidden="true"></svg>
      </button>
    </header>
    <div class="body">
      <p class="meta">
        {{ 'measurements.kind.' + source.kind | transloco }},
        {{ source.from | huDate }} – {{ source.to | huDate }}
      </p>
      @if (failed()) {
        <hh-error-state
          [heading]="'measurements.error.title' | transloco"
          [text]="'measurements.error.text' | transloco"
          (retry)="load()"
        />
      } @else if (data(); as data) {
        @if (data.stats; as stats) {
          <div class="panel stats">
            <hh-measurement-stats [kind]="source.kind" [stats]="stats" />
          </div>
          <p class="meta">{{ 'consult.source.seriesNote' | transloco }}</p>
          <hh-reading-list [kind]="source.kind" [readings]="data.readings" />
        } @else {
          <p>{{ 'consult.source.seriesDeleted' | transloco }}</p>
        }
      } @else {
        <hh-skeleton [blocks]="skeleton" />
      }
    </div>
    <footer>
      <span>{{ 'consult.source.calculated' | transloco }}</span>
      <a
        class="btn btn-secondary btn-sm"
        routerLink="/measurements"
        [queryParams]="chart()"
        (click)="ref.close()"
        >{{ 'consult.source.chart' | transloco }}</a
      >
    </footer>
  `,
  styleUrl: '../../../shared/ui/drawer/drawer.css',
  styles: `
    :host {
      grid-template-rows: auto minmax(0, 1fr) auto;
    }
    .meta {
      margin: 0 0 8px;
      color: var(--hh-ink-2);
      font-size: var(--hh-text-sm);
    }
    .stats {
      margin: 0 0 16px;
      padding: 14px 16px;
    }
    footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 16px;
      border-top: 1px solid var(--hh-line);
      color: var(--hh-ink-3);
      font-size: var(--hh-text-sm);
    }
    footer .btn {
      flex: none;
    }
  `,
})
export class SeriesDrawerComponent {
  protected readonly source = inject<MeasurementCitationDto>(MAT_DIALOG_DATA);
  protected readonly ref = inject(MatDialogRef);
  private readonly api = inject(MeasurementsApi);

  protected readonly data = signal<MeasurementSeriesDto | null>(null);
  protected readonly failed = signal(false);
  protected readonly skeleton = [{ height: 72 }, { height: 320 }];
  /** The shortest period of the chart that covers the cited one. */
  protected readonly chart = computed(() => ({
    kind: this.source.kind,
    days: measurementPeriods.find((days) => days >= this.source.days) ?? 90,
  }));

  constructor() {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.failed.set(false);
    this.data.set(null);
    const { kind, from, to } = this.source;
    try {
      this.data.set(await this.api.series({ kind, from, to }));
    } catch {
      this.failed.set(true);
    }
  }
}
