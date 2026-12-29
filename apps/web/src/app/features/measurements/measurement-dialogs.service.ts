import { DOCUMENT } from '@angular/common';
import { inject, Injectable } from '@angular/core';
import { MatDialog, type MatDialogConfig } from '@angular/material/dialog';
import type { MeasurementKind } from '@consilium/shared';
import { firstValueFrom } from 'rxjs';
import { drawerLayout } from '../../shared/ui/drawer/drawer-layout';
import { ImportDrawerComponent } from './components/import-drawer.component';
import {
  ReadingDrawerComponent,
  type ReadingDrawerResult,
} from './components/reading-drawer.component';

/** The drawers that add readings; several pages open them. */
@Injectable({ providedIn: 'root' })
export class MeasurementDialogs {
  private readonly dialog = inject(MatDialog);
  private readonly window = inject(DOCUMENT).defaultView;

  /** The kind that was saved last, or undefined when nothing was. */
  async addReading(
    kind: MeasurementKind,
  ): Promise<MeasurementKind | undefined> {
    const saved: ReadingDrawerResult = { kind: undefined };
    await firstValueFrom(
      this.dialog
        .open(ReadingDrawerComponent, this.config({ kind, saved }))
        .afterClosed(),
    );
    return saved.kind;
  }

  /** True when readings were imported. */
  async importFile(): Promise<boolean> {
    const done: boolean | undefined = await firstValueFrom(
      this.dialog.open(ImportDrawerComponent, this.config(null)).afterClosed(),
    );
    return done === true;
  }

  private config<T>(data: T): MatDialogConfig<T> {
    return {
      data,
      ariaLabelledBy: 'drawer-title',
      restoreFocus: true,
      ...drawerLayout(this.window),
    };
  }
}
