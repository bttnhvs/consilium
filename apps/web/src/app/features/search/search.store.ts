import { inject } from '@angular/core';
import type { SearchQuery, SearchResultDto } from '@consilium/shared';
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { catchError, EMPTY, finalize, pipe, switchMap, tap } from 'rxjs';
import { DocumentsApi } from '../../core/documents/documents.api';
import { SKELETON_DELAY_MS } from '../../shared/ui/states/skeleton.component';
import { SearchApi } from './search.api';

interface SearchState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  /** The last answer; stays on screen while a quick new search runs. */
  result: SearchResultDto | null;
  /** The query `result` belongs to. */
  resultFor: string;
  /** False: the user has nothing to search in yet. Null: not known. */
  hasDocuments: boolean | null;
}

const initialState: SearchState = {
  status: 'idle',
  result: null,
  resultFor: '',
  hasDocuments: null,
};

/** Search results. Provided by the page: leaving it forgets the results. */
export const SearchStore = signalStore(
  withState(initialState),
  withMethods(
    (store, api = inject(SearchApi), documents = inject(DocumentsApi)) => ({
      /** Runs a query; a newer one cancels it. Null clears the results. */
      search: rxMethod<SearchQuery | null>(
        pipe(
          switchMap((query) => {
            if (!query) {
              patchState(store, { status: 'idle', result: null });
              return EMPTY;
            }
            patchState(store, { status: 'loading' });
            const slow = setTimeout(
              () => patchState(store, { result: null }),
              SKELETON_DELAY_MS,
            );
            return api.search(query).pipe(
              tap((result) =>
                patchState(store, {
                  status: 'ready',
                  result,
                  resultFor: query.q,
                }),
              ),
              catchError(() => {
                patchState(store, { status: 'error', result: null });
                return EMPTY;
              }),
              finalize(() => clearTimeout(slow)),
            );
          }),
        ),
      ),

      async checkDocuments(): Promise<void> {
        try {
          const { items } = await documents.list();
          patchState(store, { hasDocuments: items.length > 0 });
        } catch {
          // Only picks the empty state; the search reports its own errors.
        }
      },
    }),
  ),
);
