import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { MatBottomSheet } from '@angular/material/bottom-sheet';
import {
  NavigationEnd,
  Router,
  RouterLink,
  RouterOutlet,
} from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { LucideInfo, LucideMenu, LucideSearch } from '@lucide/angular';
import { distinctUntilChanged, filter, map, skip } from 'rxjs';
import { SearchFieldComponent } from '../../shared/ui/search-field/search-field.component';
import { ToastOutletComponent } from '../../shared/ui/toast/toast-outlet.component';
import { AuthStore } from '../auth/auth.store';
import { TranslatedTitleStrategy } from '../i18n/translated-title.strategy';
import {
  MoreSheetComponent,
  type MoreSheetData,
  type MoreSheetResult,
} from './more-sheet.component';
import { PRIMARY_NAV, SECONDARY_NAV } from './navigation';
import { SidebarComponent } from './sidebar.component';
import { TabBarComponent } from './tab-bar.component';

/**
 * The signed-in app frame (docs/ux/02-navigation.md). Layout switches on the
 * width of this container, not the viewport, so it also works inside the
 * Capacitor shell: sidebar from 900 px, top bar + tab bar below.
 */
@Component({
  selector: 'hh-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    SearchFieldComponent,
    TranslocoPipe,
    SidebarComponent,
    TabBarComponent,
    ToastOutletComponent,
    LucideInfo,
    LucideMenu,
    LucideSearch,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.css',
})
export class ShellComponent {
  protected readonly auth = inject(AuthStore);
  protected readonly title = inject(TranslatedTitleStrategy);
  private readonly router = inject(Router);
  private readonly sheet = inject(MatBottomSheet);
  private readonly injector = inject(Injector);
  private readonly transloco = inject(TranslocoService);

  protected readonly primary = PRIMARY_NAV;
  protected readonly secondary = SECONDARY_NAV;
  /** The address without its query, and the search in it. */
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => this.readUrl()),
    ),
    { initialValue: this.readUrl() },
  );
  protected readonly onSearchPage = computed(
    () => this.url().path === '/search',
  );
  protected readonly query = computed(() =>
    this.onSearchPage() ? this.url().q : '',
  );

  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');

  constructor() {
    // On every screen change after the first (not when only the query
    // changes, e.g. while typing a search), focus the new screen's <h1>
    // so screen reader and keyboard users land on the new content.
    this.router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        map(() => this.readUrl().path),
        distinctUntilChanged(),
        skip(1),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe(() =>
        afterNextRender(() => this.focusHeading(), { injector: this.injector }),
      );
  }

  protected skipToContent(event: Event): void {
    event.preventDefault();
    this.main().nativeElement.focus();
  }

  protected search(q: string): void {
    const refine = this.onSearchPage();
    void this.router.navigate(['/search'], {
      queryParams: { q: q || null },
      // Refining keeps the filters and does not fill up the history.
      queryParamsHandling: refine ? 'merge' : 'replace',
      replaceUrl: refine,
    });
  }

  protected openMore(): void {
    const ref = this.sheet.open<
      MoreSheetComponent,
      MoreSheetData,
      MoreSheetResult
    >(MoreSheetComponent, {
      data: { items: this.secondary },
      ariaLabel: this.transloco.translate('shell.moreNav'),
    });
    ref.afterDismissed().subscribe((result) => {
      if (result === 'logout') {
        void this.logout();
      }
    });
  }

  protected async logout(): Promise<void> {
    await this.auth.logout();
    await this.router.navigateByUrl('/login');
  }

  private readUrl(): { path: string; q: string } {
    const tree = this.router.parseUrl(this.router.url);
    return {
      path: this.router.url.split(/[?#]/)[0] ?? '/',
      q: tree.queryParamMap.get('q') ?? '',
    };
  }

  private focusHeading(): void {
    const main = this.main().nativeElement;
    const heading = main.querySelector<HTMLElement>('h1');
    (heading ?? main).focus({ preventScroll: true });
  }
}
