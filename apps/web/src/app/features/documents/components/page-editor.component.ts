import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  LucideCamera,
  LucideImage,
  LucideRotateCw,
  LucideZoomIn,
} from '@lucide/angular';
import { DrawerFrameComponent } from '../../../shared/ui/drawer/drawer-frame.component';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import {
  applyEdit,
  type Corner,
  cornerAt,
  isCropped,
  moveCorner,
  type PageEdit,
  type Size,
  type StagedPage,
  turnedSize,
  turnRight,
  UNCHANGED,
} from '../page-edit';
import { classifySelection } from '../upload-selection';

export interface PageEditorData {
  page: StagedPage;
  /** Its place in the document, from 1. */
  pageNo: number;
}

/** How far an arrow key moves a corner, in percent. */
const STEP = 2;
const ARROWS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-STEP, 0],
  ArrowRight: [STEP, 0],
  ArrowUp: [0, -STEP],
  ArrowDown: [0, STEP],
};

/**
 * docs/ux/05-screens.md, photographed pages: crop, turn, enlarge or retake
 * one page. Closes with the changed page; everything stays in the browser.
 */
@Component({
  selector: 'hh-page-editor',
  imports: [
    TranslocoPipe,
    DrawerFrameComponent,
    LucideCamera,
    LucideImage,
    LucideRotateCw,
    LucideZoomIn,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './page-editor.component.html',
  styleUrl: './page-editor.component.css',
})
export class PageEditorComponent {
  protected readonly ref =
    inject<MatDialogRef<PageEditorComponent, StagedPage>>(MatDialogRef);
  protected readonly data = inject<PageEditorData>(MAT_DIALOG_DATA);
  private readonly toasts = inject(ToastService);

  protected readonly corners: readonly Corner[] = ['lt', 'rt', 'lb', 'rb'];

  private readonly original = signal(this.data.page.original);
  protected readonly edit = signal<PageEdit>(this.data.page.edit);
  protected readonly url = computed(() => URL.createObjectURL(this.original()));
  /** Known once the picture is loaded. */
  private readonly size = signal<Size | null>(null);
  /** The browser cannot show this format. */
  protected readonly unreadable = signal(false);
  protected readonly zoomed = signal(false);
  protected readonly saving = signal(false);

  protected readonly cropped = computed(() => isCropped(this.edit().crop));
  protected readonly retaken = computed(
    () => this.original() !== this.data.page.original,
  );
  /** Width by height of the turned picture. */
  protected readonly ratio = computed(() => {
    const size = this.size();
    if (!size) return null;
    const turned = turnedSize(size, this.edit().turns);
    return turned.width / turned.height;
  });
  protected readonly frame = computed(() => {
    const { left, top, right, bottom } = this.edit().crop;
    return `${top}% ${right}% ${bottom}% ${left}%`;
  });

  /** From the finger to the corner, so it does not jump when caught. */
  private grip: { x: number; y: number } | null = null;

  constructor() {
    effect((onCleanup) => {
      const url = this.url();
      onCleanup(() => URL.revokeObjectURL(url));
    });
  }

  protected loaded(event: Event): void {
    const { naturalWidth, naturalHeight } = event.target as HTMLImageElement;
    this.size.set({ width: naturalWidth, height: naturalHeight });
  }

  protected turn(): void {
    this.edit.update(turnRight);
  }

  protected useWhole(): void {
    this.edit.update((edit) => ({ ...edit, crop: UNCHANGED.crop }));
  }

  protected retake(event: Event): void {
    const input = event.target as HTMLInputElement;
    const [file] = input.files ?? [];
    input.value = '';
    if (!file) return;
    const selection = classifySelection([file]);
    if (selection.kind !== 'photos') {
      this.toasts.show(
        selection.kind === 'invalid'
          ? selection.messageKey
          : 'documents.toast.unsupported',
        selection.kind === 'invalid' ? selection.params : undefined,
      );
      return;
    }
    this.size.set(null);
    this.unreadable.set(false);
    this.zoomed.set(false);
    this.edit.set(UNCHANGED);
    this.original.set(file);
  }

  protected grab(event: PointerEvent, corner: Corner, stage: Element): void {
    const button = event.currentTarget as HTMLElement;
    button.setPointerCapture(event.pointerId);
    const at = cornerAt(this.edit().crop, corner);
    const pointer = this.pointerAt(event, stage);
    this.grip = { x: at.x - pointer.x, y: at.y - pointer.y };
  }

  protected drag(event: PointerEvent, corner: Corner, stage: Element): void {
    if (!this.grip) return;
    const pointer = this.pointerAt(event, stage);
    this.put(corner, pointer.x + this.grip.x, pointer.y + this.grip.y);
  }

  protected release(): void {
    this.grip = null;
  }

  protected nudge(event: KeyboardEvent, corner: Corner): void {
    const by = ARROWS[event.key];
    if (!by) return;
    event.preventDefault();
    const at = cornerAt(this.edit().crop, corner);
    this.put(corner, at.x + by[0], at.y + by[1]);
  }

  protected async save(): Promise<void> {
    const original = this.original();
    const edit = this.edit();
    this.saving.set(true);
    try {
      const file = await applyEdit(original, edit);
      this.ref.close({ id: this.data.page.id, original, edit, file });
    } catch {
      this.toasts.show('documents.pages.edit.failed');
      this.saving.set(false);
    }
  }

  private put(corner: Corner, x: number, y: number): void {
    this.edit.update((edit) => ({
      ...edit,
      crop: moveCorner(edit.crop, corner, x, y),
    }));
  }

  private pointerAt(event: PointerEvent, stage: Element) {
    const box = stage.getBoundingClientRect();
    return {
      x: ((event.clientX - box.left) / box.width) * 100,
      y: ((event.clientY - box.top) / box.height) * 100,
    };
  }
}
