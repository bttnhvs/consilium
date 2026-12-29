import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatDialogRef } from '@angular/material/dialog';
import {
  type DateOrder,
  dateOrders,
  type ImportOptions,
  type ImportPreviewDto,
  type ImportRole,
  importRoles,
  MAX_IMPORT_BYTES,
  type MeasurementKind,
  measurementKinds,
  KIND_METRIC,
} from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  LucideCheck,
  LucideCopyCheck,
  LucideTriangleExclamationPoint,
  LucideUpload,
  LucideX,
} from '@lucide/angular';
import { toClientError } from '../../../core/api/api-error';
import { LanguageService } from '../../../core/i18n/language.service';
import { WhenPipe } from '../../../shared/ui/format/when.pipe';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { mainText } from '../measurement-view';
import { MeasurementsApi } from '../measurements.api';

/**
 * Imports a CSV file in two steps: choose, then check. Nothing is stored
 * before the last button (docs/ux/05-screens.md, screen 5).
 */
@Component({
  selector: 'hh-import-drawer',
  imports: [
    FormsModule,
    TranslocoPipe,
    WhenPipe,
    LucideCheck,
    LucideCopyCheck,
    LucideTriangleExclamationPoint,
    LucideUpload,
    LucideX,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './import-drawer.component.html',
  styleUrls: [
    './import-drawer.component.css',
    '../../../shared/ui/drawer/drawer.css',
  ],
})
export class ImportDrawerComponent {
  protected readonly ref = inject(MatDialogRef);
  private readonly api = inject(MeasurementsApi);
  private readonly toasts = inject(ToastService);
  private readonly locale = inject(LanguageService).locale;

  protected readonly roles = importRoles;
  protected readonly orders = dateOrders;
  protected readonly file = signal<File | null>(null);
  protected readonly preview = signal<ImportPreviewDto | null>(null);
  protected readonly busy = signal(false);
  /** i18n key. */
  protected readonly error = signal<string | null>(null);

  private options: ImportOptions = {
    timeZone: new Intl.DateTimeFormat().resolvedOptions().timeZone,
  };

  protected readonly orderMissing = computed(() => {
    const preview = this.preview();
    return !!preview?.dateOrderNeeded && !preview.dateOrder;
  });
  protected readonly hasDate = computed(
    () => this.preview()?.columns.some((c) => c.role === 'when') ?? false,
  );
  protected readonly canSave = computed(
    () =>
      !this.busy() && !this.orderMissing() && (this.preview()?.fresh ?? 0) > 0,
  );
  /** Columns of the small table: only the kinds the file has. */
  protected readonly sampleKinds = computed((): MeasurementKind[] => {
    const sample = this.preview()?.sample ?? [];
    return measurementKinds.filter((kind) =>
      sample.some((row) => row.values[KIND_METRIC[kind]] !== undefined),
    );
  });
  protected readonly sample = computed(() =>
    (this.preview()?.sample ?? []).map((row) => ({
      at: row.measuredAt,
      cells: this.sampleKinds().map((kind) =>
        mainText(kind, row.values, this.locale()),
      ),
    })),
  );

  protected choose(input: HTMLInputElement): void {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      this.error.set('measurements.import.tooLarge');
      return;
    }
    this.file.set(file);
    this.options = { timeZone: this.options.timeZone };
    void this.check();
  }

  protected setRole(index: number, role: ImportRole): void {
    const columns = this.preview()?.columns ?? [];
    this.options.roles = columns.map((column, i) =>
      // Two columns cannot be the same thing: the other one is left out.
      i === index ? role : column.role === role ? 'skip' : column.role,
    );
    void this.check();
  }

  protected setOrder(order: DateOrder): void {
    this.options.dateOrder = order;
    void this.check();
  }

  protected async save(): Promise<void> {
    const file = this.file();
    if (!file || !this.canSave()) return;
    this.busy.set(true);
    try {
      const { imported } = await this.api.import(file, this.options);
      this.toasts.show('measurements.import.done', { count: imported });
      this.ref.close(true);
    } catch (error) {
      this.fail(error);
    } finally {
      this.busy.set(false);
    }
  }

  private async check(): Promise<void> {
    const file = this.file();
    if (!file) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      this.preview.set(await this.api.previewImport(file, this.options));
    } catch (error) {
      this.preview.set(null);
      this.fail(error);
    } finally {
      this.busy.set(false);
    }
  }

  private fail(error: unknown): void {
    const { code } = toClientError(error);
    this.error.set(
      code === 'unsupported_file'
        ? 'measurements.import.unsupported'
        : `errors.${code}`,
    );
  }
}
