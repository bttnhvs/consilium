import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  type OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type { DocumentDetailDto } from '@consilium/shared';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import {
  LucideChevronLeft,
  LucideFileText,
  LucideRefreshCw,
  LucideTrash2,
} from '@lucide/angular';
import { filter } from 'rxjs';
import { toClientError } from '../../core/api/api-error';
import { AuthStore } from '../../core/auth/auth.store';
import { LanguageService } from '../../core/i18n/language.service';
import { DocumentEventsService } from '../../core/documents/document-events.service';
import { DocumentsApi } from '../../core/documents/documents.api';
import { ConfirmDialogService } from '../../shared/ui/confirm-dialog/confirm-dialog.service';
import {
  formatDate,
  HuDatePipe,
  HuNumberPipe,
} from '../../shared/ui/format/hu-date.pipe';
import { RangeBarComponent } from '../../shared/ui/range-bar/range-bar.component';
import { EmptyStateComponent } from '../../shared/ui/states/empty-state.component';
import { ErrorStateComponent } from '../../shared/ui/states/error-state.component';
import { SkeletonComponent } from '../../shared/ui/states/skeleton.component';
import { ToastService } from '../../shared/ui/toast/toast.service';
import {
  ExtractedFieldsComponent,
  type FieldSave,
} from './components/extracted-fields.component';
import {
  ExplanationComponent,
  type ExplainState,
} from './components/explanation.component';
import { PdfViewerComponent } from '../../shared/ui/pdf-viewer/pdf-viewer.component';
import {
  rowProgress,
  specialtyColor,
} from '../../core/documents/document-labels';
import { ConsentService } from './consent.service';
import { DocumentsStore } from './documents.store';
import { startPage } from './start-page';

type LoadState = 'loading' | 'ready' | 'not-found' | 'error';

/** docs/ux/05-screens.md, screen 3: trust the data by seeing the original. */
@Component({
  selector: 'hh-document-page',
  imports: [
    RouterLink,
    TranslocoPipe,
    HuDatePipe,
    HuNumberPipe,
    PdfViewerComponent,
    ExplanationComponent,
    ExtractedFieldsComponent,
    RangeBarComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    SkeletonComponent,
    LucideChevronLeft,
    LucideRefreshCw,
    LucideTrash2,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './document.page.html',
  styleUrl: './document.page.css',
})
export class DocumentPage implements OnInit {
  /** Route parameter (withComponentInputBinding). */
  readonly id = input.required<string>();

  private readonly api = inject(DocumentsApi);
  private readonly store = inject(DocumentsStore);
  private readonly events = inject(DocumentEventsService);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly toasts = inject(ToastService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly auth = inject(AuthStore);
  private readonly consent = inject(ConsentService);
  private readonly language = inject(LanguageService);
  private readonly transloco = inject(TranslocoService);

  protected readonly state = signal<LoadState>('loading');
  protected readonly doc = signal<DocumentDetailDto | null>(null);
  protected readonly fileUrl = signal<string | null>(null);
  protected readonly fileFailed = signal(false);
  /** `?page=` opens a search hit at its page; the viewer checks the range. */
  protected readonly page = signal(
    startPage(inject(ActivatedRoute).snapshot.queryParamMap.get('page')),
  );
  /** `?edit=date` comes from the timeline, for a document without a date. */
  protected readonly editDate =
    inject(ActivatedRoute).snapshot.queryParamMap.get('edit') === 'date';
  protected readonly saving = signal(false);
  protected readonly explaining = signal<ExplainState>('idle');
  protected readonly missingIcon = LucideFileText;

  protected readonly processing = computed(() => {
    const status = this.doc()?.status;
    return status === 'uploaded' || status === 'processing';
  });
  protected readonly progress = computed(() => {
    const doc = this.doc();
    return doc ? rowProgress(doc) : null;
  });
  protected readonly color = computed(() =>
    specialtyColor(this.doc()?.specialty ?? null),
  );
  protected readonly typeKey = computed(
    () => `documents.type.${this.doc()?.docType ?? 'unknown'}`,
  );

  protected readonly skeleton = [
    { height: 30, width: '60%' },
    { height: 18, width: '40%' },
    { height: 420 },
  ];

  ngOnInit(): void {
    void this.load();
    // Live status: refresh when processing finishes or fails.
    this.events.statuses$
      .pipe(
        filter((e) => e.documentId === this.id()),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((event) => {
        const current = this.doc();
        if (!current) return;
        this.doc.set({ ...current, ...event });
        if (event.status === 'ready' || event.status === 'failed') {
          void this.load(false);
        }
      });
  }

  protected async load(showSkeleton = true): Promise<void> {
    if (showSkeleton) this.state.set('loading');
    try {
      const doc = await this.api.get(this.id());
      this.doc.set(doc);
      this.store.replace(doc);
      this.state.set('ready');
      if (!this.fileUrl()) void this.loadFile();
    } catch (error) {
      this.state.set(
        toClientError(error).code === 'not_found' ? 'not-found' : 'error',
      );
    }
  }

  protected async loadFile(): Promise<void> {
    this.fileFailed.set(false);
    try {
      this.fileUrl.set((await this.api.fileLink(this.id())).url);
    } catch {
      this.fileFailed.set(true);
    }
  }

  protected async saveField(change: FieldSave): Promise<void> {
    this.saving.set(true);
    try {
      const updated = await this.api.patch(this.id(), {
        [change.field]: change.value,
      });
      this.doc.set(updated);
      this.store.replace(updated);
      this.toasts.show('documents.toast.saved');
    } catch (error) {
      this.toasts.show(`errors.${toClientError(error).code}`);
    } finally {
      this.saving.set(false);
    }
  }

  protected async reprocess(): Promise<void> {
    if (!(await this.store.reprocess(this.id()))) return;
    const current = this.doc();
    if (current) {
      this.doc.set({
        ...current,
        status: 'uploaded',
        processingStep: 'queued',
        processedPages: 0,
      });
    }
    this.toasts.show('documents.toast.reprocessing');
  }

  protected async explain(): Promise<void> {
    if (this.explaining() === 'working' || !(await this.consent.ensure())) {
      return;
    }
    this.explaining.set('working');
    try {
      const { explanation } = await this.api.explain(this.id());
      this.doc.update((doc) => doc && { ...doc, explanation });
      this.explaining.set('idle');
    } catch (error) {
      const { code } = toClientError(error);
      if (code === 'consent_required') this.auth.consentExpired();
      this.explaining.set('failed');
      if (code !== 'ai_unavailable') this.toasts.show(`errors.${code}`);
    }
  }

  /** The question goes along as router state: titles stay out of the URL. */
  protected askAbout({ title, documentDate }: DocumentDetailDto): void {
    const date = documentDate
      ? formatDate(documentDate, this.language.locale(), 'short')
      : null;
    const draft: string = this.transloco.translate(
      `documents.explain.${date ? 'draftDated' : 'draft'}`,
      { title, date },
    );
    void this.router.navigate(['/consult'], { state: { draft } });
  }

  protected async remove(): Promise<void> {
    const confirmed = await this.confirm.ask({
      title: 'documents.delete.title',
      text: 'documents.delete.text',
      confirm: 'documents.delete.confirm',
    });
    if (!confirmed) return;
    try {
      await this.api.delete(this.id());
      this.store.removeLocal(this.id());
      this.toasts.show('documents.toast.deleted');
      await this.router.navigateByUrl('/documents');
    } catch (error) {
      this.toasts.show(`errors.${toClientError(error).code}`);
    }
  }

  protected showPage(page: number | null): void {
    if (page) this.page.set(page);
  }
}
