import { TestBed } from '@angular/core/testing';
import type { SearchResultDto } from '@consilium/shared';
import { Subject } from 'rxjs';
import { DocumentsApi } from '../../core/documents/documents.api';
import { SearchApi } from './search.api';
import { SearchStore } from './search.store';

const result = (mode: SearchResultDto['mode']): SearchResultDto => ({
  mode,
  items: [],
  countsByType: {},
});

function setup() {
  const requests: Subject<SearchResultDto>[] = [];
  TestBed.configureTestingModule({
    providers: [
      SearchStore,
      {
        provide: SearchApi,
        useValue: {
          search: () => {
            const request = new Subject<SearchResultDto>();
            requests.push(request);
            return request;
          },
        },
      },
      { provide: DocumentsApi, useValue: {} },
    ],
  });
  const answer = (i: number, value: SearchResultDto) => {
    requests[i]?.next(value);
    requests[i]?.complete();
  };
  return { store: TestBed.inject(SearchStore), requests, answer };
}

describe('SearchStore', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('drops the answer of an older search', () => {
    const { store, requests, answer } = setup();
    store.search({ q: 'fer' });
    store.search({ q: 'ferritin' });
    expect(requests[0]?.observed).toBe(false);
    answer(1, result('hybrid'));
    answer(0, result('words'));
    expect(store.result()?.mode).toBe('hybrid');
    expect(store.resultFor()).toBe('ferritin');
  });

  it('keeps the previous results for 400 ms, then clears them', () => {
    const { store, answer } = setup();
    store.search({ q: 'a' });
    answer(0, result('hybrid'));
    store.search({ q: 'b' });
    vi.advanceTimersByTime(399);
    expect(store.result()).not.toBeNull();
    vi.advanceTimersByTime(1);
    expect(store.result()).toBeNull();
    expect(store.status()).toBe('loading');
    answer(1, result('words'));
    vi.advanceTimersByTime(1000);
    expect(store.result()?.mode).toBe('words');
  });

  it('works again after an error', () => {
    const { store, requests, answer } = setup();
    store.search({ q: 'a' });
    requests[0]?.error(new Error('down'));
    expect(store.status()).toBe('error');
    store.search({ q: 'a' });
    answer(1, result('hybrid'));
    expect(store.status()).toBe('ready');
  });

  it('clears everything for an empty query', () => {
    const { store, answer } = setup();
    store.search({ q: 'a' });
    answer(0, result('hybrid'));
    store.search(null);
    expect(store.status()).toBe('idle');
    expect(store.result()).toBeNull();
  });
});
