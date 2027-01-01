import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  type OnInit,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { localToday } from '../../core/dates';
import { DateBlockComponent } from '../reminders/date-block.component';
import { dueMessage } from '../reminders/due';
import { RemindersStore } from '../reminders/reminders.store';

const SHOWN = 3;

/** The next reminders; silent when they cannot be loaded. */
@Component({
  selector: 'hh-upcoming',
  imports: [RouterLink, TranslocoPipe, DateBlockComponent],
  providers: [RemindersStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (items(); as list) {
      <section class="panel panel-pad" aria-labelledby="upcoming-title">
        <div class="section-head">
          <h2 class="section-title" id="upcoming-title">
            {{ 'dashboard.reminders.title' | transloco }}
          </h2>
          <a class="link small" routerLink="/reminders">{{
            'dashboard.reminders.all' | transloco
          }}</a>
        </div>
        @if (list.length) {
          <ul class="plain-list rows">
            @for (item of list; track item.id) {
              <li>
                <hh-date-block [date]="item.dueOn" />
                <span class="text">
                  <b>{{ item.title }}</b>
                  <span
                    class="small"
                    [class.late]="item.due.late"
                    [class.muted]="!item.due.late"
                    >{{ item.due.key | transloco: { n: item.due.n } }}</span
                  >
                </span>
              </li>
            }
          </ul>
        } @else {
          <p class="small muted">
            {{ 'dashboard.reminders.empty' | transloco }}
          </p>
        }
      </section>
    }
  `,
  styles: `
    ul {
      margin-top: 8px;
    }
    li {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 0;
    }
    .text {
      display: grid;
      min-width: 0;
      overflow-wrap: anywhere;
    }
    .late {
      color: var(--hh-warn);
      font-weight: var(--hh-weight-semibold);
    }
  `,
})
export class UpcomingComponent implements OnInit {
  private readonly store = inject(RemindersStore);
  private readonly today = localToday();

  protected readonly items = computed(
    () =>
      this.store
        .data()
        ?.open.slice(0, SHOWN)
        .map((item) => ({
          ...item,
          due: dueMessage(item.dueOn, this.today),
        })) ?? null,
  );

  ngOnInit(): void {
    void this.store.load('/reminders');
  }
}
