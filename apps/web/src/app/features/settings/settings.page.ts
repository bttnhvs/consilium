import {
  ChangeDetectionStrategy,
  Component,
  inject,
  type OnInit,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { type Locale, locales } from '@consilium/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideCheck } from '@lucide/angular';
import { toClientError } from '../../core/api/api-error';
import { AuthStore } from '../../core/auth/auth.store';
import { LanguageService } from '../../core/i18n/language.service';
import { ThemeService } from '../../core/theme/theme.service';
import { ConfirmDialogService } from '../../shared/ui/confirm-dialog/confirm-dialog.service';
import { HuDatePipe, HuNumberPipe } from '../../shared/ui/format/hu-date.pipe';
import { ErrorStateComponent } from '../../shared/ui/states/error-state.component';
import { SkeletonComponent } from '../../shared/ui/states/skeleton.component';
import { ToastService } from '../../shared/ui/toast/toast.service';
import { ConsentService } from '../documents/consent.service';
import { SettingsStore } from './settings.store';

/** docs/ux/05-screens.md, Beállítások. */
@Component({
  selector: 'hh-settings-page',
  imports: [
    TranslocoPipe,
    HuDatePipe,
    HuNumberPipe,
    ErrorStateComponent,
    SkeletonComponent,
    LucideCheck,
  ],
  providers: [SettingsStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './settings.page.html',
  styleUrls: ['./settings.page.css', '../measurements/segmented.css'],
})
export class SettingsPage implements OnInit {
  protected readonly store = inject(SettingsStore);
  protected readonly auth = inject(AuthStore);
  protected readonly language = inject(LanguageService);
  protected readonly theme = inject(ThemeService);
  protected readonly consent = inject(ConsentService);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly toasts = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly locales = locales;
  protected readonly themes = ['system', 'light', 'dark'] as const;
  protected readonly skeleton = [{ height: 180 }];
  protected readonly busy = signal(false);

  ngOnInit(): void {
    void this.store.load('/usage');
  }

  protected setLocale(locale: Locale): Promise<void> {
    return this.run(() => this.auth.setLocale(locale));
  }

  protected async withdraw(): Promise<void> {
    const confirmed = await this.confirm.ask({
      title: 'settings.consent.ask.title',
      text: 'settings.consent.ask.text',
      confirm: 'settings.consent.withdraw',
    });
    if (!confirmed) return;
    await this.run(async () => {
      await this.auth.setAiConsent({ granted: false });
      this.toasts.show('settings.consent.withdrawn');
    });
  }

  protected async logout(): Promise<void> {
    await this.auth.logout();
    await this.router.navigateByUrl('/login');
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    try {
      await action();
    } catch (error) {
      this.toasts.show(`errors.${toClientError(error).code}`);
    } finally {
      this.busy.set(false);
    }
  }
}
