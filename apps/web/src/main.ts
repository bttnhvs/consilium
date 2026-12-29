import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';

bootstrapApplication(App, appConfig).catch((error: unknown) => {
  // The app did not start, so there is nowhere else to show it.
  // eslint-disable-next-line no-console
  console.error(error);
});
