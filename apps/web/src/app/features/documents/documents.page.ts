import {
  ChangeDetectionStrategy,
  Component,
  inject,
  type OnInit,
  signal,
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import type { AiProviderDto } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideFileText, LucideX } from '@lucide/angular';
import { firstValueFrom } from 'rxjs';
import { DocumentsApi } from '../../core/documents/documents.api';
import { AuthStore } from '../../core/auth/auth.store';
import { EmptyStateComponent } from '../../shared/ui/states/empty-state.component';
import { ErrorStateComponent } from '../../shared/ui/states/error-state.component';
import { SkeletonComponent } from '../../shared/ui/states/skeleton.component';
import { HuDatePipe } from '../../shared/ui/format/hu-date.pipe';
import { ToastService } from '../../shared/ui/toast/toast.service';
import { ConsentDialogComponent } from './components/consent-dialog.component';
import { DocumentRowComponent } from './components/document-row.component';
import { DropZoneComponent } from './components/drop-zone.component';
import { PhotoStripComponent } from './components/photo-strip.component';
import { FILTER_GROUPS } from './document-labels';
import { DocumentsStore } from './documents.store';
import { classifySelection, move } from './upload-selection';

/** docs/ux/05-screens.md, screen 2: add documents fast and find any of them. */
@Component({
  selector: 'hh-documents-page',
  imports: [
    TranslocoPipe,
    HuDatePipe,
    DropZoneComponent,
    PhotoStripComponent,
    DocumentRowComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    SkeletonComponent,
    LucideX,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './documents.page.html',
  styleUrl: './documents.page.css',
})
export class DocumentsPage implements OnInit {
  protected readonly store = inject(DocumentsStore);
  private readonly auth = inject(AuthStore);
  private readonly api = inject(DocumentsApi);
  private readonly dialog = inject(MatDialog);
  private readonly toasts = inject(ToastService);

  protected readonly filters = FILTER_GROUPS;
  protected readonly emptyIcon = LucideFileText;
  /** Photos waiting for review before upload (Flow 2, step 3). */
  protected readonly staged = signal<File[]>([]);

  protected readonly skeleton = [
    { height: 34, width: '46%' },
    { height: 120 },
    { height: 64 },
    { height: 64 },
    { height: 64 },
  ];

  ngOnInit(): void {
    void this.store.load();
  }

  protected async onFiles(files: File[]): Promise<void> {
    if (!(await this.ensureConsent())) {
      return;
    }
    const selection = classifySelection([...this.staged(), ...files]);
    switch (selection.kind) {
      case 'invalid':
        this.toasts.show(selection.messageKey, selection.params);
        return;
      case 'pdf':
        this.store.upload([selection.file]);
        return;
      case 'photos':
        this.staged.set(selection.files);
    }
  }

  protected movePage(change: { from: number; to: number }): void {
    this.staged.update((pages) => move(pages, change.from, change.to));
  }

  protected removePage(index: number): void {
    this.staged.update((pages) => pages.filter((_, i) => i !== index));
  }

  protected uploadStaged(): void {
    const pages = this.staged();
    if (pages.length) {
      this.store.upload(pages);
    }
    this.staged.set([]);
  }

  /** The first upload asks for consent to send content to AI providers. */
  private async ensureConsent(): Promise<boolean> {
    if (this.auth.hasAiConsent()) {
      return true;
    }
    let data: AiProviderDto;
    try {
      data = await this.api.aiProvider();
    } catch {
      this.toasts.show('errors.network_error');
      return false;
    }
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
    if (!accepted) {
      return false;
    }
    try {
      await this.auth.setAiConsent(true);
      return true;
    } catch {
      this.toasts.show('errors.network_error');
      return false;
    }
  }
}
