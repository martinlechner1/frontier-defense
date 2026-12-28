/**
 * Plays to find out what is better. Runs and battles are copied at one decision, each option is played to the
 * end, and the results become examples to learn from. See research.md of 010-strategy-ai.
 */

import { type Content, linesOf, STOPS } from "../../src/sim/content.ts";
import { apply, createRound, type Round } from "../../src/sim/round.ts";
import {
  battleOf,
  choose,
  createRun,
  currentStop,
  leave,
  reachable,
  type Run,
  travel,
} from "../../src/sim/run.ts";
import { createRandom, normal, type Random } from "./battles.ts";
import { copyRound, copyRun, isEnded, playOn } from "./branch.ts";
import { possibleUpgrades } from "./experiments.ts";
import { type Pack, pack, type Sample } from "./net.ts";
import type { Pick, Player } from "./player.ts";
import { battleOn, type Option, optionsIn, type Tactics, type Thinker } from "./thinker.ts";

export interface Plan {
  /** The seed of the first run. */
  first: number;
  /** When to stop, and after how many runs at the latest. */
  until: number;
  most?: number;
  help: Help;
}

/**
 * As long as no run is won, all decisions would look equally bad. So at first, smaller successes count as well,
 * from 1 for much to 0 for not at all.
 */
export interface Help {
  /** For a vault that is kept in a battle. */
  battle: number;
  /** For getting far. */
  run: number;
}

export interface Lessons {
  run: Pack;
  battle: Pack;
  runs: number;
  battles: number;
}

/** The share of runs that begin in the middle, and of battles from which something is learned. */
const MIDDLE = 0.6;
const BATTLES = 0.3;
/**
 * The hideout decides most runs, but only runs that get there teach anything about it. So this share of the runs
 * from the middle begins shortly before it, and more is learned from its battle.
 */
const LATE = 0.4;
const LAST_BATTLE = 0.6;
/** The share of the runs from the middle that follow one line of towers. */
const THEMED = 0.35;
/** Decisions in lost and in safe situations teach little. This is about 5 and 95 percent. */
const OPEN = 3;

type Known = Omit<Sample, "target" | "group">;

/** A run at any stop, with upgrades and a vault that are often better or worse than they would be. */
function middleOf(content: Content, seed: number, random: Random): Run {
  const run = createRun(content, seed);
  const stops = random() < LATE ? 11 + Math.floor(random() * 4) : 1 + Math.floor(random() * 14);
  for (let i = 0; i < stops; i++) {
    const next = reachable(run);
    travel(run, next[Math.floor(random() * next.length)]!.id);
    run.phase = "travelling";
  }
  const pick = <T>(list: readonly T[]): T | undefined => list[Math.floor(random() * list.length)];
  const times = (count: number, act: () => void) => {
    for (let i = 0; i < Math.round(count); i++) act();
  };
  times(0.6 * stops + 1.5 * normal(random), () => {
    const id = pick(possibleUpgrades(content, run));
    if (id) run.unlocked.push(id);
  });
  times(random() * stops / 4, () => {
    const bonus = pick(content.run.bonuses.filter(({ id }) => !run.bonuses.includes(id)));
    if (bonus) run.bonuses.push(bonus.id);
  });
  times(random() * stops / 2, () => {
    const tower = pick([...content.towers.map(({ id }) => id), ...run.unlocked])!;
    run.buffs.push({ tower, buff: pick(content.run.buffs)!.id });
  });
  run.vault = Math.round(content.run.vault * (random() < 0.4 ? 1 : 0.1 + 0.9 * random()));
  run.nuggets = Math.floor(250 * random() ** 2);
  return run;
}

/**
 * A run from the middle that has all upgrades of one random line, and most buffs for its towers. Otherwise the AI
 * would hardly ever see what such a plan is worth, as it consists of many decisions that only pay off together.
 */
export function themedRun(content: Content, seed: number, random: Random): Run {
  const run = middleOf(content, seed, random);
  const lines = content.towers.flatMap(linesOf).filter((line) => line.length > 2);
  const line = lines[Math.floor(random() * lines.length)]!;
  // Nobody has more upgrades because of the plan.
  const count = Math.max(line.length - 1, run.unlocked.length);
  run.unlocked = line.slice(1).map(({ id }) => id);
  while (run.unlocked.length < count) {
    const open = possibleUpgrades(content, run);
    if (open.length === 0) break;
    run.unlocked.push(open[Math.floor(random() * open.length)]!);
  }
  const own = [...content.towers.map(({ id }) => id), ...run.unlocked];
  run.buffs = run.buffs.map(({ buff }) => {
    const towers = random() < 0.8 ? line.slice(1).map(({ id }) => id) : own;
    return { buff, tower: towers[Math.floor(random() * towers.length)]! };
  });
  return run;
}

