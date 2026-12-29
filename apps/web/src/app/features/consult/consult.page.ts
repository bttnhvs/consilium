import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  linkedSignal,
  type OnInit,
  signal,
  untracked,
  viewChild,
  ViewContainerRef,
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import type {
  AnswerCitationDto,
  ConversationListItemDto,
} from '@consilium/shared';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import {
  LucideClock,
  LucideInfo,
  LucideMessageSquare,
  LucidePlus,
  LucideRefreshCw,
  LucideRoute,
  LucideTriangleExclamationPoint,
} from '@lucide/angular';
import type { ClientErrorCode } from '../../core/api/api-error';
import { AgentsService } from '../../core/agents/agents.service';
import { AuthStore } from '../../core/auth/auth.store';
import { LanguageService } from '../../core/i18n/language.service';
import { ConfirmDialogService } from '../../shared/ui/confirm-dialog/confirm-dialog.service';
import { drawerLayout } from '../../shared/ui/drawer/drawer-layout';
import { SpecialistCapComponent } from '../../shared/ui/specialist-cap/specialist-cap.component';
import { EmptyStateComponent } from '../../shared/ui/states/empty-state.component';
import { ErrorStateComponent } from '../../shared/ui/states/error-state.component';
import { SkeletonComponent } from '../../shared/ui/states/skeleton.component';
import { ToastService } from '../../shared/ui/toast/toast.service';
import { ConsentService } from '../documents/consent.service';
import { ActivityComponent } from './components/activity.component';
import { AnswerComponent } from './components/answer.component';
import { ComposerComponent } from './components/composer.component';
import { ConversationListComponent } from './components/conversation-list.component';
import {
  type HistoryAction,
  HistoryDrawerComponent,
} from './components/history-drawer.component';
import { SeriesDrawerComponent } from './components/series-drawer.component';
import { SourceDrawerComponent } from './components/source-drawer.component';
import { UrgentNoticeComponent } from './components/urgent-notice.component';
import { WhoAnswersComponent } from './components/who-answers.component';
import { ConsultStore } from './consult.store';

/** Router state of a link that suggests a question (never in the URL). */
export interface ConsultLinkState {
  draft?: string;
  /** Ask this specialist instead of the team. */
  specialist?: string;
}

