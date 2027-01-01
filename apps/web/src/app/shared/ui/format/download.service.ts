import { DOCUMENT } from '@angular/common';
import { inject, Injectable } from '@angular/core';

/** Hands a file made in memory to the browser to save. */
@Injectable({ providedIn: 'root' })
export class DownloadService {
  private readonly document = inject(DOCUMENT);

  save(file: Blob, name: string): void {
    const url = URL.createObjectURL(file);
    const link = this.document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    // The download has its own copy by then.
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
}
