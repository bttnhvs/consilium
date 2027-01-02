import {
  ChangeDetectionStrategy,
  Component,
  inject,
  type OnInit,
  signal,
} from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideFileText, LucideX } from '@lucide/angular';
import { DrawerService } from '../../shared/ui/drawer/drawer.service';
import { EmptyStateComponent } from '../../shared/ui/states/empty-state.component';
import { ErrorStateComponent } from '../../shared/ui/states/error-state.component';
import { SkeletonComponent } from '../../shared/ui/states/skeleton.component';
import { HuDatePipe } from '../../shared/ui/format/hu-date.pipe';
import { ToastService } from '../../shared/ui/toast/toast.service';
import { DocumentRowComponent } from './components/document-row.component';
import { DropZoneComponent } from './components/drop-zone.component';
import {
  PageEditorComponent,
  type PageEditorData,
} from './components/page-editor.component';
import { PhotoStripComponent } from './components/photo-strip.component';
import { ConsentService } from './consent.service';
import { FILTER_GROUPS } from '../../core/documents/document-labels';
import { DocumentsStore } from './documents.store';
import { type StagedPage, UNCHANGED } from './page-edit';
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
  providers: [DrawerService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './documents.page.html',
  styleUrl: './documents.page.css',
})
export class DocumentsPage implements OnInit {
  protected readonly store = inject(DocumentsStore);
  private readonly consent = inject(ConsentService);
  private readonly toasts = inject(ToastService);
  private readonly drawer = inject(DrawerService);

  protected readonly filters = FILTER_GROUPS;
  protected readonly emptyIcon = LucideFileText;
  /** Photos waiting for review before upload (Flow 2, step 3). */
  protected readonly staged = signal<StagedPage[]>([]);
  private nextPageId = 1;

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
    if (!(await this.consent.ensure())) {
      return;
    }
    const selection = classifySelection([
      ...this.staged().map((page) => page.file),
      ...files,
    ]);
    switch (selection.kind) {
      case 'invalid':
        this.toasts.show(selection.messageKey, selection.params);
        return;
      case 'pdf':
        this.store.upload([selection.file]);
        return;
      case 'photos':
        this.staged.update((pages) => [
          ...pages,
          ...files.map((file) => ({
            id: this.nextPageId++,
            original: file,
            edit: UNCHANGED,
            file,
          })),
        ]);
    }
  }

  protected movePage(change: { from: number; to: number }): void {
    this.staged.update((pages) => move(pages, change.from, change.to));
  }

  protected removePage(index: number): void {
    this.staged.update((pages) => pages.filter((_, i) => i !== index));
  }

  protected openPage(index: number): void {
    const page = this.staged()[index];
    if (!page) return;
    this.drawer
      .open<PageEditorComponent, PageEditorData, StagedPage>(
        PageEditorComponent,
        { page, pageNo: index + 1 },
      )
      .afterClosed()
      .subscribe((changed) => {
        if (!changed) return;
        this.staged.update((pages) =>
          pages.map((other) => (other.id === changed.id ? changed : other)),
        );
      });
  }

  protected uploadStaged(): void {
    const pages = this.staged().map((page) => page.file);
    if (pages.length) {
      this.store.upload(pages);
    }
    this.staged.set([]);
  }
}
