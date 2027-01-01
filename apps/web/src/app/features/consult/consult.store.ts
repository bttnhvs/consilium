import { currentTime } from '../../core/dates';
import { computed, inject } from '@angular/core';
import type {
  ConsultEvent,
  ConversationInput,
  ConversationListItemDto,
  TurnDto,
} from '@consilium/shared';
import {
  patchState,
  signalStore,
  withComputed,
  withHooks,
  withMethods,
  withState,
} from '@ngrx/signals';
import { type ClientErrorCode, toClientError } from '../../core/api/api-error';
import {
  type ActivityRow,
  type Asked,
  firstRows,
  nextRows,
} from './activity-view';
import { ConsultApi } from './consult.api';

type Status = 'loading' | 'ready' | 'error';

/** The question being answered, as the live events describe it. */
export interface LiveRun {
  turnId: string;
  rows: ActivityRow[];
}

interface ConsultState {
  listStatus: Status;
  items: ConversationListItemDto[];
  dailyLimit: number;
  remaining: number | null;
  status: Status;
  /** Null: a new conversation that is not saved yet. */
  conversationId: string | null;
  /** Fixed once the conversation is saved. */
  asked: Asked;
  turns: TurnDto[];
  live: LiveRun | null;
}

const initialState: ConsultState = {
  listStatus: 'loading',
  items: [],
  dailyLimit: 0,
  remaining: null,
  status: 'ready',
  conversationId: null,
  asked: { mode: 'consilium', specialistId: null },
  turns: [],
  live: null,
};

/** Until the server has stored the question and given it an id. */
const UNSAVED = 'unsaved';
/** How often to look for the answer when there is no live stream. */
export const POLL_MS = 3000;

