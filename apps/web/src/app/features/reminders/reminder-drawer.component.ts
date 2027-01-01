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
  type ReminderDto,
  type ReminderInput,
  reminderKinds,
  reminderRepeats,
} from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { SaveDirective } from '../../core/demo/save.directive';
import { LucideCircleExclamationPoint } from '@lucide/angular';
import { ConfirmDialogService } from '../../shared/ui/confirm-dialog/confirm-dialog.service';
import { DrawerFrameComponent } from '../../shared/ui/drawer/drawer-frame.component';
import { RemindersStore } from './reminders.store';

/** Adds or edits a reminder; stays open when saving fails. */
@Component({
  selector: 'hh-reminder-drawer',
  imports: [
    SaveDirective,
    FormsModule,
    TranslocoPipe,
    DrawerFrameComponent,
    LucideCircleExclamationPoint,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reminder-drawer.component.html',
  styleUrl: '../../shared/ui/forms/form.css',
})
export class ReminderDrawerComponent {
  protected readonly item = inject<ReminderDto | null>(MAT_DIALOG_DATA);
  protected readonly store = inject(RemindersStore);
  private readonly ref = inject(MatDialogRef);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly kinds = reminderKinds;
  protected readonly repeats = reminderRepeats;
  protected readonly titleError = signal(false);
  protected readonly dateError = signal(false);

  protected kind: ReminderInput['kind'] = this.item?.kind ?? 'checkup';
  protected title = this.item?.title ?? '';
  protected dueOn = this.item?.dueOn ?? '';
  protected repeatMonths: ReminderInput['repeatMonths'] =
    this.item?.repeatMonths ?? 0;
  protected note = this.item?.note ?? '';

  protected async submit(): Promise<void> {
    const title = this.title.trim();
    this.titleError.set(title === '');
    this.dateError.set(this.dueOn === '');
    if (this.titleError() || this.dateError()) {
      const id = this.titleError() ? 'reminder-title' : 'reminder-date';
      this.host.nativeElement.querySelector<HTMLElement>(`#${id}`)?.focus();
      return;
    }
    const input: ReminderInput = {
      kind: this.kind,
      title,
      dueOn: this.dueOn,
      repeatMonths: this.repeatMonths,
      note: this.note.trim() || null,
      sourceDocumentId: this.item?.sourceDocumentId ?? null,
    };
    const id = this.item?.id;
    const saved = await this.store.change(
      (api) =>
        id ? api.put(`/reminders/${id}`, input) : api.post('/reminders', input),
      'reminders.saved',
    );
    if (saved) this.ref.close();
  }

  protected async remove(id: string): Promise<void> {
    const confirmed = await this.confirm.ask({
      title: 'reminders.delete.title',
      text: 'reminders.delete.text',
      confirm: 'reminders.delete.confirm',
    });
    if (!confirmed) return;
    const deleted = await this.store.change(
      (api) => api.delete(`/reminders/${id}`),
      'reminders.deleted',
    );
    if (deleted) this.ref.close();
  }
}
