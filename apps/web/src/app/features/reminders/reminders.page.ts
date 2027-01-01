import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  type OnInit,
} from '@angular/core';
import type {
  ReminderCreate,
  ReminderDto,
  ReminderSuggestionDto,
} from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  LucideChevronDown,
  LucideClock,
  LucideFileText,
  LucideInfo,
  LucidePlus,
} from '@lucide/angular';
import { localToday } from '../../core/dates';
import { DrawerService } from '../../shared/ui/drawer/drawer.service';
import { HuDatePipe } from '../../shared/ui/format/hu-date.pipe';
import { SourceLinkComponent } from '../../shared/ui/source-link/source-link.component';
import { EmptyStateComponent } from '../../shared/ui/states/empty-state.component';
import { ErrorStateComponent } from '../../shared/ui/states/error-state.component';
import { SkeletonComponent } from '../../shared/ui/states/skeleton.component';
import { groupOpen } from './due';
import { ReminderDrawerComponent } from './reminder-drawer.component';
import { ReminderRowComponent } from './reminder-row.component';
import { RemindersStore } from './reminders.store';

/** docs/ux/05-screens.md, Emlékeztetők: in the app only, no notification. */
@Component({
  selector: 'hh-reminders-page',
  imports: [
    TranslocoPipe,
    HuDatePipe,
    SourceLinkComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    SkeletonComponent,
    ReminderRowComponent,
    LucideChevronDown,
    LucideFileText,
    LucideInfo,
    LucidePlus,
  ],
  providers: [RemindersStore, DrawerService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reminders.page.html',
  styleUrl: '../../shared/ui/forms/suggest.css',
})
export class RemindersPage implements OnInit {
  protected readonly store = inject(RemindersStore);
  private readonly drawer = inject(DrawerService);

  protected readonly today = localToday();
  protected readonly icon = LucideClock;
  protected readonly skeleton = [{ height: 90 }, { height: 90 }];
  protected readonly groups = computed(() => {
    const { soon, later } = groupOpen(
      this.store.data()?.open ?? [],
      this.today,
    );
    return [
      { id: 'soon', items: soon },
      { id: 'later', items: later },
    ].filter(({ items }) => items.length > 0);
  });

  ngOnInit(): void {
    void this.store.load('/reminders');
  }

  protected edit(item: ReminderDto | null): void {
    this.drawer.open(ReminderDrawerComponent, item);
  }

  protected complete({ id, repeatMonths }: ReminderDto): void {
    void this.store.change(
      (api) => api.post(`/reminders/${id}/done`, { doneOn: this.today }),
      repeatMonths ? 'reminders.completedNext' : 'reminders.completed',
    );
  }

  protected accept(suggestion: ReminderSuggestionDto): void {
    const reminder: ReminderCreate = {
      kind: 'checkup',
      title: suggestion.title,
      note: null,
      dueOn: suggestion.dueOn,
      repeatMonths: 0,
      sourceDocumentId: suggestion.documentId,
      suggestionKey: suggestion.key,
    };
    void this.store.change(
      (api) => api.post('/reminders', reminder),
      'reminders.suggestion.accepted',
    );
  }

  protected refuse({ key }: ReminderSuggestionDto): void {
    void this.store.change(
      (api) => api.post('/reminders/suggestions/dismiss', { key }),
      'reminders.suggestion.refused',
    );
  }
}
