import { DOCUMENT } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { AuthStore } from '../auth/auth.store';

/** Splits a text/event-stream into the data of its events. */
export class EventStreamParser {
  private buffer = '';

  push(chunk: string): string[] {
    this.buffer += chunk.replace(/\r/g, '');
    const blocks = this.buffer.split('\n\n');
    this.buffer = blocks.pop() ?? '';
    return blocks.flatMap((block) => {
      const data = block
        .split('\n')
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.slice(5).replace(/^ /, ''));
      return data.length > 0 ? [data.join('\n')] : [];
    });
  }
}

/**
 * POST requests answered with an SSE stream. EventSource only does GET, and
 * HttpClient hands over the body at the end, so this uses fetch.
 */
@Injectable({ providedIn: 'root' })
export class EventStreamClient {
  private readonly window = inject(DOCUMENT).defaultView;
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);

  /**
   * Calls `next` for every event until the stream ends. Rejects like
   * HttpClient does, so toClientError() understands it.
   */
  async post<T>(
    url: string,
    body: unknown,
    next: (event: T) => void,
    signal: AbortSignal,
  ): Promise<void> {
    if (!this.window) return;
    let response: Response;
    try {
      response = await this.window.fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body ?? {}),
        credentials: 'same-origin',
        signal,
      });
    } catch {
      throw new HttpErrorResponse({ status: 0, url });
    }
    if (!response.ok || !response.body) {
      if (response.status === 401) this.sessionExpired();
      const error: unknown = await response.json().catch(() => null);
      throw new HttpErrorResponse({ status: response.status, error, url });
    }
    const reader = response.body
      .pipeThrough(new TextDecoderStream())
      .getReader();
    const parser = new EventStreamParser();
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) return;
        for (const data of parser.push(value)) {
          next(JSON.parse(data) as T);
        }
      }
    } catch {
      throw new HttpErrorResponse({ status: 0, url });
    }
  }

  /** The same as unauthorizedInterceptor, which does not see fetch. */
  private sessionExpired(): void {
    const returnUrl = this.router.url;
    this.auth.sessionExpired();
    void this.router.navigate(['/login'], { queryParams: { returnUrl } });
  }
}
