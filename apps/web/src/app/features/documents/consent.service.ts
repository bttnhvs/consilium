import { inject, Injectable } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { AI_CONSENT_VERSION, type AiProviderDto } from '@consilium/shared';
import { firstValueFrom } from 'rxjs';
import { toClientError } from '../../core/api/api-error';
import { AuthStore } from '../../core/auth/auth.store';
import { DocumentsApi } from '../../core/documents/documents.api';
import { ToastService } from '../../shared/ui/toast/toast.service';
import { ConsentDialogComponent } from './components/consent-dialog.component';

/**
 * Consent to send document content to the configured AI provider. Asked
 * before the first upload and again when the provider changes.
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
      const data = await this.api.aiProvider();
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

  private async ask(data: AiProviderDto): Promise<boolean> {
    const accepted = await firstValueFrom(
      this.dialog
        .open<ConsentDialogComponent, AiProviderDto, boolean>(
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
