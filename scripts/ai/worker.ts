/** Does the work for pool.ts on one core. */

import { shippedContent } from "../../tests/content/play.ts";
import { playRun as playRandomly } from "../../tests/content/player.ts";
import type { Battle } from "../../src/sim/round.ts";
import { practiceBattle } from "./battles.ts";
import { fight, type Habits } from "./fighter.ts";
import { type Luck, redraw } from "./luck.ts";
import { playRun, type Style } from "./runner.ts";
import { type Variation, variationsOf } from "./variations.ts";

export type Job =
  | { kind: "practice"; habits: Habits; seeds: number[] }
  /** Plays until the time is over, or the given number of runs. */
  | {
    kind: "runs";
    style: Style;
    first: number;
    every: number;
    count: number;
    until: number;
    /** Plays every run again for each of these, with only this part of the luck drawn anew. */
    redraw?: Luck[];
  }
  /** Replays battles of these runs on other maps and against other gangs. */
  | { kind: "variations"; style: Style; seeds: number[]; only?: Variation["changed"] }
  /** The simulated player of the tests, for comparison. */
  | { kind: "random"; first: number; every: number; count: number; until: number };

const content = shippedContent();
const battles = new Map<number, Battle>();
function battleFor(seed: number): Battle {
  const known = battles.get(seed);
  if (known) return known;
  // Old ones are not needed again.
  if (battles.size > 500) battles.clear();
  const battle = practiceBattle(content, seed);
  battles.set(seed, battle);
  return battle;
}
const scope = self as unknown as {
  onmessage: (event: { data: Job }) => void;
  postMessage(value: unknown): void;
};

scope.onmessage = ({ data: job }) => {
  if (job.kind === "practice") {
    scope.postMessage(job.seeds.map((seed) => {
      const battle = battleFor(seed);
      return battle.vault - fight(content, battle, job.habits).vault;
    }));
    return;
  }
  if (job.kind === "variations") {
    const found: Variation[] = [];
    for (const seed of job.seeds) {
      playRun(content, seed, job.style, undefined, (run, stop) => {
        found.push(...variationsOf(content, run, stop, job.style.habits, job.only));
      });
    }
    scope.postMessage(found);
    return;
  }
  const results: unknown[] = [];
  for (let i = 0; i < job.count && Date.now() < job.until; i++) {
    const seed = job.first + i * job.every;
    if (job.kind === "runs" && job.redraw) {
      const play = (luck?: Luck) =>
        playRun(content, seed, job.style, (stops) => redraw(content, stops, seed, luck));
      results.push([play(), ...job.redraw.map(play)]);
    } else if (job.kind === "runs") results.push(playRun(content, seed, job.style));
    else {
      const { run } = playRandomly(content, seed, () => true);
      results.push({ seed, won: run.phase === "won", vault: run.vault, reached: run.path.length });
    }
  }
  scope.postMessage(results);
};
