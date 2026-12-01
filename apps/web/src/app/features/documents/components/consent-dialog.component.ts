import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import type { AiProviderDto } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideShieldCheck } from '@lucide/angular';

/**
 * docs/ux/01-user-flows.md, Flow 1 step 2: says in plain words which
 * providers receive document content. Closes with true only on "Elfogadom".
 */
@Component({
  selector: 'hh-consent-dialog',
  imports: [TranslocoPipe, LucideShieldCheck],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="consent">
      <span class="ico-wrap" aria-hidden="true"
        ><svg lucideShieldCheck></svg
      ></span>
      <h2 id="consent-title">{{ 'documents.consent.title' | transloco }}</h2>
      <p>{{ bodyKey | transloco }}</p>
      <p>{{ 'documents.consent.body2' | transloco }}</p>
      <p class="muted">{{ 'documents.consent.body3' | transloco }}</p>
      <div class="actions">
        <button class="btn btn-secondary" type="button" (click)="close(false)">
          {{ 'documents.consent.decline' | transloco }}
        </button>
        <button
          class="btn btn-primary"
          type="button"
          cdkFocusInitial
          (click)="close(true)"
        >
          {{ 'documents.consent.accept' | transloco }}
        </button>
      </div>
    </div>
  `,
  styles: `
    .consent {
      display: grid;
      gap: 12px;
      padding: 24px;
      max-width: 520px;
      color: var(--hh-ink);
    }
    h2 {
      font-size: var(--hh-text-lg);
    }
    .ico-wrap {
      width: 48px;
      height: 48px;
      border-radius: 14px;
      display: grid;
      place-items: center;
      background: var(--hh-accent-soft);
      color: var(--hh-accent);
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 8px;
    }
  `,
})
export class ConsentDialogComponent {
  /** Names the vendor the API is configured with. */
  protected readonly bodyKey = `documents.consent.body1.${inject<AiProviderDto>(MAT_DIALOG_DATA).provider}`;

  private readonly ref =
    inject<MatDialogRef<ConsentDialogComponent, boolean>>(MatDialogRef);

  protected close(accepted: boolean): void {
    this.ref.close(accepted);
  }
}
