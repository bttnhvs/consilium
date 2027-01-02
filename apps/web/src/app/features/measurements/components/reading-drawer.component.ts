import { currentTime, localToday } from '../../../core/dates';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import {
  isDailyKind,
  isVeryHighPressure,
  type MeasurementKind,
  type MeasurementValues,
} from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { SaveDirective } from '../../../core/demo/save.directive';
import { LucideCircleExclamationPoint, LucideX } from '@lucide/angular';
import { toClientError } from '../../../core/api/api-error';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { MeasurementsApi } from '../measurements.api';
import {
  type FieldErrors,
  fieldLimits,
  FORM_FIELDS,
  type FormKind,
  formKinds,
  localDateTime,
  readForm,
  timeOfDay,
  type Typed,
} from './reading-form';
import { VeryHighNoticeComponent } from './very-high-notice.component';

/** Filled in by the drawer, so closing it any way tells what was saved. */
export interface ReadingDrawerResult {
  kind: MeasurementKind | undefined;
}

export interface ReadingDrawerData {
  kind: MeasurementKind;
  saved: ReadingDrawerResult;
}

/** Adds one reading by hand (docs/ux/05-screens.md, screen 5). */
@Component({
  selector: 'hh-reading-drawer',
  imports: [
    SaveDirective,
    FormsModule,
    TranslocoPipe,
    VeryHighNoticeComponent,
    LucideCircleExclamationPoint,
    LucideX,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reading-drawer.component.html',
  styleUrls: [
    './reading-drawer.component.css',
    '../segmented.css',
    '../../../shared/ui/drawer/drawer.css',
  ],
})
export class ReadingDrawerComponent {
  private readonly data = inject<ReadingDrawerData>(MAT_DIALOG_DATA);
  protected readonly ref = inject(MatDialogRef);
  private readonly api = inject(MeasurementsApi);
  private readonly toasts = inject(ToastService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly kinds = formKinds;
  protected readonly limits = fieldLimits;
  protected readonly kind = signal<FormKind>(
    this.data.kind === 'body_fat' ? 'weight' : this.data.kind,
  );
  protected readonly fields = computed(() => FORM_FIELDS[this.kind()]);
  protected readonly daily = computed(() => isDailyKind(this.kind()));
  protected readonly errors = signal<FieldErrors>({});
  protected readonly timeError = signal(false);
  protected readonly saving = signal(false);
  /** Set after saving a very high pressure: the notice takes the form's place. */
  protected readonly veryHigh = signal<MeasurementValues | null>(null);

  protected typed: Typed = {};
  protected readonly now = localDateTime(currentTime());
  protected when = this.now;
  protected readonly today = localToday();
  protected day = this.today;

  protected choose(kind: FormKind): void {
    this.kind.set(kind);
    this.errors.set({});
    this.timeError.set(false);
  }

  protected again(): void {
    this.typed = {};
    this.when = localDateTime(currentTime());
    this.veryHigh.set(null);
  }

  protected async submit(): Promise<void> {
    const { values, errors } = readForm(this.fields(), this.typed);
    const at = this.daily()
      ? timeOfDay(this.day, currentTime())
      : new Date(this.when);
    this.errors.set(errors);
    this.timeError.set(!(at.getTime() <= currentTime().getTime() + 60_000));
    const wrong = this.fields().find(({ name }) => errors[name])?.name;
    if (wrong || this.timeError()) {
      this.host.nativeElement
        .querySelector<HTMLElement>(`#reading-${wrong ?? 'when'}`)
        ?.focus();
      return;
    }
    if (this.saving()) return;
    this.saving.set(true);
    try {
      await this.api.add({ measuredAt: at.toISOString(), values });
    } catch (error) {
      this.toasts.show(`errors.${toClientError(error).code}`);
      return;
    } finally {
      this.saving.set(false);
    }
    this.data.saved.kind = this.kind();
    if (isVeryHighPressure(values)) {
      this.veryHigh.set(values);
      return;
    }
    this.toasts.show('measurements.form.saved');
    this.ref.close();
  }
}
