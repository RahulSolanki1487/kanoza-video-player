export interface Timers {
  set(fn: () => void, ms: number): unknown;
  clear(handle: unknown): void;
  now(): number;
}

export const browserTimers: Timers = {
  set: (fn, ms) => setTimeout(fn, ms),
  clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
  now: () => Date.now(),
};

/** Calls `fire` shortly before a signed link expires. At most one timer is pending. */
export class ExpiryScheduler {
  private handle: unknown;
  constructor(private readonly timers: Timers = browserTimers, private readonly leadMs = 60_000) {}

  schedule(expiresAt: number | null | undefined, fire: () => void): void {
    this.cancel();
    if (!expiresAt) return;
    const delay = Math.max(0, expiresAt - this.leadMs - this.timers.now());
    this.handle = this.timers.set(() => { this.handle = undefined; fire(); }, delay);
  }

  cancel(): void {
    if (this.handle !== undefined) this.timers.clear(this.handle);
    this.handle = undefined;
  }
}
