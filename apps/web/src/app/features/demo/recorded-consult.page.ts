import { HttpClient } from '@angular/common/http';
import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  type OnDestroy,
  signal,
  untracked,
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import type {
  AnswerCitationDto,
  ConsultEvent,
  RecordingDto,
  RecordingsDto,
  TurnDto,
} from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  LucideChevronRight,
  LucideClock,
  LucideInfo,
  LucideMessageSquare,
  LucideRoute,
} from '@lucide/angular';
import { firstValueFrom } from 'rxjs';
import { AgentsService } from '../../core/agents/agents.service';
import { API_BASE } from '../../core/api/api-error';
import { EventStreamClient } from '../../core/api/event-stream';
import { drawerLayout } from '../../shared/ui/drawer/drawer-layout';
import { SpecialistCapComponent } from '../../shared/ui/specialist-cap/specialist-cap.component';
import { ErrorStateComponent } from '../../shared/ui/states/error-state.component';
import { SkeletonComponent } from '../../shared/ui/states/skeleton.component';
import {
  type ActivityRow,
  firstRows,
  nextRows,
} from '../consult/activity-view';
import { ActivityComponent } from '../consult/components/activity.component';
import { AnswerComponent } from '../consult/components/answer.component';
import { SeriesDrawerComponent } from '../consult/components/series-drawer.component';
import { SourceDrawerComponent } from '../consult/components/source-drawer.component';

const BASE = `${API_BASE}/recordings`;

/**
 * Konzultáció in the demo: questions to choose from instead of a composer,
 * and a recorded run that plays like a live one (docs/ux/05-screens.md).
 */
@Component({
  selector: 'hh-recorded-consult-page',
  imports: [
    TranslocoPipe,
    ActivityComponent,
    AnswerComponent,
    SpecialistCapComponent,
    ErrorStateComponent,
    SkeletonComponent,
    LucideChevronRight,
    LucideClock,
    LucideInfo,
    LucideMessageSquare,
    LucideRoute,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './recorded-consult.page.html',
  styleUrls: ['../consult/consult.page.css', './recorded-consult.page.css'],
})
export class RecordedConsultPage implements OnDestroy {
  /** `?q=`: the recording being watched; without it the list. */
  readonly q = input<string>();

  private readonly http = inject(HttpClient);
  private readonly streams = inject(EventStreamClient);
  private readonly agents = inject(AgentsService);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);

  protected readonly status = signal<'loading' | 'ready' | 'error'>('loading');
  private readonly items = signal<RecordingDto[]>([]);
  protected readonly rows = signal<ActivityRow[]>([]);
  protected readonly turn = signal<TurnDto | null>(null);
  protected readonly interrupted = signal(false);
  protected readonly skeleton = [{ height: 420 }];

  protected readonly questions = computed(() =>
    this.items().map((item) => ({
      ...item,
      name: this.agents.find(item.specialistId)?.name ?? null,
    })),
  );
  protected readonly current = computed(
    () => this.items().find(({ id }) => id === this.q()) ?? null,
  );

  private playing = new AbortController();

  constructor() {
    void this.agents.load();
    void this.load();
    effect(() => {
      const recording = this.current();
      untracked(() => void this.play(recording));
    });
  }

  ngOnDestroy(): void {
    this.playing.abort();
  }

  protected async load(): Promise<void> {
    this.status.set('loading');
    try {
      const { items } = await firstValueFrom(
        this.http.get<RecordingsDto>(BASE),
      );
      this.items.set(items);
      this.status.set('ready');
    } catch {
      this.status.set('error');
    }
  }

  protected open(id: string | null): void {
    void this.router.navigate([], { queryParams: id ? { q: id } : {} });
  }

  protected async play(recording: RecordingDto | null): Promise<void> {
    this.playing.abort();
    this.playing = new AbortController();
    const { signal } = this.playing;
    this.turn.set(null);
    this.interrupted.set(false);
    if (!recording) return;
    this.rows.set(firstRows(recording));
    this.document.querySelector('.main')?.scrollTo({ top: 0 });
    try {
      await this.streams.post(
        `${BASE}/${recording.id}/play`,
        null,
        (event: ConsultEvent) => {
          if (signal.aborted) return;
          if (event.type === 'done') this.turn.set(event.data);
          else this.rows.update((rows) => nextRows(rows, event));
        },
        signal,
      );
    } catch {
      // Told below: the answer did not arrive.
    }
    if (!signal.aborted && !this.turn()) this.interrupted.set(true);
  }

  protected openSource(source: AnswerCitationDto): void {
    const config = {
      data: source,
      ariaLabelledBy: 'drawer-title',
      restoreFocus: true,
      ...drawerLayout(this.document.defaultView),
    };
    if (source.type === 'measurements') {
      this.dialog.open(SeriesDrawerComponent, config);
    } else {
      this.dialog.open(SourceDrawerComponent, config);
    }
  }
}
