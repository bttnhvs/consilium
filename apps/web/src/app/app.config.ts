import {
  provideHttpClient,
  withFetch,
  withInterceptors,
} from '@angular/common/http';
import {
  type ApplicationConfig,
  inject,
  isDevMode,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import {
  provideRouter,
  TitleStrategy,
  withComponentInputBinding,
} from '@angular/router';
import { locales } from '@consilium/shared';
import { provideTransloco } from '@jsverse/transloco';
import { provideLucideConfig } from '@lucide/angular';
import { appRoutes } from './app.routes';
import { demoInterceptor } from './core/demo/demo.interceptor';
import { unauthorizedInterceptor } from './core/auth/unauthorized.interceptor';
import { InstallService } from './core/install/install.service';
import { LanguageService } from './core/i18n/language.service';
import { TranslatedTitleStrategy } from './core/i18n/translated-title.strategy';
import { TranslocoHttpLoader } from './core/i18n/transloco-loader';
import { ThemeService } from './core/theme/theme.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(appRoutes, withComponentInputBinding()),
    { provide: TitleStrategy, useExisting: TranslatedTitleStrategy },
    provideHttpClient(
      withFetch(),
      withInterceptors([demoInterceptor, unauthorizedInterceptor]),
    ),
    provideTransloco({
      config: {
        availableLangs: [...locales],
        defaultLang: 'hu',
        fallbackLang: 'hu',
        reRenderOnLangChange: true,
        missingHandler: { useFallbackTranslation: true },
        prodMode: !isDevMode(),
      },
      loader: TranslocoHttpLoader,
    }),
    // docs/ux/03-design-system.md: 24 px grid, 1.8 px stroke, shown at 20 px.
    provideLucideConfig({ size: 20, strokeWidth: 1.8 }),
    // Theme and language before the first render, so nothing flashes.
    provideAppInitializer(() => {
      inject(ThemeService).init();
      inject(LanguageService).init();
      inject(InstallService).start();
    }),
  ],
};
