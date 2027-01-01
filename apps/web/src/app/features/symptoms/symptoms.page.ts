import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  type OnInit,
  signal,
} from '@angular/core';
import type { SymptomDto } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideNotebookPen, LucidePencil, LucideX } from '@lucide/angular';
import { daysBetween, localToday } from '../../core/dates';
import { ConfirmDialogService } from '../../shared/ui/confirm-dialog/confirm-dialog.service';
import { DrawerService } from '../../shared/ui/drawer/drawer.service';
import { HuDatePipe } from '../../shared/ui/format/hu-date.pipe';
import { EmptyStateComponent } from '../../shared/ui/states/empty-state.component';
import { ErrorStateComponent } from '../../shared/ui/states/error-state.component';
import { SkeletonComponent } from '../../shared/ui/states/skeleton.component';
import { SeverityTagComponent } from './severity-tag.component';
import { SymptomDrawerComponent } from './symptom-drawer.component';
import { SymptomFormComponent } from './symptom-form.component';
import { groupByDay, tagCounts } from './symptom-view';
import { SymptomsStore } from './symptoms.store';

/** docs/ux/05-screens.md, Tünetnapló. */
@Component({
  selector: 'hh-symptoms-page',
  imports: [
    TranslocoPipe,
    HuDatePipe,
    EmptyStateComponent,
    ErrorStateComponent,
    SkeletonComponent,
    SeverityTagComponent,
    SymptomFormComponent,
    LucidePencil,
    LucideX,
  ],
  providers: [SymptomsStore, DrawerService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './symptoms.page.html',
  styleUrl: './symptoms.page.css',
})
export class SymptomsPage implements OnInit {
  protected readonly store = inject(SymptomsStore);
  private readonly drawer = inject(DrawerService);
  private readonly confirm = inject(ConfirmDialogService);

  private readonly today = localToday();
  protected readonly icon = LucideNotebookPen;
  protected readonly skeleton = [{ height: 44 }, { height: 260 }];
  private readonly picked = signal<string | null>(null);

  private readonly items = computed(() => this.store.data()?.items ?? []);
  protected readonly total = computed(() => this.items().length);
  protected readonly tags = computed(() => tagCounts(this.items()));
  /** A tag whose last entry was deleted no longer filters. */
  protected readonly tag = computed(
    () => this.tags().find(({ tag }) => tag === this.picked())?.tag ?? null,
  );
  protected readonly days = computed(() =>
    groupByDay(this.items(), this.tag()).map((day) => {
      const ago = daysBetween(day.date, this.today);
      const nameKey =
        ago === 0 ? 'symptoms.today' : ago === 1 ? 'symptoms.yesterday' : null;
      return { ...day, nameKey };
    }),
  );

  ngOnInit(): void {
    void this.store.load('/symptoms');
  }

  protected pick(tag: string | null): void {
    this.picked.set(tag);
  }

  protected edit(item: SymptomDto): void {
    this.drawer.open(SymptomDrawerComponent, item);
  }

  protected async remove({ id }: SymptomDto): Promise<void> {
    const confirmed = await this.confirm.ask({
      title: 'symptoms.confirmDelete.title',
      text: 'symptoms.confirmDelete.text',
      confirm: 'symptoms.confirmDelete.confirm',
    });
    if (confirmed) {
      await this.store.change(
        (api) => api.delete(`/symptoms/${id}`),
        'symptoms.deleted',
      );
    }
  }
}
