import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  type DocumentDetailDto,
  type DocumentFieldDto,
  type EditableField,
  docTypes,
  specialties,
} from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucidePencil } from '@lucide/angular';
import { HuDatePipe } from '../../../shared/ui/format/hu-date.pipe';

export interface FieldSave {
  field: EditableField;
  value: string | null;
}

interface FieldRow {
  field: EditableField;
  data: DocumentFieldDto;
  kind: 'text' | 'date' | 'docType' | 'specialty';
}

/** Order on the screen (docs/ux/05-screens.md, screen 3). */
const ROWS: { field: EditableField; kind: FieldRow['kind'] }[] = [
  { field: 'title', kind: 'text' },
  { field: 'docType', kind: 'docType' },
  { field: 'documentDate', kind: 'date' },
  { field: 'institution', kind: 'text' },
  { field: 'doctor', kind: 'text' },
  { field: 'specialty', kind: 'specialty' },
];

/**
 * hh-extracted-field list: low confidence gets the low-confidence
 * background and "Bizonytalan kiolvasás"; after an edit "Kézzel javítva".
 */
@Component({
  selector: 'hh-extracted-fields',
  imports: [FormsModule, TranslocoPipe, HuDatePipe, LucidePencil],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './extracted-fields.component.html',
  styleUrl: './extracted-fields.component.css',
})
export class ExtractedFieldsComponent {
  readonly fields = input.required<DocumentDetailDto['fields']>();
  readonly saving = input(false);
  readonly save = output<FieldSave>();

  protected readonly docTypes = docTypes;
  protected readonly specialties = specialties;
  protected readonly editing = signal<EditableField | null>(null);
  protected draft = '';

  protected readonly rows = computed<FieldRow[]>(() =>
    ROWS.map(({ field, kind }) => ({
      field,
      kind,
      data: this.fields()[field],
    })),
  );
  protected readonly lowCount = computed(
    () =>
      this.rows().filter((r) => !r.data.edited && r.data.confidence === 'low')
        .length,
  );

  protected startEdit(row: FieldRow): void {
    this.draft = row.data.value ?? '';
    this.editing.set(row.field);
  }

  protected cancel(): void {
    this.editing.set(null);
  }

  protected submit(field: EditableField): void {
    const value = this.draft.trim();
    this.save.emit({ field, value: value === '' ? null : value });
    this.editing.set(null);
  }
}
