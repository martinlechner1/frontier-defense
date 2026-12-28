/**
 * The AI that judges every action by the chance of winning the run. It looks at what the game would be like after
 * each option, and takes the best one. See plan.md of 010-strategy-ai.
 */

import type { Content, Spot, TowerType } from "../../src/sim/content.ts";
import {
  apply,
  type Battle,
  type Command,
  createRound,
  isOver,
  type Round,
  step,
} from "../../src/sim/round.ts";
import {
  choicesAt,
  choose,
  currentStop,
  finishBattle,
  leave,
  obstacleTo,
  reachable,
  type Run,
  travel,
} from "../../src/sim/run.ts";
import { copyRun } from "./branch.ts";
import { chanceFrom, createNet, createThought, type Net, type Shape, type Thought } from "./net.ts";
import type { Allowed, Fought, Pick, Player } from "./player.ts";
import { type BattleView, createView, type View } from "./view.ts";

export interface Mind {
  run: Net;
  battle: Net;
}

export function newMind(content: Content, random: () => number): Mind {
  const { inputs: { run, battle, tower } } = createView(content);
  const layers: Shape["layers"] = [64, 32];
  return {
    run: createNet({ inputs: run.length, parts: 1, partOut: 1, layers }, random),
    battle: createNet(
      { inputs: battle.length, parts: tower.length, partOut: 32, layers },
      random,
    ),
  };
}

/** Something that can be done in a battle, and what it would look like afterwards. */
export interface Option {
  command: Command;
  price: number;
  spot: Spot;
  /** The tower that stands there then. */
  type: TowerType;
  level: number;
  /** Its place in the list of towers. */
  place: number;
}

/**
 * Everything that can be bought, also what is too expensive now. Selling is left out: small mistakes of the
 * estimate made the AI build and sell the same tower again and again, which cost it five stops per run.
 */
export function optionsIn(round: Round): Option[] {
  const { towers, content, battle } = round;
  const options: Option[] = [];
  for (const spot of battle.map.spots) {
    if (towers.some((tower) => tower.spot === spot)) continue;
    for (const type of content.towers) {
      const command = { kind: "build", spot: spot.id, tower: type.id } as const;
      options.push({ command, price: type.price, spot, type, level: 1, place: towers.length });
    }
  }
  towers.forEach((tower, place) => {
    const { spot, type, level } = tower;
    const price = type.training[level - 1];
    if (price !== undefined) {
      const command = { kind: "train", spot: spot.id } as const;
      options.push({ command, price, spot, type, level: level + 1, place });
    }
    for (const next of type.upgrades ?? []) {
      if (!battle.unlocked.includes(next.id)) continue;
      const command = { kind: "upgrade", spot: spot.id, tower: next.id } as const;
      options.push({ command, price: next.price, spot, type: next, level: 1, place });
    }
  });
  return options;
}

/** Decides what to do in one battle. Every copy of a battle needs its own. */
export interface Tactics {
  /** What to buy now, or nothing to keep the money. */
  choose(round: Round, options: Option[]): Option | undefined;
}

/** Plays a battle on from any moment. Waves start at once, as waiting between them brings nothing. */
export function battleOn(round: Round, tactics: Tactics, watch?: (round: Round) => void) {
  let options = optionsIn(round);
  /** The cheapest thing that was too expensive when the AI last decided. */
  let wake = 0;
  while (!isOver(round)) {
    if (round.phase === "building" || round.cash >= wake) {
      while (true) {
        const affordable = options.filter(({ price }) => price <= round.cash);
        const option = affordable.length > 0 ? tactics.choose(round, affordable) : undefined;
        if (!option) break;
        const result = apply(round, option.command);
        if (!result.ok) throw new Error(`${JSON.stringify(option.command)}: ${result.reason}`);
        options = optionsIn(round);
      }
      const later = options.map(({ price }) => price).filter((price) => price > round.cash);
      wake = Math.min(Infinity, ...later);
    }
    if (round.phase === "building") {
      watch?.(round);
      apply(round, { kind: "startWave" });
    }
    step(round);
  }
}