/** Conversations with the agents. Provided by the page. */
export const ConsultStore = signalStore(
  withState(initialState),
  withComputed(({ turns, remaining }) => ({
    running: computed(() => turns().some((turn) => turn.status === 'running')),
    limitReached: computed(() => remaining() === 0),
  })),
  withMethods((store, api = inject(ConsultApi)) => {
    /** Aborted when another conversation is opened or the page is left. */
    let view = new AbortController();

    const leave = (): AbortSignal => {
      view.abort();
      view = new AbortController();
      return view.signal;
    };

    const updateTurn = (id: string, changes: Partial<TurnDto>) =>
      patchState(store, ({ turns }) => ({
        turns: turns.map((turn) =>
          turn.id === id ? { ...turn, ...changes } : turn,
        ),
      }));

    const loadList = async () => {
      try {
        const { items, dailyLimit, remaining } = await api.list();
        patchState(store, {
          listStatus: 'ready',
          items,
          dailyLimit,
          remaining,
        });
      } catch {
        if (store.listStatus() !== 'ready') {
          patchState(store, { listStatus: 'error' });
        }
      }
    };

    /** The run goes on without us: ask for its result now and then. */
    const poll = async (id: string, signal: AbortSignal) => {
      patchState(store, { live: null });
      while (!signal.aborted && store.running()) {
        await new Promise((resolve) => setTimeout(resolve, POLL_MS));
        if (signal.aborted) return;
        try {
          const { turns } = await api.get(id);
          if (!signal.aborted) patchState(store, { turns });
        } catch (error) {
          if (toClientError(error).status !== 0) return;
        }
      }
      if (!signal.aborted) await loadList();
    };

    /**
     * Shows a run live. Resolves to an error code when it did not start,
     * else to null.
     */
    const follow = async (
      id: string,
      turnId: string,
      signal: AbortSignal,
      start: (next: (event: ConsultEvent) => void) => Promise<void>,
    ): Promise<ClientErrorCode | null> => {
      let current = turnId;
      let started = false;
      const next = (event: ConsultEvent) => {
        if (signal.aborted) return;
        if (!started) {
          started = true;
          updateTurn(current, { id: event.runId });
          current = event.runId;
          patchState(store, {
            live: { turnId: current, rows: firstRows(store.asked()) },
          });
        }
        switch (event.type) {
          case 'safety_notice':
            updateTurn(current, { urgent: event.data.kind });
            break;
          case 'done':
          case 'error':
            updateTurn(current, event.data);
            break;
          default:
            patchState(store, ({ live }) => ({
              live: live && { ...live, rows: nextRows(live.rows, event) },
            }));
        }
      };
      try {
        await start(next);
      } catch (error) {
        if (!started) {
          return signal.aborted ? null : toClientError(error).code;
        }
        // The connection broke, not the run: poll for its result.
      }
      if (!signal.aborted) {
        if (store.running()) {
          void poll(id, signal);
        } else {
          patchState(store, { live: null });
          void loadList();
        }
      }
      return null;
    };

    return {
      loadList,

      /** Who answers in the new conversation. */
      choose: (asked: Asked): void => patchState(store, { asked }),

      /** Null opens an empty page for a new conversation. */
      async open(id: string | null): Promise<void> {
        if (id !== null && id === store.conversationId()) return;
        const signal = leave();
        patchState(store, {
          conversationId: id,
          turns: [],
          live: null,
          status: id ? 'loading' : 'ready',
        });
        if (!id) return;
        try {
          const { turns, mode, specialistId } = await api.get(id);
          if (signal.aborted) return;
          const asked = { mode, specialistId };
          patchState(store, { turns, asked, status: 'ready' });
          if (store.running()) void poll(id, signal);
        } catch {
          if (!signal.aborted) patchState(store, { status: 'error' });
        }
      },

      async reload(): Promise<void> {
        const id = store.conversationId();
        patchState(store, { conversationId: null });
        await this.open(id);
      },

      /**
       * Sends a question; `opened` gets the id of a new conversation.
       * Resolves when the run is over, to an error code if it never began.
       */
      async ask(
        question: string,
        opened: (id: string) => void,
      ): Promise<ClientErrorCode | null> {
        const { signal } = view;
        patchState(store, ({ turns }) => ({
          turns: [
            ...turns,
            {
              id: UNSAVED,
              question,
              status: 'running' as const,
              failure: null,
              urgent: null,
              answer: null,
              createdAt: currentTime().toISOString(),
            },
          ],
          live: { turnId: UNSAVED, rows: firstRows(store.asked()) },
        }));
        let id = store.conversationId();
        let code: ClientErrorCode | null;
        try {
          if (!id) {
            ({ id } = await api.create({
              question,
              ...store.asked(),
            } satisfies ConversationInput));
            if (signal.aborted) return null;
            patchState(store, { conversationId: id });
            opened(id);
          }
          const conversationId = id;
          code = await follow(conversationId, UNSAVED, signal, (next) =>
            api.ask(conversationId, question, next, signal),
          );
        } catch (error) {
          code = toClientError(error).code;
        }
        if (code && !signal.aborted) {
          patchState(store, ({ turns, remaining }) => ({
            turns: turns.filter((turn) => turn.id !== UNSAVED),
            live: null,
            remaining: code === 'question_limit' ? 0 : remaining,
          }));
        }
        return code;
      },

      async retry(turnId: string): Promise<ClientErrorCode | null> {
        const id = store.conversationId();
        if (!id) return null;
        const { signal } = view;
        updateTurn(turnId, { status: 'running' });
        patchState(store, {
          live: { turnId, rows: firstRows(store.asked()) },
        });
        const code = await follow(id, turnId, signal, (next) =>
          api.retry(id, turnId, next, signal),
        );
        if (code && !signal.aborted) {
          updateTurn(turnId, { status: 'failed' });
          patchState(store, { live: null });
        }
        return code;
      },

      /** False when it could not be deleted. */
      async remove(id: string): Promise<boolean> {
        try {
          await api.delete(id);
        } catch (error) {
          if (toClientError(error).code !== 'not_found') return false;
        }
        patchState(store, ({ items }) => ({
          items: items.filter((item) => item.id !== id),
        }));
        return true;
      },

      leave,
    };
  }),
  withHooks({
    onDestroy: (store) => void store.leave(),
  }),
);
