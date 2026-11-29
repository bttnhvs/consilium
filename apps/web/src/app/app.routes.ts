import type { Route } from '@angular/router';
import { authGuard, guestGuard } from './core/auth/auth.guards';
import { PRIMARY_NAV, SECONDARY_NAV } from './core/layout/navigation';

/** Every destination except the overview is a placeholder in Phase 0. */
const comingSoonRoutes: Route[] = [...PRIMARY_NAV, ...SECONDARY_NAV]
  .filter((item) => item.path !== '/' && item.id !== 'documents')
  .map((item) => ({
    path: item.path.slice(1),
    data: { titleKey: item.labelKey, navId: item.id },
    loadComponent: () =>
      import('./features/coming-soon/coming-soon.page').then(
        (m) => m.ComingSoonPage,
      ),
  }));

export const appRoutes: Route[] = [
  {
    path: 'login',
    canActivate: [guestGuard],
    data: { titleKey: 'auth.login.title' },
    loadComponent: () =>
      import('./features/auth/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    data: { titleKey: 'auth.register.title' },
    loadComponent: () =>
      import('./features/auth/register.page').then((m) => m.RegisterPage),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./core/layout/shell.component').then((m) => m.ShellComponent),
    children: [
      {
        path: '',
        pathMatch: 'full',
        data: { titleKey: 'nav.overview' },
        loadComponent: () =>
          import('./features/dashboard/dashboard.page').then(
            (m) => m.DashboardPage,
          ),
      },
      {
        path: 'documents',
        data: { titleKey: 'nav.documents' },
        loadComponent: () =>
          import('./features/documents/documents.page').then(
            (m) => m.DocumentsPage,
          ),
      },
      {
        path: 'documents/:id',
        data: { titleKey: 'documents.detail.title' },
        loadComponent: () =>
          import('./features/documents/document.page').then(
            (m) => m.DocumentPage,
          ),
      },
      ...comingSoonRoutes,
    ],
  },
  { path: '**', redirectTo: '' },
];
