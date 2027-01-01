import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import type { ReminderDto } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideCheck, LucidePencil } from '@lucide/angular';
import { HuDatePipe } from '../../shared/ui/format/hu-date.pipe';
import { DateBlockComponent } from './date-block.component';
import { dueMessage } from './due';

@Component({
  selector: 'hh-reminder-row',
  imports: [
    TranslocoPipe,
    HuDatePipe,
    DateBlockComponent,
    LucideCheck,
    LucidePencil,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <hh-date-block [date]="item().dueOn" />
    <div class="main">
      <b>{{ item().title }}</b>
      @if (item().note; as note) {
        <span class="small muted">{{ note }}</span>
      }
      <span class="meta">
        @if (item().doneOn; as doneOn) {
          <span class="tag tag-ok">{{
            'reminders.doneOn' | transloco: { date: (doneOn | huDate) }
          }}</span>
        } @else {
          <span
            class="tag"
            [class.tag-warn]="due().late"
            [class.tag-neutral]="!due().late"
            >{{ due().key | transloco: { n: due().n } }}</span
          >
        }
        <span>{{ 'reminders.kind.' + item().kind | transloco }}</span>
        @if (item().repeatMonths) {
          <span>{{
            'reminders.repeat.' + item().repeatMonths | transloco
          }}</span>
        }
      </span>
    </div>
    <div class="side">
      @if (!item().doneOn) {
        <button
          class="btn btn-secondary btn-sm"
          type="button"
          [disabled]="busy()"
          [attr.aria-label]="
            'reminders.doneFor' | transloco: { title: item().title }
          "
          (click)="done.emit()"
        >
          <svg lucideCheck [size]="16" aria-hidden="true"></svg>
          {{ 'reminders.done' | transloco }}
        </button>
      }
      <button
        class="icon-btn"
        type="button"
        [attr.aria-label]="
          'reminders.edit' | transloco: { title: item().title }
        "
        (click)="edit.emit()"
      >
        <svg lucidePencil aria-hidden="true"></svg>
      </button>
    </div>
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      align-items: center;
      gap: 10px 12px;
      width: 100%;
      padding: 14px 16px;
    }
    .main {
      display: grid;
      gap: 2px;
      overflow-wrap: anywhere;
    }
    .meta {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px 12px;
      color: var(--hh-ink-3);
      font-size: var(--hh-text-sm);
    }
    .side {
      display: flex;
      grid-column: 2;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    @container app (min-width: 900px) {
      :host {
        grid-template-columns: auto minmax(0, 1fr) auto;
      }
      .side {
        grid-column: auto;
      }
    }
  `,
})
export class ReminderRowComponent {
  readonly item = input.required<ReminderDto>();
  readonly today = input.required<string>();
  readonly busy = input(false);
  readonly done = output();
  readonly edit = output();

  protected readonly due = computed(() =>
    dueMessage(this.item().dueOn, this.today()),
  );
}
