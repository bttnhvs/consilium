import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MAX_UPLOAD_BYTES, type PhotoSeriesDto } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { SaveDirective } from '../../core/demo/save.directive';
import { LucideCamera, LucideCircleExclamationPoint } from '@lucide/angular';
import type { ApiClient } from '../../core/api/api-client';
import { localToday } from '../../core/dates';
import { DrawerFrameComponent } from '../../shared/ui/drawer/drawer-frame.component';

export interface PhotoDrawerData {
  series: PhotoSeriesDto[];
  /** Opened from a series: the photo goes there. */
  fixed: boolean;
  /** Saves with the store of the page, which then reads its data again. */
  change: (
    action: (api: ApiClient) => Promise<unknown>,
    doneKey: string,
  ) => Promise<boolean>;
}

type Field = 'file' | 'title' | 'area' | 'date';

/** Adds a photo; stays open when saving fails. */
@Component({
  selector: 'hh-photo-drawer',
  imports: [
    SaveDirective,
    FormsModule,
    TranslocoPipe,
    DrawerFrameComponent,
    LucideCamera,
    LucideCircleExclamationPoint,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './photo-drawer.component.html',
  styleUrls: ['../../shared/ui/forms/form.css', './photo-drawer.component.css'],
})
export class PhotoDrawerComponent {
  protected readonly data = inject<PhotoDrawerData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly today = localToday();
  protected readonly saving = signal(false);
  protected readonly file = signal<File | null>(null);
  /** i18n keys of what is missing. */
  protected readonly errors = signal<Partial<Record<Field, string>>>({});
  /** Empty for a new series. */
  protected readonly seriesId = signal(this.data.series[0]?.id ?? '');
  protected title = '';
  protected area = '';
  protected takenOn = this.today;
  protected note = '';

  protected pick(event: Event): void {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0];
    field.value = '';
    if (!file) return;
    const tooLarge = file.size > MAX_UPLOAD_BYTES;
    this.file.set(tooLarge ? null : file);
    this.errors.update((errors) => ({
      ...errors,
      file: tooLarge ? 'errors.payload_too_large' : undefined,
    }));
  }

  protected async submit(): Promise<void> {
    const file = this.file();
    const title = this.title.trim();
    const area = this.area.trim();
    const isNew = this.seriesId() === '';
    const errors: Partial<Record<Field, string>> = {
      ...(!file && { file: 'photos.form.fileError' }),
      ...(isNew && !title && { title: 'photos.form.nameError' }),
      ...(isNew && !area && { area: 'photos.form.areaError' }),
      ...((!this.takenOn || this.takenOn > this.today) && {
        date: 'photos.form.takenOnError',
      }),
    };
    this.errors.set(errors);
    const first = Object.keys(errors)[0];
    if (!file || first) {
      this.host.nativeElement
        .querySelector<HTMLElement>(`#photo-${first}`)
        ?.focus();
      return;
    }
    const body = new FormData();
    if (isNew) {
      body.set('title', title);
      body.set('bodyArea', area);
    } else {
      body.set('seriesId', this.seriesId());
    }
    body.set('takenOn', this.takenOn);
    const note = this.note.trim();
    if (note) body.set('note', note);
    body.set('file', file);

    this.saving.set(true);
    const saved = await this.data.change(
      (api) => api.post('/photos', body),
      'photos.saved',
    );
    this.saving.set(false);
    if (saved) this.ref.close();
  }
}
