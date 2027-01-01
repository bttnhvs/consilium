import { AuthStore } from '../../../core/auth/auth.store';
import { ToastService } from '../toast/toast.service';
import {
  ChangeDetectionStrategy,
  Component,
  inject,
  Injectable,
} from '@angular/core';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogRef,
} from '@angular/material/dialog';
import { TranslocoPipe } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';

export interface ConfirmDialogData {
  /** i18n keys. */
  title: string;
  text: string;
  confirm: string;
  params?: Record<string, string>;
}

/** Asks before something is deleted for good. */
@Component({
  selector: 'hh-confirm-dialog',
  imports: [TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="confirm">
      <h2 id="confirm-title">{{ data.title | transloco: data.params }}</h2>
      <p>{{ data.text | transloco: data.params }}</p>
      <div class="actions">
        <button
          class="btn btn-secondary"
          type="button"
          cdkFocusInitial
          (click)="ref.close(false)"
        >
          {{ 'states.cancel' | transloco }}
        </button>
        <button class="btn btn-danger" type="button" (click)="ref.close(true)">
          {{ data.confirm | transloco }}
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
      overflow-wrap: anywhere;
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
class ConfirmDialogComponent {
  protected readonly data = inject<ConfirmDialogData>(MAT_DIALOG_DATA);
  protected readonly ref =
    inject<MatDialogRef<ConfirmDialogComponent, boolean>>(MatDialogRef);
}

@Injectable({ providedIn: 'root' })
export class ConfirmDialogService {
  private readonly dialog = inject(MatDialog);
  private readonly auth = inject(AuthStore);
  private readonly toasts = inject(ToastService);

  /** True only when the user confirms. */
  async ask(data: ConfirmDialogData): Promise<boolean> {
    if (this.auth.isDemo()) {
      this.toasts.show('errors.demo_read_only');
      return false;
    }
    const answer = await firstValueFrom(
      this.dialog
        .open<ConfirmDialogComponent, ConfirmDialogData, boolean>(
          ConfirmDialogComponent,
          { data, ariaLabelledBy: 'confirm-title', restoreFocus: true },
        )
        .afterClosed(),
    );
    return answer === true;
  }
}
