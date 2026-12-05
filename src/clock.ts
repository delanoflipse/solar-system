/** Simulated time, running at an adjustable speed relative to real time. */
export interface Clock {
  readonly nowMs: number;
  /** Move simulated time forward by `realSeconds` of real time at `speed` (simulated seconds per real second). */
  advance(realSeconds: number, speed: number): void;
  jumpToToday(): void;
  jumpTo(utcMs: number): void;
  /** e.g. "2026-11-30 12:00:00 UTC" */
  toUtcString(): string;
}

export function createClock(): Clock {
  let nowMs = Date.now();

  return {
    get nowMs() {
      return nowMs;
    },

    advance(realSeconds, speed) {
      nowMs += realSeconds * speed * 1000;
    },

    jumpToToday() {
      nowMs = Date.now();
    },

    jumpTo(utcMs) {
      nowMs = utcMs;
    },

    toUtcString() {
      return new Date(nowMs).toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
    },
  };
}
