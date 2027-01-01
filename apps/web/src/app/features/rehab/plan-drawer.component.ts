import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  type OnInit,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import type {
  DocumentListDto,
  RehabPlanDto,
  RehabPlanInput,
} from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { SaveDirective } from '../../core/demo/save.directive';
import { LucideCircleExclamationPoint } from '@lucide/angular';
import { ApiClient } from '../../core/api/api-client';
import { localToday } from '../../core/dates';
import { DrawerFrameComponent } from '../../shared/ui/drawer/drawer-frame.component';
import { RehabStore } from './rehab.store';

type Errors = Partial<Record<'title' | 'date', string>>;

/** Adds or edits a plan; stays open when saving fails. */
@Component({
  selector: 'hh-plan-drawer',
  imports: [
    SaveDirective,
    FormsModule,
    TranslocoPipe,
    DrawerFrameComponent,
    LucideCircleExclamationPoint,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './plan-drawer.component.html',
  styleUrl: '../../shared/ui/forms/form.css',
})
export class PlanDrawerComponent implements OnInit {
  protected readonly plan = inject<RehabPlanDto | null>(MAT_DIALOG_DATA);
  protected readonly store = inject(RehabStore);
  private readonly api = inject(ApiClient);
  private readonly ref = inject(MatDialogRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly today = localToday();
  protected readonly errors = signal<Errors>({});
  /** Until the list is read, the linked document alone. */
  protected readonly documents = signal<{ id: string; title: string }[]>(
    this.plan?.sourceDocumentId
      ? [{ id: this.plan.sourceDocumentId, title: this.plan.sourceTitle ?? '' }]
      : [],
  );

  protected title = this.plan?.title ?? '';
  protected startedOn = this.plan?.startedOn ?? this.today;
  protected sourceDocumentId = this.plan?.sourceDocumentId ?? null;
  protected note = this.plan?.note ?? '';

  async ngOnInit(): Promise<void> {
    try {
      const { items } = await this.api.get<DocumentListDto>('/documents');
      this.documents.set(items);
    } catch {
      // The source is optional; the plan can be saved without the list.
    }
  }

  protected async submit(): Promise<void> {
    const title = this.title.trim();
    const errors: Errors = {
      ...(!title && { title: 'rehab.planForm.titleError' }),
      ...((!this.startedOn || this.startedOn > this.today) && {
        date: 'rehab.planForm.startedOnError',
      }),
    };
    this.errors.set(errors);
    const first = Object.keys(errors)[0];
    if (first) {
      this.host.nativeElement
        .querySelector<HTMLElement>(`#plan-${first}`)
        ?.focus();
      return;
    }
    const input: RehabPlanInput = {
      title,
      startedOn: this.startedOn,
      sourceDocumentId: this.sourceDocumentId,
      note: this.note.trim() || null,
    };
    const id = this.plan?.id;
    const saved = await this.store.change(
      (api) =>
        id
          ? api.put(`/rehab-plans/${id}`, input)
          : api.post('/rehab-plans', input),
      'rehab.saved',
    );
    if (saved) this.ref.close();
  }
}
