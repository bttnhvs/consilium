import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';
import { TranslocoPipe } from '@jsverse/transloco';

/** Deleting removes the file, pages and extracted data for good. */
@Component({
  selector: 'hh-confirm-delete-dialog',
  imports: [TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="confirm">
      <h2 id="delete-title">{{ 'documents.delete.title' | transloco }}</h2>
      <p>{{ 'documents.delete.text' | transloco }}</p>
      <div class="actions">
        <button
          class="btn btn-secondary"
          type="button"
          cdkFocusInitial
          (click)="ref.close(false)"
        >
          {{ 'documents.delete.cancel' | transloco }}
        </button>
        <button class="btn btn-danger" type="button" (click)="ref.close(true)">
          {{ 'documents.delete.confirm' | transloco }}
        </button>
      </div>
    </div>
  `,
  styles: `
    .confirm {
      display: grid;
      gap: 12px;
      padding: 24px;
      max-width: 440px;
      color: var(--hh-ink);
    }
    h2 {
      font-size: var(--hh-text-lg);
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 8px;
    }
    .btn-danger {
      background: var(--hh-critical);
      color: var(--hh-surface);
    }
  `,
})
export class ConfirmDeleteDialogComponent {
  protected readonly ref =
    inject<MatDialogRef<ConfirmDeleteDialogComponent, boolean>>(MatDialogRef);
}
