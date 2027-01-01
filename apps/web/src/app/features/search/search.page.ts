import { currentTime } from '../../core/dates';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  type OnInit,
} from '@angular/core';
import { type Params, Router, RouterLink } from '@angular/router';
import { specialtySchema } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideInfo, LucideSearch } from '@lucide/angular';
import type { FilterGroup } from '../../core/documents/document-labels';
import { SearchFieldComponent } from '../../shared/ui/search-field/search-field.component';
import { EmptyStateComponent } from '../../shared/ui/states/empty-state.component';
import { ErrorStateComponent } from '../../shared/ui/states/error-state.component';
import { SkeletonComponent } from '../../shared/ui/states/skeleton.component';
import { SearchHitComponent } from './search-hit.component';
import {
  groupChips,
  inGroup,
  parseGroup,
  parsePeriod,
  parseSpecialty,
  PERIODS,
  sameQuery,
  toSearchQuery,
} from './search-params';
import { SearchStore } from './search.store';

/**
 * docs/ux/05-screens.md, screen 8: find the right page by a word or by
 * describing it. The query and the filters live in the URL.
 */
@Component({
  selector: 'hh-search-page',
  imports: [
    RouterLink,
    TranslocoPipe,
    SearchFieldComponent,
    SearchHitComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    SkeletonComponent,
    LucideInfo,
    LucideSearch,
  ],
  providers: [SearchStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './search.page.html',
  styleUrl: './search.page.css',
})
export class SearchPage implements OnInit {
  /** Query parameters (withComponentInputBinding). */
  readonly q = input<string>();
  readonly type = input<string>();
  readonly specialty = input<string>();
  readonly period = input<string>();

  protected readonly store = inject(SearchStore);
  private readonly router = inject(Router);

  protected readonly examples = ['word', 'question', 'symptom'];
  protected readonly specialties = specialtySchema.options;
  protected readonly periods = PERIODS;
  protected readonly searchIcon = LucideSearch;
  protected readonly skeleton = [
    { height: 104 },
    { height: 104 },
    { height: 104 },
  ];

  protected readonly group = computed(() => parseGroup(this.type()));
  protected readonly selectedSpecialty = computed(() =>
    parseSpecialty(this.specialty()),
  );
  protected readonly selectedPeriod = computed(() =>
    parsePeriod(this.period()),
  );
  protected readonly query = computed(
    () =>
      toSearchQuery(
        this.q(),
        this.selectedSpecialty(),
        this.selectedPeriod(),
        currentTime(),
      ),
    { equal: sameQuery },
  );
  protected readonly filtered = computed(
    () =>
      this.group() !== 'all' ||
      this.selectedSpecialty() !== null ||
      this.selectedPeriod() !== null,
  );

  /** The type filter works on the loaded hits, so it needs no new search. */
  protected readonly hits = computed(() =>
    inGroup(this.store.result()?.items ?? [], this.group()),
  );
  protected readonly chips = computed(() =>
    groupChips(this.store.result()?.items ?? [], this.group()),
  );

  ngOnInit(): void {
    this.store.search(this.query);
    void this.store.checkDocuments();
  }

  protected retry(): void {
    this.store.search(this.query());
  }

  protected searchFor(q: string): void {
    this.setParams({ q: q || null });
  }

  protected setGroup(group: FilterGroup): void {
    this.setParams({ type: group === 'all' ? null : group });
  }

  protected setSelect(name: 'specialty' | 'period', event: Event): void {
    const { value } = event.target as HTMLSelectElement;
    this.setParams({ [name]: value || null });
  }

  protected clearFilters(): void {
    this.setParams({ type: null, specialty: null, period: null });
  }

  /** Replaces the history entry: Back leaves the search, not one letter. */
  private setParams(queryParams: Params): void {
    void this.router.navigate(['/search'], {
      queryParams,
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
}
