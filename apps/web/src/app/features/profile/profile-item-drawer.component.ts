import { currentTime } from '../../core/dates';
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
  type AllergyDto,
  allergySeverities,
  type ConditionDto,
  conditionStatuses,
} from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { SaveDirective } from '../../core/demo/save.directive';
import { LucideCircleExclamationPoint, LucideX } from '@lucide/angular';
import { ProfileStore } from './profile.store';
import { parseWhole } from './profile-rules';

export type ProfileItemData =
  | { kind: 'condition'; item: ConditionDto | null }
  | { kind: 'allergy'; item: AllergyDto | null };

/**
 * Adds or edits one condition or allergy. Stays open when saving fails, so
 * nothing typed is lost.
 */
@Component({
  selector: 'hh-profile-item-drawer',
  imports: [
    SaveDirective,
    FormsModule,
    TranslocoPipe,
    LucideCircleExclamationPoint,
    LucideX,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './profile-item-drawer.component.html',
  styleUrls: [
    '../../shared/ui/forms/form.css',
    '../../shared/ui/drawer/drawer.css',
  ],
})
export class ProfileItemDrawerComponent {
  protected readonly data = inject<ProfileItemData>(MAT_DIALOG_DATA);
  protected readonly ref = inject(MatDialogRef);
  protected readonly store = inject(ProfileStore);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly statuses = conditionStatuses;
  protected readonly severities = allergySeverities;
  protected readonly keys =
    this.data.kind === 'condition'
      ? {
          group: 'profile.conditions',
          name: 'profile.conditions.name',
          hint: 'profile.conditions.nameHint',
          error: 'profile.conditions.nameError',
        }
      : {
          group: 'profile.allergies',
          name: 'profile.allergies.substance',
          hint: 'profile.allergies.substanceHint',
          error: 'profile.allergies.substanceError',
        };
  protected readonly titleKey = computed(
    () => `${this.keys.group}.${this.data.item ? 'editTitle' : 'addTitle'}`,
  );

  protected readonly nameError = signal(false);
  protected readonly sinceError = signal(false);

  protected name = '';
  protected status: ConditionDto['status'] = 'active';
  protected since = '';
  protected reaction = '';
  protected severity: AllergyDto['severity'] = null;

  constructor() {
    const { data } = this;
    if (data.kind === 'condition' && data.item) {
      this.name = data.item.name;
      this.status = data.item.status;
      this.since = String(data.item.sinceYear ?? '');
    } else if (data.kind === 'allergy' && data.item) {
      this.name = data.item.substance;
      this.reaction = data.item.reaction ?? '';
      this.severity = data.item.severity;
    }
  }

  protected async submit(): Promise<void> {
    const { data } = this;
    const name = this.name.trim();
    const sinceYear = parseWhole(this.since, 1900, currentTime().getFullYear());
    this.nameError.set(name === '');
    this.sinceError.set(sinceYear === 'invalid');
    if (name === '' || sinceYear === 'invalid') {
      const id = name === '' ? 'item-name' : 'item-since';
      this.host.nativeElement.querySelector<HTMLElement>(`#${id}`)?.focus();
      return;
    }
    if (this.store.saving()) return;
    const id = data.item?.id ?? null;
    const saved = await this.store.change(
      (api) =>
        data.kind === 'condition'
          ? api.saveCondition(id, {
              name,
              status: this.status,
              sinceYear,
              // A renamed condition is no longer what the code stands for.
              icd10Code: data.item?.name === name ? data.item.icd10Code : null,
              sourceDocumentId: data.item?.sourceDocumentId ?? null,
            })
          : api.saveAllergy(id, {
              substance: name,
              reaction: this.reaction.trim() || null,
              severity: this.severity,
            }),
      'profile.saved',
    );
    if (saved) this.ref.close();
  }
}
