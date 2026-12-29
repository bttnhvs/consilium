import type { MatDialogConfig } from '@angular/material/dialog';

/** Same width where the shell shows its sidebar (--hh-bp-desktop). */
const DESKTOP = '(min-width: 900px)';

/** A drawer on the right on desktop, a bottom sheet on phones. */
export function drawerLayout(window: Window | null): MatDialogConfig {
  const desktop = window?.matchMedia(DESKTOP).matches ?? true;
  return {
    maxWidth: '100vw',
    ...(desktop
      ? {
          position: { right: '0', top: '0' },
          width: '520px',
          height: '100%',
          maxHeight: '100%',
          panelClass: 'hh-drawer',
        }
      : {
          position: { bottom: '0' },
          width: '100%',
          maxHeight: '88dvh',
          panelClass: ['hh-drawer', 'hh-drawer-bottom'],
        }),
  };
}