/** Any of the things that can be done at a stop, however bad it looks. */
export function tryAnything(thinker: Thinker, run: Run, random: Random): Pick | undefined {
  // Without looking any further, a town only offers to ride on.
  const list = thinker.picks(run, 1);
  return list[Math.floor(random() * list.length)]!.pick;
}

export function learnFrom(
  content: Content,
  thinker: Thinker,
  { first, until, help, most = Infinity }: Plan,
): Lessons {
  const random = createRandom(first);
  const samples = { run: [] as Sample[], battle: [] as Sample[] };
  let group = 0;
  let [runs, battles] = [0, 0];

  /** From 0 to 1. */
  function scoreOf(run: Run, round: Round): number {
    const chance = thinker.chanceAfter(run, round);
    if (help.battle === 0) return chance;
    const kept = round.phase === "lost"
      ? 0.4 * round.wave / round.battle.waves.length
      : 0.5 + 0.5 * round.vault / content.run.vault;
    return (1 - help.battle) * chance + help.battle * kept;
  }

  const scoreOfRun = (run: Run) =>
    run.phase === "won" ? 1 : help.run * 0.5 * (run.path.length - 1) / STOPS;

  /** Often tries something else, or saves for something that is too expensive now. */
  function explorer(tactics: Tactics): Tactics {
    const tries = random() < 0.5 ? 0.05 : 0.25;
    const saves = 0.15 * random();
    let goal: string | undefined;
    const nameOf = ({ command }: Option) => JSON.stringify(command);
    const pick = (options: Option[]) => options[Math.floor(random() * options.length)];
    return {
      choose(round, options) {
        if (goal) {
          const isPossible = optionsIn(round).some((option) => nameOf(option) === goal);
          const found = options.find((option) => nameOf(option) === goal);
          if (found || !isPossible) goal = undefined;
          if (found || isPossible) return found;
        }
        if (random() < saves) {
          const dear = optionsIn(round)
            .filter(({ price }) => price > round.cash && price < round.cash + 400);
          const wish = pick(dear);
          if (wish) {
            goal = nameOf(wish);
            return undefined;
          }
        }
        if (random() < tries) return random() < 0.2 ? undefined : pick(options);
        return tactics.choose(round, options);
      },
    };
  }

  /** Copies a battle at one moment and tries several options. */
  function learnBattle(run: Run) {
    const start = createRound(content, battleOf(content, run));
    const { seen, judge, tactics } = thinker.battleMind(run, start);
    const look = (round: Round, isKeeping: boolean): Known => {
      const main = seen.see(round);
      if (isKeeping) {
        main.index.push(seen.keeping);
        main.value.push(1);
      }
      return { main, parts: seen.towers(round) };
    };
    /** One in so many situations is remembered. */
    const remembering = (known: Known[], share: number): Tactics => ({
      choose(round, options) {
        const option = tactics.choose(round, options);
        if (random() < share) known.push(look(round, false));
        if (!option && random() < share) known.push(look(round, true));
        return option;
      },
    });
    interface Moment {
      round: Round;
      options: Option[];
      values: number[];
    }
    let moment: Moment | undefined;
    let count = 0;
    const line = random() < 0.35 ? tactics : explorer(tactics);
    battleOn(start, {
      choose(round, options) {
        const { keep, values } = judge(round, options);
        const best = Math.max(keep, ...values);
        const isOpen = Math.abs(best) < OPEN || random() < 0.1;
        if (isOpen && random() * ++count < 1) moment = { round: copyRound(round), options, values };
        return line.choose(round, options);
      },
    });
    battles++;
    if (!moment) return;
    const { round, options, values } = moment;
    const order = options.map((option, i) => ({ option, value: values[i]! }))
      .sort((a, b) => b.value - a.value).map(({ option }) => option);
    const others = order.slice(3);
    const tried: (Option | undefined)[] = [undefined, ...order.slice(0, 3)];
    for (let i = 0; i < 2 && others.length > 0; i++) {
      tried.push(...others.splice(Math.floor(random() * others.length), 1));
    }
    group++;
    const single: Sample[] = [];
    for (const option of tried) {
      const copy = copyRound(round);
      if (option) apply(copy, option.command);
      const after = look(copy, !option);
      const known: Known[] = [];
      const going = remembering(known, 0.12);
      let isFirst = !option;
      battleOn(copy, {
        choose(round, options) {
          if (!isFirst) return going.choose(round, options);
          isFirst = false;
          return undefined;
        },
      });
      battles++;
      const target = scoreOf(run, copy);
      samples.battle.push({ ...after, target, group });
      for (const one of known.slice(0, 3)) single.push({ ...one, target, group: 0 });
    }
    for (const one of single) samples.battle.push({ ...one, group: ++group });
  }

  const { player } = thinker;
  const learning: Player = {
    ...player,
    fight(content, battle, run) {
      if (random() < (run.path.length === STOPS ? LAST_BATTLE : BATTLES)) learnBattle(run);
      battles++;
      return player.fight(content, battle, run);
    },
  };

  /** Remembers a run right after every decision, until it is known how it ends. */
  function watching(known: Known[]) {
    let last = "";
    return (run: Run) => {
      const place = `${run.path.length} ${run.phase === "travelling"}`;
      const isAfterBattle = run.phase === "reward" && currentStop(run)!.battle;
      if (run.path.length > 0 && place !== last && !isAfterBattle) {
        known.push({ main: thinker.view.seeRun(run), parts: [] });
      }
      last = place;
      return false;
    };
  }

  function addRun(known: Known[], run: Run, count: number) {
    const target = scoreOfRun(run);
    for (let i = 0; i < count && known.length > 0; i++) {
      const [one] = known.splice(Math.floor(random() * known.length), 1);
      samples.run.push({ ...one!, target, group: ++group });
    }
  }

  function learnRun(seed: number) {
    const start = random() < THEMED ? themedRun : middleOf;
    const run = random() < MIDDLE ? start(content, seed, random) : createRun(content, seed);
    const from = run.path.length;
    const column = from + Math.floor(random() * (15 - from));
    const atReward = column > from && random() < 0.6;
    const before: Known[] = [];
    const watch = watching(before);
    const tries = 0.15;
    // What came before a random decision says nothing about how good the AI is.
    const trying: Player = {
      ...learning,
      travel(content, run) {
        if (random() > tries) return player.travel(content, run);
        before.length = 0;
        const next = reachable(run);
        return next[Math.floor(random() * next.length)]!.id;
      },
      decide(content, run) {
        if (random() > tries) return player.decide(content, run);
        before.length = 0;
        return tryAnything(thinker, run, random);
      },
    };
    playOn(content, run, trying, {
      until(run) {
        watch(run);
        return run.path.length === column && run.phase === (atReward ? "reward" : "travelling");
      },
    });
    runs++;
    if (isEnded(run)) return addRun(before, run, 4);

    const options: ((run: Run) => void)[] = [];
    if (run.phase === "travelling") {
      for (const { stop } of thinker.rides(run).sort((a, b) => b.chance - a.chance)) {
        options.push((run) => travel(run, stop));
      }
    } else {
      const list = thinker.picks(run).sort((a, b) => b.chance - a.chance);
      const taken = list.splice(0, 2);
      for (let i = 0; i < 2 && list.length > 0; i++) {
        taken.push(...list.splice(Math.floor(random() * list.length), 1));
      }
      for (const { pick } of taken) {
        options.push((run) => pick ? choose(content, run, pick.index, pick.tower) : leave(run));
      }
    }
    const together = ++group;
    const single: { known: Known[]; run: Run }[] = [];
    options.forEach((act, i) => {
      const copy = copyRun(run);
      act(copy);
      const known: Known[] = [];
      playOn(content, copy, learning, { until: watching(known) });
      runs++;
      const target = scoreOfRun(copy);
      const decided = known.shift();
      if (decided) samples.run.push({ ...decided, target, group: together });
      single.push({ known, run: copy });
      if (i === 0) single.push({ known: before, run: copy });
    });
    for (const { known, run } of single) addRun(known, run, 3);
  }

  for (let seed = first; seed < first + most && Date.now() < until; seed++) learnRun(seed);
  return { run: pack(samples.run), battle: pack(samples.battle), runs, battles };
}
