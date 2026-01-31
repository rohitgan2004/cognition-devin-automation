export interface PollOptions {
  maxAttempts?: number;
  initialDelayMs?: number;
  maxDelayMs?: number;
  backoffMultiplier?: number;
}

const DEFAULT_OPTIONS: Required<PollOptions> = {
  maxAttempts: 100,
  initialDelayMs: 2000,
  maxDelayMs: 30000,
  backoffMultiplier: 1.5,
};

export async function pollWithBackoff<T>(
  fn: () => Promise<T>,
  shouldStop: (result: T) => boolean,
  options: PollOptions = {}
): Promise<T> {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  let delay = opts.initialDelayMs;
  let attempts = 0;

  while (attempts < opts.maxAttempts) {
    const result = await fn();
    
    if (shouldStop(result)) {
      return result;
    }

    attempts++;
    await sleep(delay);
    delay = Math.min(delay * opts.backoffMultiplier, opts.maxDelayMs);
  }

  throw new Error(`Polling exceeded maximum attempts (${opts.maxAttempts})`);
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function isTerminalStatus(status: string): boolean {
  return ["blocked", "finished", "expired"].includes(status);
}
