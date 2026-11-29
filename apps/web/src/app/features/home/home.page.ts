import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { AuthStore } from '../../core/auth/auth.store';

/** Temporary signed-in page; the app shell and overview replace it. */
@Component({
  selector: 'hh-home-page',
  imports: [TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="screen" id="main" tabindex="-1">
      <h1>{{ 'nav.overview' | transloco }}</h1>
      <p class="muted">{{ auth.user()?.email }}</p>
      <button class="btn btn-secondary" type="button" (click)="logout()">
        {{ 'auth.logout' | transloco }}
      </button>
    </main>
  `,
})
export class HomePage {
  protected readonly auth = inject(AuthStore);
  private readonly router = inject(Router);

  protected async logout(): Promise<void> {
    await this.auth.logout();
    await this.router.navigateByUrl('/login');
  }
}
