import type { ComponentType } from '@angular/cdk/portal';
import { DOCUMENT } from '@angular/common';
import { inject, Injectable, Injector, ViewContainerRef } from '@angular/core';
import { MatDialog, type MatDialogRef } from '@angular/material/dialog';
import { drawerLayout } from './drawer-layout';

/** Opens drawers that use the store of the page that provides this. */
@Injectable()
export class DrawerService {
  private readonly dialog = inject(MatDialog);
  private readonly window = inject(DOCUMENT).defaultView;
  private readonly container = inject(ViewContainerRef);
  private readonly injector = inject(Injector);

  open<T, D, R = unknown>(
    component: ComponentType<T>,
    data: D,
  ): MatDialogRef<T, R> {
    return this.dialog.open<T, D, R>(component, {
      data,
      ariaLabelledBy: 'drawer-title',
      restoreFocus: true,
      viewContainerRef: this.container,
      injector: this.injector,
      ...drawerLayout(this.window),
    });
  }
}
