import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  type VisitPart,
  visitParts,
  type VisitQuestionInput,
} from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucidePlus, LucideShieldCheck, LucideX } from '@lucide/angular';
import { LanguageService } from '../../core/i18n/language.service';
import { ErrorStateComponent } from '../../shared/ui/states/error-state.component';
import { SkeletonComponent } from '../../shared/ui/states/skeleton.component';
import { inPhoneApp } from '../devices/health-connect';
import { VisitStore } from './visit.store';

/** docs/ux/05-screens.md, Vizit-felkészítő. Stored data only, no AI. */
@Component({
  selector: 'hh-visit-page',
  imports: [
    FormsModule,
    TranslocoPipe,
    ErrorStateComponent,
    SkeletonComponent,
    LucidePlus,
    LucideShieldCheck,
    LucideX,
  ],
  providers: [VisitStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './visit.page.html',
  styleUrl: './visit.page.css',
})
export class VisitPage {
  protected readonly store = inject(VisitStore);
  private readonly locale = inject(LanguageService).locale;
  private readonly document = inject(DOCUMENT);
  /** The web view of the Android app cannot save a file. */
  protected readonly canDownload = !inPhoneApp();

  protected readonly parts = visitParts;
  protected readonly skeleton = [{ height: 220 }, { height: 360 }];
  protected readonly question = signal('');
  private readonly hidden = signal<ReadonlySet<VisitPart>>(new Set());

  protected readonly chosen = computed(() =>
    visitParts.filter((part) => !this.hidden().has(part)),
  );
  protected readonly sections = computed(() =>
    (this.store.data()?.sections ?? []).filter(
      ({ part, lines }) => lines.length > 0 && !this.hidden().has(part),
    ),
  );

  constructor() {
    // The server words the page, so another language is another page.
    effect(() => {
      const path = `/visit-summary?locale=${this.locale()}`;
      untracked(() => void this.store.load(path));
    });
  }

  protected toggle(part: VisitPart): void {
    this.hidden.update((hidden) => {
      const next = new Set(hidden);
      if (!next.delete(part)) next.add(part);
      return next;
    });
  }

  protected async add(): Promise<void> {
    const question: VisitQuestionInput = {
      text: this.question().trim(),
      fromConsult: false,
    };
    if (!question.text) return;
    const added = await this.store.change(
      (api) => api.post('/visit-questions', question),
      null,
    );
    if (added) this.question.set('');
  }

  protected remove(id: string): void {
    void this.store.change((api) => api.delete(`/visit-questions/${id}`), null);
  }

  protected async download(): Promise<void> {
    await this.store.change(async (api) => {
      const pdf = await api.postForFile('/export/visit-summary', {
        locale: this.locale(),
        parts: this.chosen(),
      });
      const url = URL.createObjectURL(pdf);
      const link = this.document.createElement('a');
      link.href = url;
      link.download = 'consilium-vizit.pdf';
      link.click();
      // The download has its own copy by then.
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    }, 'visit.downloaded');
  }
}
