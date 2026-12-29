export class RunTimeoutError extends Error {
  override readonly name = 'RunTimeoutError';
}

/** Stops waiting after `ms`; the task itself is not cancelled. */
export async function withTimeout<T>(task: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      task,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new RunTimeoutError()), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
