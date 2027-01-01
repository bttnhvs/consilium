import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  type OnInit,
  signal,
} from '@angular/core';
import { Meta } from '@angular/platform-browser';
import type { DocumentFileDto, PublicShareDto } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideClock, LucideTestTube } from '@lucide/angular';
import { ApiClient } from '../../core/api/api-client';
import { toClientError } from '../../core/api/api-error';
import { fileName } from '../../core/file-name';
import { DownloadService } from '../../shared/ui/format/download.service';
import { HuDatePipe } from '../../shared/ui/format/hu-date.pipe';
import { PdfViewerComponent } from '../../shared/ui/pdf-viewer/pdf-viewer.component';
import { EmptyStateComponent } from '../../shared/ui/states/empty-state.component';
import { ErrorStateComponent } from '../../shared/ui/states/error-state.component';
import { SkeletonComponent } from '../../shared/ui/states/skeleton.component';
import { ToastService } from '../../shared/ui/toast/toast.service';

type SharedDocument = PublicShareDto['documents'][number];

/**
 * What the recipient of a link sees: the original files, nothing else.
 * docs/ux/05-screens.md, Megosztás.
 */
@Component({
  selector: 'hh-shared-page',
  imports: [
    TranslocoPipe,
    HuDatePipe,
    PdfViewerComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    SkeletonComponent,
    LucideTestTube,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './shared.page.html',
  styleUrl: './shared.page.css',
})
export class SharedPage implements OnInit {
  readonly token = input.required<string>();
  private readonly api = inject(ApiClient);
  private readonly downloads = inject(DownloadService);
  private readonly toasts = inject(ToastService);

  protected readonly status = signal<'loading' | 'ready' | 'gone' | 'error'>(
    'loading',
  );
  protected readonly share = signal<PublicShareDto | null>(null);
  protected readonly open = signal<{ id: string; url: string } | null>(null);
  protected readonly page = signal(1);
  protected readonly busy = signal(false);
  protected readonly goneIcon = LucideClock;
  protected readonly skeleton = [{ height: 90 }, { height: 90 }];

  constructor() {
    const meta = inject(Meta);
    meta.addTags([
      { name: 'robots', content: 'noindex, nofollow' },
      { name: 'referrer', content: 'no-referrer' },
    ]);
    inject(DestroyRef).onDestroy(() => {
      meta.removeTag('name="robots"');
      meta.removeTag('name="referrer"');
    });
  }

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.status.set('loading');
    try {
      this.share.set(await this.api.get<PublicShareDto>(this.path()));
      this.status.set('ready');
    } catch (error) {
      const gone = toClientError(error).status === 404;
      this.status.set(gone ? 'gone' : 'error');
    }
  }

  protected async show({ id }: SharedDocument): Promise<void> {
    if (this.open()?.id === id) {
      this.open.set(null);
      return;
    }
    await this.withFile(id, async (url) => {
      this.page.set(1);
      this.open.set({ id, url });
    });
  }

  protected failed(): void {
    this.open.set(null);
    this.toasts.show('shares.public.fileError');
  }

  protected async download({ id, title }: SharedDocument): Promise<void> {
    await this.withFile(id, async (url) => {
      const response = await fetch(url);
      if (!response.ok) throw new Error('Download failed');
      this.downloads.save(await response.blob(), `${fileName(title)}.pdf`);
    });
  }

  private path(): string {
    return `/public/shares/${encodeURIComponent(this.token())}`;
  }

  private async withFile(
    id: string,
    use: (url: string) => Promise<void>,
  ): Promise<void> {
    this.busy.set(true);
    try {
      const { url } = await this.api.get<DocumentFileDto>(
        `${this.path()}/documents/${id}/file`,
      );
      await use(url);
    } catch (error) {
      // Revoked or expired since the page was opened.
      if (toClientError(error).status === 404) this.status.set('gone');
      else this.toasts.show('shares.public.fileError');
    } finally {
      this.busy.set(false);
    }
  }
}
