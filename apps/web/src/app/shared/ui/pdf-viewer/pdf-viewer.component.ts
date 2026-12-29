import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  type ElementRef,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideChevronLeft, LucideChevronRight } from '@lucide/angular';
import type {
  PDFDocumentLoadingTask,
  PDFDocumentProxy,
  RenderTask,
} from 'pdfjs-dist';

type PdfJs = typeof import('pdfjs-dist');

let pdfjs: Promise<PdfJs> | null = null;

/** PDF.js is large: load it only when a document is opened. */
function loadPdfJs(): Promise<PdfJs> {
  pdfjs ??= import('pdfjs-dist').then((lib) => {
    // Copied to /pdfjs by the build (apps/web/project.json assets).
    lib.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';
    return lib;
  });
  return pdfjs;
}

/**
 * hh-document-viewer (docs/ux/04-components.md): the original page next to
 * the extracted data or a cited quote, with page navigation. Lines are not
 * marked on the image: the transcription has no coordinates.
 */
@Component({
  selector: 'hh-pdf-viewer',
  imports: [TranslocoPipe, LucideChevronLeft, LucideChevronRight],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="viewer"
      [attr.aria-label]="'documents.detail.original' | transloco"
    >
      <div class="viewer-bar">
        <span>{{
          'documents.detail.pages' | transloco: { count: pageCount() }
        }}</span>
        <span class="nav">
          <button
            class="icon-btn"
            type="button"
            [disabled]="page() <= 1"
            [attr.aria-label]="'documents.detail.prevPage' | transloco"
            (click)="page.set(page() - 1)"
          >
            <svg lucideChevronLeft aria-hidden="true"></svg>
          </button>
          <span class="tabular" aria-live="polite"
            >{{ page() }} / {{ pageCount() }}</span
          >
          <button
            class="icon-btn"
            type="button"
            [disabled]="page() >= pageCount()"
            [attr.aria-label]="'documents.detail.nextPage' | transloco"
            (click)="page.set(page() + 1)"
          >
            <svg lucideChevronRight aria-hidden="true"></svg>
          </button>
        </span>
      </div>
      <div class="paper" #paper [class.loading]="!rendered()">
        <canvas
          #canvas
          [attr.aria-label]="
            'documents.detail.pageImage' | transloco: { n: page() }
          "
          role="img"
        ></canvas>
      </div>
    </section>
  `,
  styles: `
    .viewer {
      display: grid;
      gap: 10px;
      padding: 12px;
      border-radius: var(--hh-radius-lg);
      background: var(--hh-surface-2);
    }
    .viewer-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: var(--hh-text-sm);
      color: var(--hh-ink-2);
    }
    .nav {
      display: flex;
      align-items: center;
      gap: 4px;
    }
    .icon-btn[disabled] {
      opacity: 0.4;
      cursor: not-allowed;
    }
    .paper {
      background: var(--hh-paper);
      border-radius: 3px;
      box-shadow: var(--hh-shadow-overlay);
      overflow: hidden;
      min-height: 200px;
    }
    .paper.loading {
      aspect-ratio: 1 / 1.414;
    }
    canvas {
      display: block;
      width: 100%;
      height: auto;
    }
  `,
})
export class PdfViewerComponent {
  /** Short-lived signed link to the decrypted PDF. */
  readonly url = input.required<string>();
  readonly page = model(1);
  readonly failed = output();

  protected readonly pageCount = signal(1);
  protected readonly rendered = signal(false);

  private readonly canvas =
    viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly paper = viewChild.required<ElementRef<HTMLElement>>('paper');
  private doc: PDFDocumentProxy | null = null;
  /** Owns the worker and network requests; destroying it frees both. */
  private loading: PDFDocumentLoadingTask | null = null;
  private task: RenderTask | null = null;

  constructor() {
    effect(() => void this.open(this.url()));
    effect(() => void this.render(this.page()));
    inject(DestroyRef).onDestroy(() => {
      this.task?.cancel();
      void this.loading?.destroy();
    });
  }

  private async open(url: string): Promise<void> {
    try {
      const lib = await loadPdfJs();
      await this.loading?.destroy();
      this.doc = null;
      this.loading = lib.getDocument({ url, withCredentials: true });
      this.doc = await this.loading.promise;
      this.pageCount.set(this.doc.numPages);
      if (this.page() > this.doc.numPages) {
        this.page.set(1);
      }
      await this.render(this.page());
    } catch {
      this.failed.emit();
    }
  }

  private async render(pageNo: number): Promise<void> {
    const doc = this.doc;
    if (!doc || pageNo < 1 || pageNo > doc.numPages) {
      return;
    }
    this.task?.cancel();
    const page = await doc.getPage(pageNo);
    const cssWidth = this.paper().nativeElement.clientWidth || 600;
    const base = page.getViewport({ scale: 1 });
    // Sharp on high-density screens, sized to the column.
    const scale = (cssWidth / base.width) * (window.devicePixelRatio || 1);
    const viewport = page.getViewport({ scale });
    const canvas = this.canvas().nativeElement;
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    this.task = page.render({ canvas, viewport });
    try {
      await this.task.promise;
      this.rendered.set(true);
    } catch {
      // Cancelled by a newer render.
    }
  }
}
