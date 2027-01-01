import type { Route } from '@angular/router';
import { authGuard, guestGuard, demoMatch } from './core/auth/auth.guards';

export const appRoutes: Route[] = [
  {
    path: 'start',
    canActivate: [guestGuard],
    data: { titleKey: 'demo.start.title' },
    loadComponent: () =>
      import('./features/demo/start.page').then((m) => m.StartPage),
  },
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
    path: 'welcome',
    canActivate: [authGuard],
    data: { titleKey: 'welcome.title' },
    loadComponent: () =>
      import('./features/profile/welcome.page').then((m) => m.WelcomePage),
  },
  {
    // Whoever has the link, signed in or not.
    path: 's/:token',
    data: { titleKey: 'shares.public.title' },
    loadComponent: () =>
      import('./features/shares/shared.page').then((m) => m.SharedPage),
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
      {
        path: 'search',
        data: { titleKey: 'nav.search' },
        loadComponent: () =>
          import('./features/search/search.page').then((m) => m.SearchPage),
      },
      {
        path: 'labs',
        data: { titleKey: 'nav.labs' },
        loadComponent: () =>
          import('./features/labs/labs.page').then((m) => m.LabsPage),
      },
      {
        path: 'timeline',
        data: { titleKey: 'nav.timeline' },
        loadComponent: () =>
          import('./features/timeline/timeline.page').then(
            (m) => m.TimelinePage,
          ),
      },
      {
        path: 'profile',
        data: { titleKey: 'nav.profile' },
        loadComponent: () =>
          import('./features/profile/profile.page').then((m) => m.ProfilePage),
      },
      {
        path: 'consult',
        canMatch: [demoMatch],
        data: { titleKey: 'nav.consult' },
        loadComponent: () =>
          import('./features/demo/recorded-consult.page').then(
            (m) => m.RecordedConsultPage,
          ),
      },
      {
        path: 'consult',
        data: { titleKey: 'nav.consult' },
        loadComponent: () =>
          import('./features/consult/consult.page').then((m) => m.ConsultPage),
      },
      {
        path: 'measurements',
        data: { titleKey: 'nav.measurements' },
        loadComponent: () =>
          import('./features/measurements/measurements.page').then(
            (m) => m.MeasurementsPage,
          ),
      },
      {
        path: 'devices',
        data: { titleKey: 'nav.devices' },
        loadComponent: () =>
          import('./features/devices/devices.page').then((m) => m.DevicesPage),
      },
      {
        path: 'insights',
        data: { titleKey: 'nav.insights' },
        loadComponent: () =>
          import('./features/insights/insights.page').then(
            (m) => m.InsightsPage,
          ),
      },
      {
        path: 'reminders',
        data: { titleKey: 'nav.reminders' },
        loadComponent: () =>
          import('./features/reminders/reminders.page').then(
            (m) => m.RemindersPage,
          ),
      },
      {
        path: 'symptoms',
        data: { titleKey: 'nav.symptoms' },
        loadComponent: () =>
          import('./features/symptoms/symptoms.page').then(
            (m) => m.SymptomsPage,
          ),
      },
      {
        path: 'visit',
        data: { titleKey: 'nav.visit' },
        loadComponent: () =>
          import('./features/visit/visit.page').then((m) => m.VisitPage),
      },
      {
        path: 'photos',
        data: { titleKey: 'nav.photos' },
        loadComponent: () =>
          import('./features/photos/photos.page').then((m) => m.PhotosPage),
      },
      {
        path: 'photos/:id',
        data: { titleKey: 'nav.photos' },
        loadComponent: () =>
          import('./features/photos/photo-series.page').then(
            (m) => m.PhotoSeriesPage,
          ),
      },
      {
        path: 'rehab',
        data: { titleKey: 'nav.rehab' },
        loadComponent: () =>
          import('./features/rehab/rehab.page').then((m) => m.RehabPage),
      },
      {
        path: 'emergency-card',
        data: { titleKey: 'emergency.title' },
        loadComponent: () =>
          import('./features/emergency-card/emergency-card.page').then(
            (m) => m.EmergencyCardPage,
          ),
      },
      {
        path: 'shares',
        data: { titleKey: 'nav.shares' },
        loadComponent: () =>
          import('./features/shares/shares.page').then((m) => m.SharesPage),
      },
      {
        path: 'settings',
        data: { titleKey: 'nav.settings' },
        loadComponent: () =>
          import('./features/settings/settings.page').then(
            (m) => m.SettingsPage,
          ),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
