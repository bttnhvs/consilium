import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';
import type { ConversationListItemDto } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideX } from '@lucide/angular';
import { ConsultStore } from '../consult.store';
import { ConversationListComponent } from './conversation-list.component';

export type HistoryAction =
  | { kind: 'open'; id: string }
  | { kind: 'remove'; item: ConversationListItemDto };

/** Previous conversations where there is no room for the side panel. */
@Component({
  selector: 'hh-history-drawer',
  imports: [TranslocoPipe, LucideX, ConversationListComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header>
      <h2 id="drawer-title">{{ 'consult.history.title' | transloco }}</h2>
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
      <div class="panel">
        <hh-conversation-list
          [status]="store.listStatus()"
          [items]="store.items()"
          [current]="store.conversationId()"
          (opened)="ref.close({ kind: 'open', id: $event })"
          (removed)="ref.close({ kind: 'remove', item: $event })"
          (retry)="store.loadList()"
        />
      </div>
    </div>
  `,
  styleUrl: '../../../shared/ui/drawer/drawer.css',
})
export class HistoryDrawerComponent {
  protected readonly store = inject(ConsultStore);
  protected readonly ref =
    inject<MatDialogRef<HistoryDrawerComponent, HistoryAction>>(MatDialogRef);
}
