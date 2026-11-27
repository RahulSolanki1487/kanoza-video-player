/** How long and how often an engine retries after the connection drops. */
export class ReconnectPolicy {
  constructor(
    readonly maxAttempts: number,
    private readonly baseMs: number,
    private readonly maxMs: number,
  ) {}

  /** Delay before attempt number `attempt` (1-based), or null once attempts are used up. */
  delayFor(attempt: number): number | null {
    if (attempt < 1 || attempt > this.maxAttempts) return null;
    return Math.min(this.maxMs, this.baseMs * 2 ** (attempt - 1));
  }
}

/** Live streams keep trying for about two minutes; a signal drop of 20 s must recover on its own. */
export const LIVE_RECONNECT = new ReconnectPolicy(45, 1000, 3000);
/** A file or on-demand stream gives up after three quick retries. */
export const VOD_RECONNECT = new ReconnectPolicy(3, 500, 4000);

export const policyFor = (live: boolean): ReconnectPolicy => (live ? LIVE_RECONNECT : VOD_RECONNECT);
