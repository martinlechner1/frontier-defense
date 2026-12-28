/** Does the work for pool.ts on one core. */

import { shippedContent } from "../../tests/content/play.ts";
import { playRun as playRandomly } from "../../tests/content/player.ts";
import type { Content } from "../../src/sim/content.ts";
import type { Battle } from "../../src/sim/round.ts";
import type { Run } from "../../src/sim/run.ts";
import { practiceBattle } from "./battles.ts";
import { changedContent } from "./changes.ts";
import {
  chanceOf,
  estimates,
  type Experiment,
  experiment,
  type Found,
  play,
  trace,
} from "./experiments.ts";
import { fight, type Habits } from "./fighter.ts";
import { type Help, learnFrom } from "./lessons.ts";
import { type Luck, redraw } from "./luck.ts";
import { namesOf } from "./names.ts";
import { currentPlayer, type Player } from "./player.ts";
import { playRun, type Style } from "./runner.ts";
import { fits, loadBrain } from "./state.ts";
import { createThinker, type Mind, thinkingPlayer } from "./thinker.ts";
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
  /** Lets runs go on in several ways until the time is over, with changed values if there are any. */
  | {
    kind: "experiment";
    name: Experiment;
    changes: string[];
    first: number;
    every: number;
    until: number;
  }
  /** Follows one run and all that would have been possible in it. */
  | { kind: "trace"; seed: number; changes: string[] }
  | { kind: "chance"; run: Run; seeds: number[]; changes: string[] }
  /** Plays to learn from it. See lessons.ts. */
  | { kind: "lessons"; mind: Mind; first: number; until: number; help: Help }
  /** Plays these runs with the new AI, or without a mind with the current one. */
  | { kind: "test"; mind?: Mind | undefined; seeds: number[] }
  /** Plays these runs with the new AI and keeps what it says about its chance before every ride. */
  | { kind: "estimates"; mind: Mind; seeds: number[] }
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
const changed = new Map<string, Content>();
function contentWith(changes: string[]): Content {
  const key = changes.join();
  const known = changed.get(key) ?? changedContent(changes);
  changed.set(key, known);
  return known;
}
/** Read only when it is needed, as the training writes these files. */
let known: Player | undefined;
function currentAi(): Player {
  const read = (name: string) =>
    JSON.parse(Deno.readTextFileSync(new URL(`./${name}.json`, import.meta.url)));
  return known ??= currentPlayer({ habits: read("habits").habits, values: read("values") });
}

/** The new AI, or the current one until there is one that knows this game. */
let best: Player | undefined;
function player(): Player {
  if (best) return best;
  const brain = loadBrain();
  best = brain && fits(content, brain.mind) ? thinkingPlayer(brain.mind) : currentAi();
  return best;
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
  if (job.kind === "lessons") {
    scope.postMessage(learnFrom(content, createThinker(content, job.mind), job));
    return;
  }
  if (job.kind === "test") {
    const tested = job.mind ? createThinker(content, job.mind).player : currentAi();
    scope.postMessage(job.seeds.map((seed) => play(content, tested, seed)));
    return;
  }
  if (job.kind === "estimates") {
    const thinker = createThinker(content, job.mind);
    scope.postMessage(job.seeds.flatMap((seed) => estimates(content, thinker, seed)));
    return;
  }
  if (job.kind === "trace") {
    const content = contentWith(job.changes);
    const names = namesOf(content);
    scope.postMessage(trace(content, player(), job.seed, names.choice, names.stop));
    return;
  }
  if (job.kind === "chance") {
    scope.postMessage(chanceOf(contentWith(job.changes), player(), job.run, job.seeds));
    return;
  }
  if (job.kind === "experiment") {
    const content = contentWith(job.changes);
    const found: Found[] = [];
    for (let seed = job.first; Date.now() < job.until; seed += job.every) {
      const asked = job.name === "second" ? currentAi() : player();
      found.push(...experiment(job.name, content, asked, seed));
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
