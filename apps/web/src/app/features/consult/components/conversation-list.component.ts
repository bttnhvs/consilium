import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  output,
} from '@angular/core';
import type { ConversationListItemDto } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideX } from '@lucide/angular';
import { AgentsService } from '../../../core/agents/agents.service';
import { HuDatePipe } from '../../../shared/ui/format/hu-date.pipe';

@Component({
  selector: 'hh-conversation-list',
  imports: [TranslocoPipe, HuDatePipe, LucideX],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (status() === 'error') {
      <p class="note">
        {{ 'consult.history.error' | transloco }}
        <button class="link" type="button" (click)="retry.emit()">
          {{ 'states.retry' | transloco }}
        </button>
      </p>
    } @else if (status() === 'loading') {
      <p class="note">{{ 'states.loading' | transloco }}</p>
    } @else {
      <ul class="rows">
        @for (item of items(); track item.id) {
          <li [class.on]="item.id === current()">
            <button
              class="open"
              type="button"
              [attr.aria-current]="item.id === current() ? 'true' : null"
              (click)="opened.emit(item.id)"
            >
              <b>{{ item.title }}</b>
              <span class="date"
                >{{
                  item.mode === 'consilium'
                    ? ('consult.who.consilium' | transloco)
                    : agents.find(item.specialistId)?.name
                }}, {{ item.updatedAt | huDate }}</span
              >
            </button>
            <button
              class="icon-btn"
              type="button"
              [attr.aria-label]="
                'consult.history.delete' | transloco: { title: item.title }
              "
              (click)="removed.emit(item)"
            >
              <svg lucideX aria-hidden="true"></svg>
            </button>
          </li>
        } @empty {
          <li class="note">{{ 'consult.history.empty' | transloco }}</li>
        }
      </ul>
    }
  `,
  styles: `
    ul {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li:not(.note) {
      display: flex;
      align-items: center;
      padding-right: 6px;
    }
    .on {
      background: var(--hh-accent-soft);
    }
    .open {
      display: grid;
      flex: 1;
      gap: 2px;
      min-width: 0;
      min-height: 56px;
      padding: 10px 8px 10px 16px;
      border: 0;
      background: none;
      text-align: left;
      font-size: var(--hh-text-sm);
      overflow-wrap: anywhere;
    }
    .open:hover {
      background: var(--hh-surface-2);
    }
    .date {
      color: var(--hh-ink-3);
      font-size: var(--hh-text-xs);
    }
    .note {
      padding: 4px 16px 16px;
      color: var(--hh-ink-2);
      font-size: var(--hh-text-sm);
    }
  `,
})
export class ConversationListComponent {
  protected readonly agents = inject(AgentsService);

  readonly status = input.required<'loading' | 'ready' | 'error'>();
  readonly items = input.required<ConversationListItemDto[]>();
  readonly current = input<string | null>(null);
  readonly opened = output<string>();
  readonly removed = output<ConversationListItemDto>();
  readonly retry = output();
}
