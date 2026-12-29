import { inject, Injectable } from '@angular/core';
import { MatBottomSheet } from '@angular/material/bottom-sheet';
import { MatDialog } from '@angular/material/dialog';
import { App } from '@capacitor/app';

/**
 * The back button of the phone (docs/ux/02-navigation.md): closes what is
 * open on top, then goes back, then leaves the app.
 */
@Injectable({ providedIn: 'root' })
export class PhoneBackButton {
  private readonly dialog = inject(MatDialog);
  private readonly sheet = inject(MatBottomSheet);

  start(): void {
    void App.addListener('backButton', ({ canGoBack }) => {
      const dialog = this.dialog.openDialogs.at(-1);
      if (dialog) dialog.close();
      else if (this.sheet._openedBottomSheetRef) this.sheet.dismiss();
      else if (canGoBack) history.back();
      else void App.minimizeApp();
    });
  }
}
