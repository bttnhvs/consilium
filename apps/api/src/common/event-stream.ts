import { HttpStatus } from '@nestjs/common';
import type { ConsultEvent } from '@consilium/shared';
import type { Response } from 'express';
import type { Observable } from 'rxjs';

/** Keeps proxies from closing the stream while the model thinks. */
const HEARTBEAT_MS = 15_000;

/** @Sse only works with GET, so the stream is written by hand. */
export function stream(res: Response, events: Observable<ConsultEvent>): void {
  res.status(HttpStatus.OK).set({
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'private, no-store, no-transform',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders();
  const heartbeat = setInterval(() => res.write(': ping\n\n'), HEARTBEAT_MS);
  const subscription = events.subscribe({
    next: (event) => res.write(`data: ${JSON.stringify(event)}\n\n`),
    complete: () => {
      clearInterval(heartbeat);
      res.end();
    },
  });
  // A live run itself goes on; its answer is saved.
  res.on('close', () => {
    clearInterval(heartbeat);
    subscription.unsubscribe();
  });
}
