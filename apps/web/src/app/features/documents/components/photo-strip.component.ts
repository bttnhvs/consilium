import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  output,
} from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  LucideArrowDown,
  LucideArrowUp,
  LucideCamera,
  LucideImage,
  LucidePlus,
  LucideTrash2,
} from '@lucide/angular';

interface PagePreview {
  file: File;
  /** Null for formats the browser cannot show (HEIC outside Safari). */
  url: string | null;
}

function canPreview(file: File): boolean {
  return file.type === 'image/jpeg' || file.type === 'image/png';
}

/**
 * Flow 2, step 3: review the photographed pages before anything is
 * uploaded: reorder, remove, add another page.
 */
@Component({
  selector: 'hh-photo-strip',
  imports: [
    TranslocoPipe,
    LucideArrowDown,
    LucideArrowUp,
    LucideCamera,
    LucideImage,
    LucidePlus,
    LucideTrash2,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="panel strip" aria-labelledby="strip-title">
      <header>
        <h2 id="strip-title">{{ 'documents.pages.title' | transloco }}</h2>
        <p class="muted">{{ 'documents.pages.lead' | transloco }}</p>
      </header>
      <ol class="pages">
        @for (
          page of previews();
          track page.file;
          let i = $index;
          let last = $last
        ) {
          <li class="page">
            <span class="thumb">
              @if (page.url) {
                <img [src]="page.url" alt="" />
              } @else {
                <svg lucideImage aria-hidden="true"></svg>
                <span class="name">{{ page.file.name }}</span>
              }
            </span>
            <span class="label">{{
              'documents.pages.page' | transloco: { n: i + 1 }
            }}</span>
            <span class="tools">
              <button
                class="icon-btn"
                type="button"
                [disabled]="i === 0"
                [attr.aria-label]="
                  'documents.pages.moveUp' | transloco: { n: i + 1 }
                "
                (click)="moved.emit({ from: i, to: i - 1 })"
              >
                <svg lucideArrowUp aria-hidden="true"></svg>
              </button>
              <button
                class="icon-btn"
                type="button"
                [disabled]="last"
                [attr.aria-label]="
                  'documents.pages.moveDown' | transloco: { n: i + 1 }
                "
                (click)="moved.emit({ from: i, to: i + 1 })"
              >
                <svg lucideArrowDown aria-hidden="true"></svg>
              </button>
              <button
                class="icon-btn"
                type="button"
                [attr.aria-label]="
                  'documents.pages.remove' | transloco: { n: i + 1 }
                "
                (click)="removed.emit(i)"
              >
                <svg lucideTrash2 aria-hidden="true"></svg>
              </button>
            </span>
          </li>
        }
      </ol>
      <div class="add">
        <button
          class="btn btn-secondary mobile-only"
          type="button"
          (click)="camera.click()"
        >
          <svg lucideCamera aria-hidden="true"></svg>
          {{ 'documents.pages.addPhoto' | transloco }}
        </button>
        <button class="btn btn-quiet" type="button" (click)="picker.click()">
          <svg lucidePlus aria-hidden="true"></svg>
          {{ 'documents.pages.addFile' | transloco }}
        </button>
        <input
          #camera
          class="sr-only"
          type="file"
          accept="image/*"
          capture="environment"
          tabindex="-1"
          aria-hidden="true"
          (change)="onAdd($event)"
        />
        <input
          #picker
          class="sr-only"
          type="file"
          accept="image/jpeg,image/png,.heic,.heif"
          multiple
          tabindex="-1"
          aria-hidden="true"
          (change)="onAdd($event)"
        />
      </div>
      <footer>
        <button
          class="btn btn-secondary"
          type="button"
          (click)="cancelled.emit()"
        >
          {{ 'documents.pages.cancel' | transloco }}
        </button>
        <button
          class="btn btn-primary"
          type="button"
          (click)="confirmed.emit()"
        >
          {{ 'documents.pages.upload' | transloco: { count: pages().length } }}
        </button>
      </footer>
    </section>
  `,
  styles: `
    .strip {
      display: grid;
      gap: 14px;
      padding: 16px;
    }
    header h2 {
      font-size: var(--hh-text-md);
    }
    .pages {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
      gap: 12px;
      padding: 0;
      margin: 0;
      list-style: none;
    }
    .page {
      display: grid;
      gap: 6px;
    }
    .thumb {
      aspect-ratio: 3 / 4;
      border: 1px solid var(--hh-line-strong);
      border-radius: var(--hh-radius-sm);
      background: var(--hh-paper);
      overflow: hidden;
      display: grid;
      place-items: center;
      align-content: center;
      gap: 6px;
      color: var(--hh-ink-3);
      padding: 6px;
    }
    .thumb img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .name {
      font-size: var(--hh-text-xs);
      overflow-wrap: anywhere;
      text-align: center;
    }
    .label {
      font-size: var(--hh-text-sm);
      font-weight: var(--hh-weight-semibold);
    }
    .tools {
      display: flex;
      gap: 2px;
    }
    .icon-btn[disabled] {
      opacity: 0.4;
      cursor: not-allowed;
    }
    .add,
    footer {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    footer {
      justify-content: flex-end;
      border-top: 1px solid var(--hh-line);
      padding-top: 12px;
    }
    @container app (min-width: 900px) {
      .mobile-only {
        display: none;
      }
    }
  `,
})
export class PhotoStripComponent {
  readonly pages = input.required<readonly File[]>();
  readonly moved = output<{ from: number; to: number }>();
  readonly removed = output<number>();
  readonly added = output<File[]>();
  readonly confirmed = output();
  readonly cancelled = output();

  protected readonly previews = computed<PagePreview[]>(() =>
    this.pages().map((file) => ({
      file,
      url: canPreview(file) ? URL.createObjectURL(file) : null,
    })),
  );

  constructor() {
    // Object URLs hold the image in memory until revoked.
    let previous: PagePreview[] = [];
    effect(() => {
      const current = this.previews();
      for (const page of previous) {
        if (page.url) URL.revokeObjectURL(page.url);
      }
      previous = current;
    });
    inject(DestroyRef).onDestroy(() => {
      for (const page of previous) {
        if (page.url) URL.revokeObjectURL(page.url);
      }
    });
  }

  protected onAdd(event: Event): void {
    const target = event.target as HTMLInputElement;
    const files = [...(target.files ?? [])];
    target.value = '';
    if (files.length) {
      this.added.emit(files);
    }
  }
}
