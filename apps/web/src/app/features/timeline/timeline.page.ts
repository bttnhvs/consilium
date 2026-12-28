import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  type OnInit,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { Specialty } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  LucideChartNoAxesGantt,
  LucideChevronRight,
  LucidePencil,
  LucideTriangleExclamationPoint,
} from '@lucide/angular';
import { specialtyColor } from '../../core/documents/document-labels';
import { HuDatePipe } from '../../shared/ui/format/hu-date.pipe';
import { EmptyStateComponent } from '../../shared/ui/states/empty-state.component';
import { ErrorStateComponent } from '../../shared/ui/states/error-state.component';
import { SkeletonComponent } from '../../shared/ui/states/skeleton.component';
import {
  groupTimeline,
  parseSpecialty,
  specialtyChips,
  specialtyOf,
} from './timeline-view';
import { TimelineStore } from './timeline.store';

/** docs/ux/05-screens.md, screen 9: what happened when. */
@Component({
  selector: 'hh-timeline-page',
  imports: [
    RouterLink,
    TranslocoPipe,
    HuDatePipe,
    EmptyStateComponent,
    ErrorStateComponent,
    SkeletonComponent,
    LucideChevronRight,
    LucidePencil,
    LucideTriangleExclamationPoint,
  ],
  providers: [TimelineStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './timeline.page.html',
  styleUrl: './timeline.page.css',
})
export class TimelinePage implements OnInit {
  /** Query parameter (withComponentInputBinding). */
  readonly specialty = input<string>();

  protected readonly store = inject(TimelineStore);
  private readonly router = inject(Router);

  protected readonly icon = LucideChartNoAxesGantt;
  protected readonly color = specialtyColor;
  protected readonly specialtyOf = specialtyOf;
  protected readonly skeleton = [
    { height: 28, width: '30%' },
    { height: 110 },
    { height: 110 },
    { height: 110 },
  ];

  protected readonly selected = computed(() =>
    parseSpecialty(this.specialty()),
  );
  protected readonly chips = computed(() =>
    specialtyChips(this.store.items(), this.selected()),
  );
  protected readonly view = computed(() =>
    groupTimeline(this.store.items(), this.selected()),
  );

  ngOnInit(): void {
    void this.store.load();
  }

  protected select(specialty: Specialty | null): void {
    void this.router.navigate(['/timeline'], {
      queryParams: { specialty },
      replaceUrl: true,
    });
  }
}
