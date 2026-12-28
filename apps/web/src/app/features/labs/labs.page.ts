import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  type OnInit,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { LabAnalyteDto } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  LucideArrowDown,
  LucideArrowUp,
  LucideTestTube,
} from '@lucide/angular';
import { LanguageService } from '../../core/i18n/language.service';
import { HuNumberPipe } from '../../shared/ui/format/hu-date.pipe';
import { RangeBarComponent } from '../../shared/ui/range-bar/range-bar.component';
import { EmptyStateComponent } from '../../shared/ui/states/empty-state.component';
import { ErrorStateComponent } from '../../shared/ui/states/error-state.component';
import { SkeletonComponent } from '../../shared/ui/states/skeleton.component';
import { AnalyteTrendComponent } from './analyte-trend.component';
import { LabsStore } from './labs.store';
import { isOutside } from './trend-view';

/**
 * docs/ux/05-screens.md, screen 6: every lab value over time against its
 * reference range, across laboratories. The chosen analyte is in the URL.
 */
@Component({
  selector: 'hh-labs-page',
  imports: [
    RouterLink,
    TranslocoPipe,
    HuNumberPipe,
    AnalyteTrendComponent,
    RangeBarComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    SkeletonComponent,
    LucideArrowDown,
    LucideArrowUp,
  ],
  providers: [LabsStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './labs.page.html',
  styleUrl: './labs.page.css',
})
export class LabsPage implements OnInit {
  /** Query parameter (withComponentInputBinding). */
  readonly analyte = input<string>();

  protected readonly store = inject(LabsStore);
  private readonly router = inject(Router);
  private readonly locale = inject(LanguageService).locale;

  protected readonly icon = LucideTestTube;
  protected readonly skeleton = [{ height: 44 }, { height: 420 }];

  protected readonly items = computed(() =>
    (this.store.analytes()?.items ?? []).map((item) => ({
      ...item,
      label: item.name[this.locale()],
      outside: isOutside(item.latest.flag),
      hasRange: item.latest.refLow !== null || item.latest.refHigh !== null,
    })),
  );
  /** From the URL; an unknown or missing key means the first one. */
  protected readonly selected = computed(
    () =>
      (
        this.items().find((item) => item.key === this.analyte()) ??
        this.items()[0]
      )?.key ?? null,
  );

  ngOnInit(): void {
    void this.store.load();
    this.store.loadTrend(this.selected);
  }

  protected select({ key }: Pick<LabAnalyteDto, 'key'>): void {
    void this.router.navigate(['/labs'], {
      queryParams: { analyte: key },
      replaceUrl: true,
    });
  }

  protected retryTrend(): void {
    this.store.loadTrend(this.selected());
  }
}
