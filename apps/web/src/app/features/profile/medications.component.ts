import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import type { MedicationDto } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  LucideChevronDown,
  LucidePencil,
  LucidePlus,
  LucideX,
} from '@lucide/angular';
import { HuDatePipe } from '../../shared/ui/format/hu-date.pipe';
import { SpecialistCapComponent } from '../../shared/ui/specialist-cap/specialist-cap.component';

/** Medicines and supplements: what is taken now, past ones folded away. */
@Component({
  selector: 'hh-medications',
  imports: [
    NgTemplateOutlet,
    TranslocoPipe,
    HuDatePipe,
    SpecialistCapComponent,
    LucideChevronDown,
    LucidePencil,
    LucidePlus,
    LucideX,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './medications.component.html',
  styleUrls: ['./profile.page.css', './medications.component.css'],
})
export class MedicationsComponent {
  readonly items = input.required<MedicationDto[]>();
  readonly add = output();
  readonly edit = output<MedicationDto>();
  readonly remove = output<MedicationDto>();
  readonly askPharmacist = output();

  protected readonly current = computed(() =>
    this.items().filter(({ endDate }) => !endDate),
  );
  protected readonly past = computed(() =>
    this.items().filter(({ endDate }) => endDate),
  );
}
