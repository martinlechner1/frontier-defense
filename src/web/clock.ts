import { STEPS_PER_SECOND } from "../sim/round.ts";

/** How much faster than the seconds in the game data a battle runs at 1x speed. */
export const PACE = 2;
const STEP_MS = 1000 / STEPS_PER_SECOND;
/** Longer gaps are skipped, so that the game never has to catch up for long. */
const MAX_GAP_MS = 250;

export const SPEEDS = [1, 2, 4] as const;
export type Speed = typeof SPEEDS[number];

export const nextSpeed = (speed: Speed): Speed =>
  SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]!;

export interface Clock {
  /** Takes the current time and returns how many steps are due. */
  advance(nowMs: number): number;
  /** How much of the next step has already passed, from 0 to 1. For smooth drawing. */
  readonly partOfStep: number;
  readonly isPaused: boolean;
  /** Runs this many times as many steps in the same time. The steps themselves stay the same. */
  speed: Speed;
  pause(): void;
  /** Goes on where the clock was paused. The time in between is not made up. */
  resume(): void;
}

export function createClock(): Clock {
  let last: number | undefined;
  let waiting = 0;
  let isPaused = false;
  return {
    speed: 1,
    advance(nowMs) {
      if (isPaused) return 0;
      waiting += Math.min(nowMs - (last ?? nowMs), MAX_GAP_MS) * PACE * this.speed;
      last = nowMs;
      // The tiny addition keeps rounding errors from delaying a step by a whole frame.
      const steps = Math.floor(waiting / STEP_MS + 1e-6);
      waiting = Math.max(0, waiting - steps * STEP_MS);
      return steps;
    },
    get partOfStep() {
      return waiting / STEP_MS;
    },
    get isPaused() {
      return isPaused;
    },
    pause() {
      isPaused = true;
      last = undefined;
    },
    resume() {
      isPaused = false;
    },
  };
}
