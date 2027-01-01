import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import type { SymptomDto } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { DrawerFrameComponent } from '../../shared/ui/drawer/drawer-frame.component';
import { SymptomFormComponent } from './symptom-form.component';

@Component({
  selector: 'hh-symptom-drawer',
  imports: [TranslocoPipe, DrawerFrameComponent, SymptomFormComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <hh-drawer-frame [heading]="'symptoms.editTitle' | transloco">
      <div class="panel panel-pad">
        <hh-symptom-form [item]="item" (saved)="ref.close()" />
      </div>
    </hh-drawer-frame>
  `,
})
export class SymptomDrawerComponent {
  protected readonly item = inject<SymptomDto>(MAT_DIALOG_DATA);
  protected readonly ref = inject(MatDialogRef);
}