/** docs/ux/05-screens.md, screen 4. */
@Component({
  selector: 'hh-consult-page',
  imports: [
    TranslocoPipe,
    ActivityComponent,
    AnswerComponent,
    ComposerComponent,
    ConversationListComponent,
    WhoAnswersComponent,
    SpecialistCapComponent,
    UrgentNoticeComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    SkeletonComponent,
    LucideClock,
    LucideInfo,
    LucidePlus,
    LucideRefreshCw,
    LucideRoute,
    LucideTriangleExclamationPoint,
  ],
  providers: [ConsultStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './consult.page.html',
  styleUrl: './consult.page.css',
})
export class ConsultPage implements OnInit {
  /** `?c=`: the open conversation; without it a new one. */
  readonly c = input<string>();

  protected readonly store = inject(ConsultStore);
  private readonly agents = inject(AgentsService);
  private readonly auth = inject(AuthStore);
  private readonly consent = inject(ConsentService);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly toasts = inject(ToastService);
  private readonly transloco = inject(TranslocoService);
  private readonly language = inject(LanguageService);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly container = inject(ViewContainerRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly window = inject(DOCUMENT).defaultView;
  private readonly composer = viewChild(ComposerComponent);

  protected readonly emptyIcon = LucideMessageSquare;
  protected readonly skeleton = [{ height: 48 }, { height: 260 }];
  protected readonly draft = signal('');
  /** Null: the team. */
  protected readonly specialist = computed(() =>
    this.agents.find(this.store.asked().specialistId),
  );
  protected readonly emptyText = computed(() => {
    const who = this.specialist();
    return who
      ? [`${who.role}.`, who.limit].filter(Boolean).join(' ')
      : this.translate('consult.empty.text');
  });
  protected readonly suggestions = computed(() => [
    this.specialist()?.ask ?? this.translate('consult.empty.suggestion.labs'),
    this.translate('consult.empty.suggestion.doctor'),
  ]);
  protected readonly composerText = computed(() => {
    const who = this.specialist();
    const key = who ? 'single' : 'consilium';
    const params = {
      name: who?.name.toLowerCase(),
      accusative: who?.accusative,
    };
    return {
      label: this.translate(`consult.composer.label.${key}`, params),
      placeholder: this.translate(
        `consult.composer.placeholder.${key}`,
        params,
      ),
    };
  });
  /** While the consent dialog is open. */
  private readonly asking = signal(false);
  protected readonly blocked = computed(
    () =>
      this.asking() || this.store.running() || this.store.status() !== 'ready',
  );
  protected readonly isNew = computed(
    () => this.store.status() === 'ready' && this.store.turns().length === 0,
  );
  /** Read out once when an answer arrives, not on opening old ones. */
  protected readonly announcement = linkedSignal<boolean, string>({
    source: this.store.running,
    computation: (running, previous) =>
      !running && previous?.source && this.store.turns().length > 0
        ? `consult.announce.${this.store.turns().at(-1)?.status}`
        : '',
  });

  constructor() {
    const state = this.router.currentNavigation()?.extras.state as
      ConsultLinkState | undefined;
    if (state?.draft) this.draft.set(state.draft);
    if (state?.specialist) {
      this.store.choose({ mode: 'single', specialistId: state.specialist });
    }
    effect(() => {
      const id = this.c() ?? null;
      untracked(() => {
        // A conversation that was just created is already on screen.
        if (id !== this.store.conversationId()) void this.store.open(id);
      });
    });
  }

  ngOnInit(): void {
    void this.store.loadList();
    void this.agents.load();
  }

  protected async ask(question: string): Promise<void> {
    if (this.blocked()) return;
    this.asking.set(true);
    const allowed = await this.consent.ensure();
    this.asking.set(false);
    if (!allowed) return;
    this.draft.set('');
    const run = this.store.ask(question, (id) => {
      void this.router.navigate([], { queryParams: { c: id } });
    });
    this.scrollToLastQuestion();
    const code = await run;
    if (code) {
      this.explain(code);
      // Nothing typed is lost.
      if (!this.draft()) this.draft.set(question);
    }
  }

  protected async retry(turnId: string): Promise<void> {
    if (this.blocked() || !(await this.consent.ensure())) return;
    const code = await this.store.retry(turnId);
    if (code) this.explain(code);
  }

  protected startNew(): void {
    this.draft.set('');
    void this.router.navigate([], { queryParams: {} });
    this.composer()?.focus();
  }

  protected openConversation(id: string): void {
    void this.router.navigate([], { queryParams: { c: id } });
  }

  protected async remove(item: ConversationListItemDto): Promise<void> {
    const confirmed = await this.confirm.ask({
      title: 'consult.delete.title',
      text: 'consult.delete.text',
      confirm: 'consult.delete.confirm',
      params: { title: item.title },
    });
    if (!confirmed) return;
    if (!(await this.store.remove(item.id))) {
      this.toasts.show('consult.delete.failed');
      return;
    }
    this.toasts.show('consult.delete.done');
    if (item.id === this.store.conversationId()) this.startNew();
  }

  protected openSource(source: AnswerCitationDto): void {
    const config = {
      data: source,
      ariaLabelledBy: 'drawer-title',
      restoreFocus: true,
      ...drawerLayout(this.window),
    };
    if (source.type === 'measurements') {
      this.dialog.open(SeriesDrawerComponent, config);
    } else {
      this.dialog.open(SourceDrawerComponent, config);
    }
  }

  protected openHistory(): void {
    this.dialog
      .open<HistoryDrawerComponent, undefined, HistoryAction>(
        HistoryDrawerComponent,
        {
          ariaLabelledBy: 'drawer-title',
          restoreFocus: true,
          viewContainerRef: this.container,
          injector: this.injector,
          ...drawerLayout(this.window),
        },
      )
      .afterClosed()
      .subscribe((action) => {
        if (action?.kind === 'open') this.openConversation(action.id);
        if (action?.kind === 'remove') void this.remove(action.item);
      });
  }

  /** Read inside a computed, it follows the language of the UI. */
  private translate(key: string, params?: Record<string, unknown>): string {
    this.language.locale();
    return this.transloco.translate(key, params);
  }

  private explain(code: ClientErrorCode): void {
    if (code === 'consent_required') this.auth.consentExpired();
    this.toasts.show(code === 'conflict' ? 'consult.busy' : `errors.${code}`);
  }

  private scrollToLastQuestion(): void {
    afterNextRender(
      () => {
        const questions = this.host.nativeElement.querySelectorAll('.question');
        questions[questions.length - 1]?.scrollIntoView({ block: 'start' });
      },
      { injector: this.injector },
    );
  }
}
