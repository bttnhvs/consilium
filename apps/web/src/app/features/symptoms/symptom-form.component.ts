import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  type SymptomDto,
  type SymptomInput,
  type SymptomSavedDto,
  type SymptomSeverity,
  symptomSeverities,
  type UrgentKind,
} from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { SaveDirective } from '../../core/demo/save.directive';
import { LucideCircleExclamationPoint } from '@lucide/angular';
import { localToday } from '../../core/dates';
import { UrgentNoticeComponent } from '../consult/components/urgent-notice.component';
import { parseTags } from './symptom-view';
import { SymptomsStore } from './symptoms.store';

/**
 * One diary entry, new or edited. The entry is saved either way; words of an
 * emergency bring up the fixed notice under it.
 */
@Component({
  selector: 'hh-symptom-form',
  imports: [
    SaveDirective,
    FormsModule,
    TranslocoPipe,
    UrgentNoticeComponent,
    LucideCircleExclamationPoint,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './symptom-form.component.html',
  styleUrl: '../../shared/ui/forms/form.css',
  styles: `
    textarea.input {
      padding-block: 10px;
      resize: vertical;
    }
  `,
})
export class SymptomFormComponent {
  /** Null for a new entry. */
  readonly item = input<SymptomDto | null>(null);
  /** Emitted when there is nothing more to read in the form. */
  readonly saved = output();

  protected readonly store = inject(SymptomsStore);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly today = localToday();
  protected readonly severities = symptomSeverities;
  /** The page and the drawer can be open together. */
  protected readonly id = computed(() =>
    this.item() ? 'symptom-edit' : 'symptom',
  );
  protected readonly text = linkedSignal(() => this.item()?.text ?? '');
  protected readonly severity = linkedSignal<SymptomSeverity>(
    () => this.item()?.severity ?? 'mild',
  );
  protected readonly tags = linkedSignal(
    () => this.item()?.tags.join(', ') ?? '',
  );
  protected readonly date = linkedSignal(() => this.item()?.date ?? this.today);

  protected readonly textError = signal(false);
  protected readonly dateError = signal(false);
  protected readonly urgent = signal<UrgentKind | null>(null);

  protected async submit(): Promise<void> {
    const text = this.text().trim();
    const date = this.date();
    this.textError.set(text === '');
    this.dateError.set(date === '' || date > this.today);
    if (this.textError() || this.dateError()) {
      const field = this.textError() ? 'text' : 'date';
      this.host.nativeElement
        .querySelector<HTMLElement>(`#${this.id()}-${field}`)
        ?.focus();
      return;
    }
    const input: SymptomInput = {
      text,
      date,
      severity: this.severity(),
      tags: parseTags(this.tags()),
    };
    const id = this.item()?.id;
    let urgent: UrgentKind | null = null;
    const saved = await this.store.change(async (api) => {
      const answer = id
        ? await api.put<SymptomSavedDto>(`/symptoms/${id}`, input)
        : await api.post<SymptomSavedDto>('/symptoms', input);
      urgent = answer.urgent;
    }, 'symptoms.saved');
    if (!saved) return;
    this.urgent.set(urgent);
    if (!id) {
      this.text.set('');
      this.tags.set('');
      this.severity.set('mild');
      this.date.set(this.today);
    }
    if (!urgent) this.saved.emit();
  }
}
