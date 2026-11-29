import {
  TranslocoTestingModule,
  type TranslocoTestingOptions,
} from '@jsverse/transloco';
import en from '../../public/i18n/en.json';
import hu from '../../public/i18n/hu.json';

/** Real translations in tests, so a missing key shows up as a raw key. */
export function translocoTesting(options: TranslocoTestingOptions = {}) {
  return TranslocoTestingModule.forRoot({
    langs: { hu, en },
    translocoConfig: { availableLangs: ['hu', 'en'], defaultLang: 'hu' },
    preloadLangs: true,
    ...options,
  });
}
