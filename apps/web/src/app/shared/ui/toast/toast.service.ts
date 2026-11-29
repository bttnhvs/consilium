import { Injectable, signal } from '@angular/core';

export interface Toast {
  id: number;
  /** i18n key and parameters. */
  key: string;
  params?: Record<string, unknown>;
}

/** docs/ux/04-components.md: role="status", 3.2 s, says what happened. */
export const TOAST_DURATION_MS = 3200;

@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly current = signal<Toast | null>(null);
  private nextId = 1;
  private timer: ReturnType<typeof setTimeout> | null = null;

  readonly toast = this.current.asReadonly();

  show(key: string, params?: Record<string, unknown>): void {
    if (this.timer) {
      clearTimeout(this.timer);
    }
    this.current.set({ id: this.nextId++, key, params });
    this.timer = setTimeout(() => this.current.set(null), TOAST_DURATION_MS);
  }
}
