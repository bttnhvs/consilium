import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  type OnInit,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { RehabExerciseDto, RehabPlanDto } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  LucideCheck,
  LucideChevronDown,
  LucideInfo,
  LucidePencil,
  LucidePlus,
  LucideRoute,
  LucideX,
} from '@lucide/angular';
import { LanguageService } from '../../core/i18n/language.service';
import { ConfirmDialogService } from '../../shared/ui/confirm-dialog/confirm-dialog.service';
import { DrawerService } from '../../shared/ui/drawer/drawer.service';
import { HuDatePipe } from '../../shared/ui/format/hu-date.pipe';
import { SourceLinkComponent } from '../../shared/ui/source-link/source-link.component';
import { EmptyStateComponent } from '../../shared/ui/states/empty-state.component';
import { ErrorStateComponent } from '../../shared/ui/states/error-state.component';
import { SkeletonComponent } from '../../shared/ui/states/skeleton.component';
import {
  ExerciseDrawerComponent,
  type ExerciseDrawerData,
} from './exercise-drawer.component';
import { PlanDrawerComponent } from './plan-drawer.component';
import { timesAfterTap, todayTotals, weekBars, weekNumber } from './rehab-view';
import { RehabStore } from './rehab.store';

/** docs/ux/05-screens.md, Rehabilitáció. The app suggests no exercise. */
@Component({
  selector: 'hh-rehab-page',
  imports: [
    RouterLink,
    TranslocoPipe,
    HuDatePipe,
    SourceLinkComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    SkeletonComponent,
    LucideCheck,
    LucideChevronDown,
    LucideInfo,
    LucidePencil,
    LucidePlus,
    LucideX,
  ],
  providers: [RehabStore, DrawerService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './rehab.page.html',
  styleUrl: './rehab.page.css',
})
export class RehabPage implements OnInit {
  protected readonly store = inject(RehabStore);
  private readonly drawer = inject(DrawerService);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly locale = inject(LanguageService).locale;

  protected readonly icon = LucideRoute;
  protected readonly skeleton = [{ height: 300 }, { height: 200 }];

  /** The running plan as the screen shows it. */
  protected readonly view = computed(() => {
    const data = this.store.data();
    if (!data?.current) return null;
    const { current: plan, today } = data;
    const weekday = new Intl.DateTimeFormat(
      this.locale() === 'en' ? 'en-GB' : 'hu-HU',
      { weekday: 'short', timeZone: 'UTC' },
    );
    return {
      plan,
      ...todayTotals(plan),
      weekNumber: weekNumber(plan.startedOn, today),
      bars: weekBars(plan).map((bar) => ({
        ...bar,
        label:
          bar.day === today
            ? null
            : weekday.format(new Date(`${bar.day}T12:00:00Z`)),
      })),
      exercises: plan.exercises.map((exercise) => ({
        ...exercise,
        ticks: Array.from({ length: exercise.timesPerDay }, (_, index) => ({
          n: index + 1,
          done: index < exercise.doneToday,
        })),
      })),
    };
  });

  ngOnInit(): void {
    void this.store.load('/rehab-plans');
  }

  protected tap({ id, doneToday }: RehabExerciseDto, n: number): void {
    const today = this.store.data()?.today;
    const times = timesAfterTap(doneToday, n);
    void this.store.change(
      (api) => api.put(`/rehab-exercises/${id}/log/${today}`, { times }),
      null,
    );
  }

  protected editPlan(plan: RehabPlanDto | null): void {
    this.drawer.open(PlanDrawerComponent, plan);
  }

  protected editExercise(planId: string, item: RehabExerciseDto | null): void {
    const data: ExerciseDrawerData = { planId, item };
    this.drawer.open(ExerciseDrawerComponent, data);
  }

  protected async close(id: string): Promise<void> {
    const confirmed = await this.confirm.ask({
      title: 'rehab.confirmClose.title',
      text: 'rehab.confirmClose.text',
      confirm: 'rehab.confirmClose.confirm',
    });
    if (confirmed) {
      await this.store.change(
        (api) => api.post(`/rehab-plans/${id}/close`, {}),
        'rehab.closedDone',
      );
    }
  }

  protected async remove(id: string): Promise<void> {
    const confirmed = await this.confirm.ask({
      title: 'rehab.confirmDelete.title',
      text: 'rehab.confirmDelete.text',
      confirm: 'rehab.confirmDelete.confirm',
    });
    if (confirmed) {
      await this.store.change(
        (api) => api.delete(`/rehab-plans/${id}`),
        'rehab.deleted',
      );
    }
  }
}
