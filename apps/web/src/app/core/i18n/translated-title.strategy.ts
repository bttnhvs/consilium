import { inject, Injectable, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import {
  type ActivatedRouteSnapshot,
  type RouterStateSnapshot,
  TitleStrategy,
} from '@angular/router';
import { TranslocoService } from '@jsverse/transloco';

/** Routes set `data: { titleKey }`; this turns it into the tab title. */
@Injectable({ providedIn: 'root' })
export class TranslatedTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly transloco = inject(TranslocoService);
  private readonly key = signal<string | null>(null);

  /** i18n key of the current screen title, for the mobile top bar. */
  readonly currentKey = this.key.asReadonly();

  constructor() {
    super();
    // Emits once the active language's file is loaded, also after a switch;
    // translating earlier would show raw keys in the tab title.
    this.transloco.selectTranslation().subscribe(() => this.render());
  }

  override updateTitle(snapshot: RouterStateSnapshot): void {
    let key: string | null = null;
    for (
      let route: ActivatedRouteSnapshot | null = snapshot.root;
      route;
      route = route.firstChild
    ) {
      const candidate: unknown = route.data['titleKey'];
      if (typeof candidate === 'string') {
        key = candidate;
      }
    }
    this.key.set(key);
    this.render();
  }

  private render(): void {
    const appName = this.transloco.translate('app.name');
    const key = this.key();
    this.title.setTitle(
      key ? `${this.transloco.translate(key)} · ${appName}` : appName,
    );
  }
}
