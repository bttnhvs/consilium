import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import type { AgentDto, AgentText } from '@consilium/shared';
import { firstValueFrom } from 'rxjs';
import { API_BASE } from '../api/api-error';
import { LanguageService } from '../i18n/language.service';

export interface AgentView extends AgentText {
  id: string;
  /** CSS value of the specialist's colour. */
  color: string;
}

/**
 * The specialists with their texts in the UI language. They come from the
 * server, so a new specialist appears here without a change.
 */
@Injectable({ providedIn: 'root' })
export class AgentsService {
  private readonly http = inject(HttpClient);
  private readonly locale = inject(LanguageService).locale;
  private readonly agents = signal<AgentDto[]>([]);
  private loading = false;

  readonly list = computed(() =>
    this.agents().map(({ id, color, text }): AgentView => ({
      ...text[this.locale()],
      id,
      color: `var(--hh-sp-${color})`,
    })),
  );
  private readonly byId = computed(
    () => new Map(this.list().map((agent) => [agent.id, agent])),
  );

  find(id: string | null | undefined): AgentView | null {
    return this.byId().get(id ?? '') ?? null;
  }

  /** Loads the list once; a failed try may be repeated. */
  async load(): Promise<void> {
    if (this.loading || this.agents().length > 0) return;
    this.loading = true;
    try {
      this.agents.set(
        await firstValueFrom(this.http.get<AgentDto[]>(`${API_BASE}/agents`)),
      );
    } catch {
      // Names stay empty; the next page that needs them tries again.
    } finally {
      this.loading = false;
    }
  }
}
