/** Plays whole runs. What a situation is worth is learned by train-runs.ts. */

import { type Content, STOPS } from "../../src/sim/content.ts";
import type { Stop } from "../../src/sim/overworld.ts";
import {
  battleOf,
  type Choice,
  choicesAt,
  choose,
  createRun,
  currentStop,
  finishBattle,
  leave,
  obstacleTo,
  reachable,
  type Run,
  travel,
} from "../../src/sim/run.ts";
import { chooseAtStop } from "../../tests/content/player.ts";
import { createRandom } from "./battles.ts";
import { fight, type Habits } from "./fighter.ts";

/** What each fact about a situation adds to its value. */
export type Values = Record<string, number>;
export type Facts = Record<string, number>;

export interface Style {
  habits: Habits;
  /** Paths and rewards are chosen at random without them. */
  values?: Values;
  /** The share of choices made at random, to learn something new. */
  curiosity: number;
}

export interface Report {
  seed: number;
  won: boolean;
  vault: number;
  /** How many stops were reached. */
  reached: number;
  /** How long all battles were in the simulation. */
  steps: number;
  unlocked: string[];
  bonuses: string[];
  battles: {
    column: number;
    kind: Stop["kind"];
    gang: string;
    map: string;
    /** How many upgrades were unlocked before it. */
    unlocks: number;
    stolen: number;
    towers: string[];
    stolenAt: number[];
    cashAt: number[];
    cash: number;
  }[];
  visited: Stop["kind"][];
  /** What was affordable and what was bought in each town, by kind of offer. */
  towns: { nuggets: number; prices: number; bought: string[] }[];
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
    nuggets: run.nuggets / 100,
    "nuggets left": run.nuggets / 100 * left,
    [`to ${stop.kind}, nuggets`]: run.nuggets / 100,
    [`to ${stop.kind}`]: 1,
    [`to ${stop.kind}, vault`]: vault,
  };
  for (const id of run.unlocked) facts[`has ${id}`] = 1;
  for (const id of run.bonuses) facts[`has ${id}`] = 1;
  for (const { tower, buff } of run.buffs) {
    facts[`buff for ${tower}`] = (facts[`buff for ${tower}`] ?? 0) + 1;
    facts[`buff ${buff}`] = (facts[`buff ${buff}`] ?? 0) + 1;
  }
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
function worthOf(
  content: Content,
  run: Run,
  choice: Choice,
  index: number,
  tower: string | undefined,
  values: Values,
) {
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
    choose(content, copy, index, tower);
    return outlook(content, copy, values);
  };
  if (!choice.bet) return after(0);
  return choice.bet.chance * after(0) + (1 - choice.bet.chance) * after(0.999999);
}

/** The best choice at the current stop, or nothing if riding on is better. */
export function bestChoice(
  content: Content,
  run: Run,
  values: Values,
  isAllowed: (choice: Choice) => boolean = () => true,
) {
  const stop = currentStop(run)!;
  let best = stop.kind === "town" ? outlook(content, run, values) : -Infinity;
  let taken: { index: number; tower: string | undefined } | undefined;
  choicesAt(content, run, stop).forEach((choice, index) => {
    if (!isAllowed(choice) || obstacleTo(content, run, choice)) return;
    for (const tower of choice.towers ?? [undefined]) {
      const worth = worthOf(content, run, choice, index, tower, values);
      if (worth > best) [best, taken] = [worth, { index, tower }];
    }
  });
  return taken;
}

/** The best stop that can be reached now. */
export function bestStop(content: Content, run: Run, values: Values): Stop {
  const next = reachable(run);
  const worth = next.map((stop) => valueOf(factsOf(content, run, stop), values));
  return next[worth.indexOf(Math.max(...worth))]!;
}

function decide(content: Content, run: Run, values: Values) {
  const taken = bestChoice(content, run, values);
  if (!taken) leave(run);
  else choose(content, run, taken.index, taken.tower);
}

export function playRun(
  content: Content,
  seed: number,
  style: Style,
  /** Changes the overworld before the run starts. */
  change: (stops: Stop[]) => Stop[] = (stops) => stops,
  /** Is called before each battle. */
  watch: (run: Run, stop: Stop) => void = () => {},
): Report {
  const { habits, values, curiosity } = style;
  const random = createRandom(seed * 31 + 7);
  const run = createRun(content, seed);
  run.stops = change(run.stops);
  const report: Report = {
    seed,
    won: false,
    vault: 0,
    reached: 0,
    steps: 0,
    unlocked: run.unlocked,
    bonuses: run.bonuses,
    battles: [],
    visited: [],
    towns: [],
    facts: [],
  };
  while (run.phase !== "won" && run.phase !== "lost") {
    const next = reachable(run);
    let stop = next[Math.floor(random() * next.length)]!;
    if (values && random() >= curiosity) stop = bestStop(content, run, values);
    report.facts.push(factsOf(content, run, stop));
    report.visited.push(stop.kind);
    travel(run, stop.id);
    if (run.phase === "battle") {
      watch(run, stop);
      const battle = battleOf(content, run);
      const outcome = fight(content, battle, habits);
      report.steps += outcome.steps;
      report.battles.push({
        column: stop.column,
        kind: stop.kind,
        gang: stop.battle!.gang,
        map: stop.battle!.map,
        unlocks: run.unlocked.length,
        stolen: battle.vault - outcome.vault,
        towers: outcome.towers,
        stolenAt: outcome.stolenAt,
        cashAt: outcome.cashAt,
        cash: outcome.cash,
      });
      finishBattle(content, run, outcome.vault);
    }
    const isTown = stop.kind === "town";
    if (isTown) {
      const prices = choicesAt(content, run, stop).reduce((sum, { cost }) => sum + cost, 0);
      report.towns.push({ nuggets: run.nuggets, prices, bought: [] });
    }
    while (run.phase === "reward") {
      if (values && random() >= curiosity) decide(content, run, values);
      else chooseAtStop(content, run, random);
    }
    if (isTown) {
      const kinds = run.bought.map((offer) => stop.offers[offer]!.kind);
      report.towns.at(-1)!.bought.push(...kinds);
    }
  }
  return { ...report, won: run.phase === "won", vault: run.vault, reached: run.path.length };
}
