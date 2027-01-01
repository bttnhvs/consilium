import { Directive, ElementRef, inject, ViewContainerRef } from '@angular/core';
import { AuthStore } from '../auth/auth.store';
import { DemoNoteComponent } from './demo-note.component';

/** On a button that saves: the demo shows a note in its place. */
@Directive({ selector: 'button[hhSave]' })
export class SaveDirective {
  constructor() {
    if (!inject(AuthStore).isDemo()) return;
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.style.display =
      'none';
    inject(ViewContainerRef).createComponent(DemoNoteComponent);
  }
}
