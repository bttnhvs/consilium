const WINDOW_MS = 60_000;

const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Spreads calls so that no more than `perMinute` start in any minute, per
 * model. A consilium makes a dozen calls at once, more than a free tier
 * takes; waiting here beats being refused. 0 means no limit.
 */
export class RequestPacer {
  private readonly starts = new Map<string, number[]>();

  constructor(
    private readonly perMinute: number,
    private readonly now: () => number = Date.now,
    private readonly wait: (ms: number) => Promise<void> = sleep,
  ) {}

  async turn(model: string): Promise<void> {
    if (this.perMinute === 0) {
      return;
    }
    for (;;) {
      const now = this.now();
      const recent = (this.starts.get(model) ?? []).filter(
        (start) => now - start < WINDOW_MS,
      );
      this.starts.set(model, recent);
      const [oldest] = recent;
      if (oldest === undefined || recent.length < this.perMinute) {
        recent.push(now);
        return;
      }
      await this.wait(oldest + WINDOW_MS - now);
    }
  }
}
