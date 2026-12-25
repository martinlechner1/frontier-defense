/** Longer gaps mean that the page was in the background, where browsers stop drawing. */
const INTERRUPTION_MS = 1000;

export interface Meter {
  /** Takes the time of every drawn frame. */
  add(nowMs: number): void;
  readonly frames: number;
  /** How long was measured, without interruptions. */
  readonly elapsed: number;
  /** Frames per second. */
  readonly rate: number;
  /** All but the slowest 1% of the frames took at most this many milliseconds. */
  readonly slowest: number;
  readonly interruptions: number;
}

export function createMeter(): Meter {
  const gaps: number[] = [];
  let last: number | undefined;
  let elapsed = 0;
  let interruptions = 0;
  return {
    add(nowMs) {
      const gap = nowMs - (last ?? nowMs);
      if (gap > INTERRUPTION_MS) interruptions++;
      else if (last !== undefined) {
        gaps.push(gap);
        elapsed += gap;
      }
      last = nowMs;
    },
    get frames() {
      return gaps.length;
    },
    get elapsed() {
      return elapsed;
    },
    get rate() {
      return elapsed > 0 ? gaps.length / elapsed * 1000 : 0;
    },
    get slowest() {
      const sorted = [...gaps].sort((a, b) => a - b);
      return sorted[Math.floor(sorted.length * 0.99)] ?? 0;
    },
    get interruptions() {
      return interruptions;
    },
  };
}
