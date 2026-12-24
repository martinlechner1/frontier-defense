/** Plays whole runs. What a situation is worth is learned by train-runs.ts. */

import { type Content, STOPS } from "../../src/sim/content.ts";
import type { Stop } from "../../src/sim/overworld.ts";
import {
  battleOf,
  canAfford,
  type Choice,
  choicesAt,
  choose,
  createRun,
  currentStop,
  finishBattle,
  leave,
  reachable,
  type Run,
  travel,
} from "../../src/sim/run.ts";
import { chooseAtStop } from "../../tests/content/player.ts";
import { createRandom } from "./battles.ts";
import type { Habits } from "./fighter.ts";
import { outplay } from "./planner.ts";

/** What each fact about a situation adds to its value. */
export type Values = Record<string, number>;
export type Facts = Record<string, number>;

export interface Style {
  habits: Habits;
  /** Paths and rewards are chosen at random without them. */
  values?: Values;
  /** How often a battle is played out in advance. */
  tries: number;
  /** The share of choices made at random, to learn something new. */
  curiosity: number;
}

export interface Report {
  seed: number;
  won: boolean;
  vault: number;
  /** How many stops were reached. */
  reached: number;
  unlocked: string[];
  bonuses: string[];
  battles: {
    column: number;
    kind: Stop["kind"];
    gang: string;
    stolen: number;
    tries: number;
    towers: string[];
  }[];
  visited: Stop["kind"][];
  /** The situations on the way, to learn from. */
  facts: Facts[];
}

/** Everything the player can know when riding to a stop. What a mystery hides stays unknown. */
export function factsOf(content: Content, run: Run, stop: Stop): Facts {
  const left = (STOPS - stop.column) / STOPS;
  const vault = run.vault / content.run.vault;
  const facts: Facts = {
    always: 1,
    left,
    "left²": left ** 2,
    vault,
    "vault²": vault ** 2,
    "vault left": vault * left,
    unlocks: run.unlocked.length / 10,
    "unlocks left": run.unlocked.length / 10 * left,
    buffs: run.buffs.length,
    [`to ${stop.kind}`]: 1,
    [`to ${stop.kind}, vault`]: vault,
  };
  for (const id of run.unlocked) facts[`has ${id}`] = 1;
  for (const id of run.bonuses) facts[`has ${id}`] = 1;
  for (const { buff } of run.buffs) facts[`buff ${buff}`] = (facts[`buff ${buff}`] ?? 0) + 1;
  if (stop.battle && stop.kind !== "mystery") facts[`against ${stop.battle.gang}`] = 1;
  for (const [kind, count] of Object.entries(aheadOf(run.stops, stop))) {
    facts[`ahead ${kind}`] = count;
  }
  return facts;
}

const ahead = new WeakMap<Stop[], Map<number, Record<string, number>>>();
/** How many stops of each kind an average way from here to the hideout still has. */
function aheadOf(stops: Stop[], stop: Stop): Record<string, number> {
  let known = ahead.get(stops);
  if (!known) {
    known = new Map();
    for (const { id, next } of stops.toReversed()) {
      const counts: Record<string, number> = {};
      for (const to of next) {
        for (const [kind, count] of Object.entries(known.get(to)!)) {
          counts[kind] = (counts[kind] ?? 0) + count / next.length;
        }
        const { kind } = stops[to]!;
        counts[kind] = (counts[kind] ?? 0) + 1 / next.length;
      }
      known.set(id, counts);
    }
    ahead.set(stops, known);
  }
  return known.get(stop.id)!;
}

export const valueOf = (facts: Facts, values: Values): number =>
  Object.entries(facts).reduce((sum, [name, fact]) => sum + fact * (values[name] ?? 0), 0);

/** The value of the best way on from here. */
function outlook(content: Content, run: Run, values: Values): number {
  const next = run.phase === "travelling"
    ? reachable(run)
    : currentStop(run)!.next.map((id) => run.stops[id]!);
  return Math.max(...next.map((stop) => valueOf(factsOf(content, run, stop), values)));
}

/** What a choice is worth. A bet counts with its chance, as nobody can know how it ends. */
function worthOf(content: Content, run: Run, choice: Choice, index: number, values: Values) {
  const after = (luck: number) => {
    // The stops stay the same objects, except for the current one.
    const id = currentStop(run)!.id;
    const copy: Run = {
      ...run,
      stops: run.stops.map((stop) => stop.id === id ? { ...stop, luck } : stop),
      unlocked: [...run.unlocked],
      bonuses: [...run.bonuses],
      buffs: [...run.buffs],
      bought: [...run.bought],
    };
    choose(content, copy, index);
    return outlook(content, copy, values);
  };
  if (!choice.bet) return after(0);
  return choice.bet.chance * after(0) + (1 - choice.bet.chance) * after(0.999999);
}

function decide(content: Content, run: Run, values: Values) {
  const stop = currentStop(run)!;
  let best = stop.kind === "town" ? outlook(content, run, values) : -Infinity;
  let index: number | undefined;
  choicesAt(content, run, stop).forEach((choice, i) => {
    if (!canAfford(run, choice)) return;
    const worth = worthOf(content, run, choice, i, values);
    if (worth > best) [best, index] = [worth, i];
  });
  if (index === undefined) leave(run);
  else choose(content, run, index);
}

export function playRun(content: Content, seed: number, style: Style): Report {
  const { habits, values, tries, curiosity } = style;
  const random = createRandom(seed * 31 + 7);
  const run = createRun(content, seed);
  const report: Report = {
    seed,
    won: false,
    vault: 0,
    reached: 0,
    unlocked: run.unlocked,
    bonuses: run.bonuses,
    battles: [],
    visited: [],
    facts: [],
  };
  while (run.phase !== "won" && run.phase !== "lost") {
    const next = reachable(run);
    let stop = next[Math.floor(random() * next.length)]!;
    if (values && random() >= curiosity) {
      const worth = next.map((stop) => valueOf(factsOf(content, run, stop), values));
      stop = next[worth.indexOf(Math.max(...worth))]!;
    }
    report.facts.push(factsOf(content, run, stop));
    report.visited.push(stop.kind);
    travel(run, stop.id);
    if (run.phase === "battle") {
      const battle = battleOf(content, run);
      const outcome = outplay(content, battle, habits, tries, random);
      report.battles.push({
        column: stop.column,
        kind: stop.kind,
        gang: stop.battle!.gang,
        stolen: battle.vault - outcome.vault,
        tries: outcome.tries,
        towers: outcome.towers,
      });
      finishBattle(content, run, outcome.vault);
    }
    while (run.phase === "reward") {
      if (values && random() >= curiosity) decide(content, run, values);
      else chooseAtStop(content, run, random);
    }
  }
  return { ...report, won: run.phase === "won", vault: run.vault, reached: run.path.length };
}
