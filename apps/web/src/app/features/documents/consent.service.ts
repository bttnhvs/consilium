import { inject, Injectable } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { AI_CONSENT_VERSION } from '@consilium/shared';
import { firstValueFrom } from 'rxjs';
import { toClientError } from '../../core/api/api-error';
import { AuthStore } from '../../core/auth/auth.store';
import { DocumentsApi } from '../../core/documents/documents.api';
import { ToastService } from '../../shared/ui/toast/toast.service';
import {
  type ConsentData,
  ConsentDialogComponent,
} from './components/consent-dialog.component';

/**
 * Consent to send document content to the configured AI provider. Asked
 * before the first upload or question, and again when the provider or what
 * is sent changes.
 */
@Injectable({ providedIn: 'root' })
export class ConsentService {
  private readonly auth = inject(AuthStore);
  private readonly api = inject(DocumentsApi);
  private readonly dialog = inject(MatDialog);
  private readonly toasts = inject(ToastService);

  /** True when consent exists or is given now. */
  async ensure(): Promise<boolean> {
    if (this.auth.hasAiConsent()) {
      return true;
    }
    try {
      const data = {
        ...(await this.api.aiProvider()),
        outdated: this.auth.user()?.aiConsentOutdated ?? false,
      };
      if (!(await this.ask(data))) {
        return false;
      }
      await this.auth.setAiConsent({
        granted: true,
        provider: data.provider,
        version: AI_CONSENT_VERSION,
      });
      return true;
    } catch (error) {
      this.toasts.show(`errors.${toClientError(error).code}`);
      return false;
    }
  }

  /** The text again, without a question. */
  async show(): Promise<void> {
    try {
      await this.ask({
        ...(await this.api.aiProvider()),
        outdated: false,
        readOnly: true,
      });
    } catch (error) {
      this.toasts.show(`errors.${toClientError(error).code}`);
    }
  }

  private async ask(data: ConsentData): Promise<boolean> {
    const accepted = await firstValueFrom(
      this.dialog
        .open<ConsentDialogComponent, ConsentData, boolean>(
          ConsentDialogComponent,
          {
            data,
            ariaLabelledBy: 'consent-title',
            autoFocus: 'first-tabbable',
            restoreFocus: true,
          },
        )
        .afterClosed(),
    );
    return accepted === true;
  }
}