export function createThinker(content: Content, mind: Mind) {
  const view: View = createView(content);
  const runThought: Thought = createThought(mind.run);

  /** The chance of winning in a run that waits for the next stop, or has just reached one. */
  function chance(run: Run): number {
    if (run.phase === "won") return 1;
    if (run.phase === "lost") return 0;
    runThought.see(view.seeRun(run), []);
    return chanceFrom(runThought.value());
  }

  /** All that can be done at the current stop, with its chance. In towns, two purchases in a row are considered. */
  function picks(
    run: Run,
    depth = 2,
    isAllowed: Allowed = () => true,
  ): { pick: Pick | undefined; chance: number }[] {
    const stop = currentStop(run)!;
    const found: { pick: Pick | undefined; chance: number }[] = [];
    const after = (index: number, tower: string | undefined, luck?: number) => {
      const copy = copyRun(run);
      if (luck !== undefined) {
        copy.stops = run.stops.map((other) => other.id === stop.id ? { ...other, luck } : other);
      }
      choose(content, copy, index, tower);
      copy.stops = run.stops;
      return copy.phase === "reward"
        ? bestOf(picks(copy, depth - 1, isAllowed)).chance
        : chance(copy);
    };
    if (stop.kind === "town") {
      const copy = copyRun(run);
      leave(copy);
      found.push({ pick: undefined, chance: chance(copy) });
      if (depth === 0) return found;
    }
    choicesAt(content, run, stop).forEach((choice, index) => {
      if (!isAllowed(choice) || obstacleTo(content, run, choice)) return;
      for (const tower of choice.towers ?? [undefined]) {
        const { bet } = choice;
        const value = bet
          ? bet.chance * after(index, tower, 0) + (1 - bet.chance) * after(index, tower, 0.999999)
          : after(index, tower);
        found.push({ pick: { index, tower }, chance: value });
      }
    });
    return found;
  }

  const rides = (run: Run) =>
    reachable(run).map(({ id }) => {
      const copy = copyRun(run);
      travel(copy, id);
      return { stop: id, chance: chance(copy) };
    });

  /** The chance of winning after a battle that ended like this. */
  function chanceAfter(run: Run, round: Round): number {
    if (round.phase === "lost") return 0;
    const copy = copyRun(run);
    finishBattle(content, copy, round.vault);
    return copy.phase === "reward" ? bestOf(picks(copy, 1)).chance : chance(copy);
  }

  /** Judges the options of one battle, or of copies of it. */
  function battleMind(run: Run, start: Round) {
    const seen: BattleView = view.battleView(run, start);
    const thought = createThought(mind.battle);
    const judge = (round: Round, options: Option[]) => {
      thought.see(seen.see(round), seen.towers(round));
      const value = ({ price, spot, type, level, place, command }: Option) => {
        const changes = seen.changes(
          round.cash,
          price,
          command.kind === "build" ? spot.id : undefined,
        );
        return thought.valueWith(changes, place, seen.seeTower(spot, type, level));
      };
      const keep = thought.valueWith([seen.keeping, 1], -1, undefined);
      return { keep, values: options.map(value) };
    };
    const tactics: Tactics = {
      choose(round, options) {
        const { keep, values } = judge(round, options);
        const best = Math.max(...values);
        return best > keep ? options[values.indexOf(best)] : undefined;
      },
    };
    return { seen, judge, tactics };
  }

  const player: Player = {
    travel: (_, run) => bestOf(rides(run)).stop,
    decide(_, run, isAllowed) {
      const found = picks(run, 2, isAllowed);
      return found.length > 0 ? bestOf(found).pick : undefined;
    },
    fight(_, battle: Battle, run): Fought {
      const round = createRound(content, battle);
      const { tactics } = battleMind(run, round);
      const bought: string[] = [];
      battleOn(round, {
        choose(round, options) {
          const option = tactics.choose(round, options);
          if (option) bought.push(`${option.type.id}${option.level}@${option.spot.id}`);
          return option;
        },
      });
      return { vault: round.vault, tally: round.tally, bought };
    },
  };
  return { view, chance, picks, rides, chanceAfter, battleMind, player };
}
export type Thinker = ReturnType<typeof createThinker>;

/** The AI as a player for any game values. A thinker only knows those it was created with. */
export function thinkingPlayer(mind: Mind): Player {
  const known = new WeakMap<Content, Player>();
  const playerFor = (content: Content): Player => {
    const player = known.get(content) ?? createThinker(content, mind).player;
    known.set(content, player);
    return player;
  };
  return {
    travel: (content, run) => playerFor(content).travel(content, run),
    decide: (content, run, isAllowed) => playerFor(content).decide(content, run, isAllowed),
    fight: (content, battle, run) => playerFor(content).fight(content, battle, run),
  };
}

export const bestOf = <T extends { chance: number }>(list: T[]): T =>
  list.reduce((best, one) => one.chance > best.chance ? one : best);
