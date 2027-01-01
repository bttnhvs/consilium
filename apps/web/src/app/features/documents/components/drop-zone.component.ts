import {
  ChangeDetectionStrategy,
  Component,
  inject,
  output,
  signal,
} from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideCamera, LucideUpload } from '@lucide/angular';
import { AuthStore } from '../../../core/auth/auth.store';
import { DemoNoteComponent } from '../../../core/demo/demo-note.component';

/**
 * "Lelet hozzáadása": camera button on narrow screens, drag and drop plus
 * file picker on wide ones (docs/ux/05-screens.md, screen 2).
 */
@Component({
  selector: 'hh-drop-zone',
  imports: [TranslocoPipe, DemoNoteComponent, LucideCamera, LucideUpload],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (auth.isDemo()) {
      <hh-demo-note />
    } @else {
      <div
        class="dropzone"
        [class.drag]="dragging()"
        (dragover)="onDragOver($event)"
        (dragleave)="dragging.set(false)"
        (drop)="onDrop($event)"
      >
        <span class="ico-wrap" aria-hidden="true"
          ><svg lucideUpload></svg
        ></span>
        <b>{{ 'documents.dropzone.title' | transloco }}</b>
        <span class="hint">
          <span class="desk-only"
            >{{ 'documents.dropzone.hintDesktop' | transloco }}
          </span>
          {{ 'documents.dropzone.hint' | transloco }}
        </span>
        <span class="btns">
          <button
            class="btn btn-primary mobile-only"
            type="button"
            (click)="camera.click()"
          >
            <svg lucideCamera aria-hidden="true"></svg>
            {{ 'documents.dropzone.takePhoto' | transloco }}
          </button>
          <button
            class="btn btn-secondary"
            type="button"
            (click)="picker.click()"
          >
            <svg lucideUpload aria-hidden="true"></svg>
            {{ 'documents.dropzone.chooseFile' | transloco }}
          </button>
        </span>
        <!-- Opened by the buttons above; kept out of the tab order. -->
        <input
          #camera
          class="sr-only"
          type="file"
          accept="image/*"
          capture="environment"
          tabindex="-1"
          aria-hidden="true"
          (change)="onPicked($event)"
        />
        <input
          #picker
          class="sr-only"
          type="file"
          accept=".pdf,application/pdf,image/jpeg,image/png,.heic,.heif"
          multiple
          tabindex="-1"
          aria-hidden="true"
          (change)="onPicked($event)"
        />
      </div>
    }
  `,
  styles: `
    .dropzone {
      display: grid;
      justify-items: center;
      gap: 8px;
      text-align: center;
      padding: 20px 16px;
      border: 2px dashed var(--hh-line-control);
      border-radius: var(--hh-radius-lg);
      background: var(--hh-surface);
    }
    .dropzone.drag {
      border-color: var(--hh-accent);
      background: var(--hh-accent-soft);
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
    .hint {
      color: var(--hh-ink-3);
      font-size: var(--hh-text-sm);
    }
    .btns {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 8px;
    }
    .desk-only {
      display: none;
    }
    @container app (min-width: 900px) {
      .desk-only {
        display: inline;
      }
      .mobile-only {
        display: none;
      }
    }
  `,
})
export class DropZoneComponent {
  readonly filesSelected = output<File[]>();

  protected readonly auth = inject(AuthStore);
  protected readonly dragging = signal(false);

  protected onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(true);
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    const files = [...(event.dataTransfer?.files ?? [])];
    if (files.length) {
      this.filesSelected.emit(files);
    }
  }

  protected onPicked(event: Event): void {
    const target = event.target as HTMLInputElement;
    const files = [...(target.files ?? [])];
    // Reset so picking the same file again still fires a change event.
    target.value = '';
    if (files.length) {
      this.filesSelected.emit(files);
    }
  }
}
