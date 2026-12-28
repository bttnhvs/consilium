import { TestBed } from '@angular/core/testing';
import { translocoTesting } from '../../../../testing/transloco-testing';
import {
  SEARCH_DEBOUNCE_MS,
  SearchFieldComponent,
} from './search-field.component';

function setup(live = true) {
  TestBed.configureTestingModule({
    imports: [SearchFieldComponent, translocoTesting()],
  });
  const fixture = TestBed.createComponent(SearchFieldComponent);
  fixture.componentRef.setInput('inputId', 'q');
  fixture.componentRef.setInput('placeholder', 'x');
  fixture.componentRef.setInput('live', live);
  const searched: string[] = [];
  fixture.componentInstance.searched.subscribe((q) => searched.push(q));
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const input = el.querySelector('input') as HTMLInputElement;
  const type = (value: string) => {
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const setValue = (value: string) => {
    fixture.componentRef.setInput('value', value);
    fixture.detectChanges();
  };
  const enter = () =>
    el
      .querySelector('form')
      ?.dispatchEvent(new Event('submit', { cancelable: true }));
  return { input, searched, type, setValue, enter };
}

describe('SearchFieldComponent', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('searches once, after typing pauses', () => {
    const { searched, type } = setup();
    type('fer');
    vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS - 1);
    type('ferritin ');
    vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS);
    expect(searched).toEqual(['ferritin']);
  });

  it('searches at once on Enter, without a second search later', () => {
    const { searched, type, enter } = setup();
    type('tsh');
    enter();
    vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS);
    expect(searched).toEqual(['tsh']);
  });

  it('waits for Enter when it is not live', () => {
    const { searched, type, enter } = setup(false);
    type('tsh');
    vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS);
    expect(searched).toEqual([]);
    enter();
    expect(searched).toEqual(['tsh']);
  });

  it('follows the URL but keeps what was typed since', () => {
    const { input, type, setValue } = setup();
    setValue('vas');
    expect(input.value).toBe('vas');
    type('vashi');
    setValue('vash');
    expect(input.value).toBe('vashi');
  });
});
