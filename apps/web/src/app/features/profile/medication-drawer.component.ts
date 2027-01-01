import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import {
  type MedicationDto,
  type MedicationInput,
  medicationKinds,
  type MedicationSuggestionDto,
} from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { SaveDirective } from '../../core/demo/save.directive';
import { LucideCircleExclamationPoint, LucideX } from '@lucide/angular';
import { SourceLinkComponent } from '../../shared/ui/source-link/source-link.component';
import { ProfileStore } from './profile.store';

export interface MedicationDrawerData {
  item: MedicationDto | null;
  /** Read from a document: filled in for the user to check. */
  suggestion: MedicationSuggestionDto | null;
}

/** Adds or edits a medicine or supplement (docs/ux/05-screens.md, 10). */
@Component({
  selector: 'hh-medication-drawer',
  imports: [
    SaveDirective,
    FormsModule,
    TranslocoPipe,
    SourceLinkComponent,
    LucideCircleExclamationPoint,
    LucideX,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './medication-drawer.component.html',
  styleUrls: [
    '../../shared/ui/forms/form.css',
    '../../shared/ui/drawer/drawer.css',
  ],
})
export class MedicationDrawerComponent {
  protected readonly data = inject<MedicationDrawerData>(MAT_DIALOG_DATA);
  protected readonly ref = inject(MatDialogRef);
  protected readonly store = inject(ProfileStore);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly kinds = medicationKinds;
  protected readonly nameError = signal(false);
  protected readonly datesError = signal(false);

  private readonly initial = this.data.item ?? this.data.suggestion;
  protected name = this.initial?.name ?? '';
  protected dose = this.initial?.dose ?? '';
  protected schedule = this.initial?.schedule ?? '';
  protected kind: MedicationInput['kind'] = this.data.item?.kind ?? 'drug';
  protected activeIngredient = this.data.item?.activeIngredient ?? '';
  protected startDate = this.data.item?.startDate ?? '';
  protected endDate = this.data.item?.endDate ?? '';

  protected async submit(): Promise<void> {
    const name = this.name.trim();
    const { startDate, endDate } = this;
    this.nameError.set(name === '');
    this.datesError.set(!!startDate && !!endDate && endDate < startDate);
    if (this.nameError() || this.datesError()) {
      const id = this.nameError() ? 'medication-name' : 'medication-end';
      this.host.nativeElement.querySelector<HTMLElement>(`#${id}`)?.focus();
      return;
    }
    if (this.store.saving()) return;
    const { item, suggestion } = this.data;
    const saved = await this.store.change(async (api) => {
      await api.saveMedication(item?.id ?? null, {
        name,
        kind: this.kind,
        activeIngredient: this.activeIngredient.trim() || null,
        dose: this.dose.trim() || null,
        schedule: this.schedule.trim() || null,
        startDate: startDate || null,
        endDate: endDate || null,
      });
      // Saved under another name it would be offered again.
      if (suggestion && suggestion.name !== name) {
        await api.dismissSuggestion(suggestion.key);
      }
    }, 'profile.saved');
    if (saved) this.ref.close();
  }
}
