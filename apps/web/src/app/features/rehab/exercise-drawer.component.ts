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
  MAX_TIMES_PER_DAY,
  type RehabExerciseDto,
  type RehabExerciseInput,
} from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { SaveDirective } from '../../core/demo/save.directive';
import { LucideCircleExclamationPoint } from '@lucide/angular';
import { ConfirmDialogService } from '../../shared/ui/confirm-dialog/confirm-dialog.service';
import { DrawerFrameComponent } from '../../shared/ui/drawer/drawer-frame.component';
import { RehabStore } from './rehab.store';

export interface ExerciseDrawerData {
  planId: string;
  /** Null for a new one. */
  item: RehabExerciseDto | null;
}

type Errors = Partial<Record<'name' | 'amount', string>>;

/** Adds or edits an exercise; stays open when saving fails. */
@Component({
  selector: 'hh-exercise-drawer',
  imports: [
    SaveDirective,
    FormsModule,
    TranslocoPipe,
    DrawerFrameComponent,
    LucideCircleExclamationPoint,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './exercise-drawer.component.html',
  styleUrl: '../../shared/ui/forms/form.css',
  styles: `
    textarea.input {
      height: auto;
      padding-block: 10px;
      resize: vertical;
    }
  `,
})
export class ExerciseDrawerComponent {
  private readonly data = inject<ExerciseDrawerData>(MAT_DIALOG_DATA);
  protected readonly item = this.data.item;
  protected readonly store = inject(RehabStore);
  private readonly ref = inject(MatDialogRef);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly times = Array.from(
    { length: MAX_TIMES_PER_DAY },
    (_, index) => index + 1,
  );
  protected readonly errors = signal<Errors>({});

  protected name = this.item?.name ?? '';
  protected amount = this.item?.amount ?? '';
  protected timesPerDay = this.item?.timesPerDay ?? 1;
  protected instructions = this.item?.instructions ?? '';

  protected async submit(): Promise<void> {
    const name = this.name.trim();
    const amount = this.amount.trim();
    const errors: Errors = {
      ...(!name && { name: 'rehab.form.nameError' }),
      ...(!amount && { amount: 'rehab.form.amountError' }),
    };
    this.errors.set(errors);
    const first = Object.keys(errors)[0];
    if (first) {
      this.host.nativeElement
        .querySelector<HTMLElement>(`#exercise-${first}`)
        ?.focus();
      return;
    }
    const input: RehabExerciseInput = {
      name,
      amount,
      timesPerDay: this.timesPerDay,
      instructions: this.instructions.trim() || null,
    };
    const id = this.item?.id;
    const saved = await this.store.change(
      (api) =>
        id
          ? api.put(`/rehab-exercises/${id}`, input)
          : api.post(`/rehab-plans/${this.data.planId}/exercises`, input),
      'rehab.saved',
    );
    if (saved) this.ref.close();
  }

  protected async end(id: string): Promise<void> {
    const confirmed = await this.confirm.ask({
      title: 'rehab.confirmEnd.title',
      text: 'rehab.confirmEnd.text',
      confirm: 'rehab.confirmEnd.confirm',
    });
    if (!confirmed) return;
    const ended = await this.store.change(
      (api) => api.delete(`/rehab-exercises/${id}`),
      'rehab.ended',
    );
    if (ended) this.ref.close();
  }
}
