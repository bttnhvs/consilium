import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { RouterLink } from '@angular/router';
import type { DocumentCitationDto } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideX } from '@lucide/angular';
import { DocumentsApi } from '../../../core/documents/documents.api';
import { HuDatePipe } from '../../../shared/ui/format/hu-date.pipe';
import { PdfViewerComponent } from '../../../shared/ui/pdf-viewer/pdf-viewer.component';
import { ErrorStateComponent } from '../../../shared/ui/states/error-state.component';

/** The source panel: what the document says, then the page itself. */
@Component({
  selector: 'hh-source-drawer',
  imports: [
    RouterLink,
    TranslocoPipe,
    HuDatePipe,
    PdfViewerComponent,
    ErrorStateComponent,
    LucideX,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header>
      <h2 id="drawer-title">{{ source.title }}</h2>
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
      <p class="meta">
        {{ 'documents.type.' + (source.docType ?? 'unknown') | transloco
        }}{{ source.documentDate ? ', ' : ''
        }}{{ source.documentDate | huDate: 'long' }},
        {{ 'sources.page' | transloco: { n: source.page } }}
      </p>
      <figure>
        <figcaption>{{ 'consult.source.quote' | transloco }}</figcaption>
        <blockquote>{{ source.quote }}</blockquote>
      </figure>
      @if (failed()) {
        <hh-error-state
          [heading]="'documents.detail.fileError.title' | transloco"
          [text]="'consult.source.fileError' | transloco"
          (retry)="load()"
        />
      } @else if (url(); as url) {
        <hh-pdf-viewer
          [url]="url"
          [(page)]="page"
          (failed)="failed.set(true)"
        />
      }
    </div>
    <footer>
      <span>{{ source.institution }}</span>
      <a
        class="btn btn-secondary btn-sm"
        [routerLink]="['/documents', source.documentId]"
        [queryParams]="{ page: source.page }"
        (click)="ref.close()"
        >{{ 'consult.source.document' | transloco }}</a
      >
    </footer>
  `,
  styleUrl: '../../../shared/ui/drawer/drawer.css',
  styles: `
    :host {
      grid-template-rows: auto minmax(0, 1fr) auto;
    }
    h2 {
      overflow-wrap: anywhere;
    }
    .meta {
      color: var(--hh-ink-2);
      font-size: var(--hh-text-sm);
    }
    figure {
      margin: 12px 0 16px;
      padding: 12px 14px;
      border: 1px solid var(--hh-line);
      border-left: 4px solid var(--hh-accent);
      border-radius: var(--hh-radius-sm);
      background: var(--hh-surface);
    }
    figcaption {
      color: var(--hh-ink-3);
      font-size: var(--hh-text-sm);
    }
    blockquote {
      margin: 4px 0 0;
      font-weight: var(--hh-weight-semibold);
      overflow-wrap: anywhere;
      white-space: pre-line;
    }
    footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 16px;
      border-top: 1px solid var(--hh-line);
      color: var(--hh-ink-3);
      font-size: var(--hh-text-sm);
    }
  `,
})
export class SourceDrawerComponent {
  protected readonly source = inject<DocumentCitationDto>(MAT_DIALOG_DATA);
  protected readonly ref = inject(MatDialogRef);
  private readonly api = inject(DocumentsApi);

  protected readonly url = signal<string | null>(null);
  protected readonly failed = signal(false);
  protected readonly page = signal(this.source.page);

  constructor() {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.failed.set(false);
    this.url.set(null);
    try {
      this.url.set((await this.api.fileLink(this.source.documentId)).url);
    } catch {
      this.failed.set(true);
    }
  }
}
