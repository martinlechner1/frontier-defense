/** Lets runs go on in several ways, to measure what makes the difference. See plan.md of 010-strategy-ai. */

import { type Content, linesOf } from "../../src/sim/content.ts";
import type { Stop } from "../../src/sim/overworld.ts";
import {
  type Choice,
  choicesAt,
  choose,
  createRun,
  currentStop,
  leave,
  obstacleTo,
  reachable,
  type Run,
  travel,
} from "../../src/sim/run.ts";
import { reach } from "../../tests/content/play.ts";
import { createRandom, type Random } from "./battles.ts";
import { copyRun, isEnded, playOn } from "./branch.ts";
import { redraw } from "./luck.ts";
import type { Estimate, Group, Trial } from "./measure.ts";
import type { Fought, Pick, Player } from "./player.ts";
import type { Thinker } from "./thinker.ts";

/** The second opinion comes from another AI, as every AI has habits that say nothing about the game. */
export type Experiment = "gains" | "forks" | "towns" | "pairs" | "rules" | "second";

export interface Found {
  /** Early are the first seven stops. */
  when: "early" | "late" | "whole run";
  /** At the moment at which the runs went apart. */
  vault: number;
  group: Group;
  /** The run without any change, for the numbers about how the AI plays. */
  base?: Played;
}

/** What is told about a complete run. */
export interface Played {
  seed: number;
  won: boolean;
  vault: number;
  nuggets: number;
  /** Where it was lost, or the hideout. */
  end: { column: number; kind: Stop["kind"]; gang?: string | undefined };
  kinds: Stop["kind"][];
  /** By tower type. */
  damage: Record<string, number>;
  battles: { column: number; kind: Stop["kind"]; stolen: number; bought: string[] }[];
}

const EARLY = 7;
/** One more stop before the hideout, so that a gain can still matter. */
const LATEST = 14;

const pickFrom = <T>(list: readonly T[], random: Random): T =>
  list[Math.floor(random() * list.length)]!;
const shuffled = <T>(list: readonly T[], random: Random): T[] =>
  list.map((entry) => ({ entry, order: random() })).sort((a, b) => a.order - b.order)
    .map(({ entry }) => entry);
const between = (low: number, high: number, random: Random) =>
  low + Math.floor(random() * (high - low + 1));

/** The first upgrade of every line, and all that follow. */
export function upgradesOf(content: Content) {
  const lines = content.towers.flatMap(linesOf);
  const first = [...new Set(lines.map((line) => line[1]).filter((type) => type !== undefined))];
  const second = lines.flatMap((line) => line.slice(2).map((type) => ({ type, from: line[1]! })));
  return { first, second };
}

export function possibleUpgrades(content: Content, run: Run): string[] {
  const { first, second } = upgradesOf(content);
  return [
    ...first.map(({ id }) => id),
    ...second.filter(({ from }) => run.unlocked.includes(from.id)).map(({ type }) => type.id),
  ].filter((id) => !run.unlocked.includes(id));
}

const ended = (run: Run, labels: string[]): Trial => ({ labels, won: run.phase === "won" ? 1 : 0 });

/** Plays on until the player can ride to the next stop. Nothing if the run is lost before. */
function rideTo(content: Content, run: Run, player: Player, stops: number): Run | undefined {
  playOn(content, run, player, {
    until: (run) => run.path.length === stops && run.phase === "travelling",
  });
  return isEnded(run) ? undefined : run;
}

/** Visits one early and one late moment of the same run. */
function atTwoMoments(
  content: Content,
  player: Player,
  seed: number,
  random: Random,
  compare: (run: Run) => Group,
  first = 1,
): Found[] {
  const found: Found[] = [];
  const run = createRun(content, seed);
  for (const [low, high] of [[first, EARLY], [EARLY + 1, LATEST]] as const) {
    const moment = rideTo(content, run, player, between(low, high, random));
    if (!moment) break;
    const { vault } = run;
    found.push({ when: low > EARLY ? "late" : "early", vault, group: compare(run) });
  }
  return found;
}

interface Gain {
  labels: string[];
  give(run: Run): void;
}

/** Everything that a stop could give now. */
function gainsFor(content: Content, run: Run, random: Random): Gain[] {
  const upgrades = shuffled(possibleUpgrades(content, run), random).slice(0, 4).map((id): Gain => ({
    labels: [`upgrade ${id}`],
    give: (run) => run.unlocked.push(id),
  }));
  const bonuses = content.run.bonuses.filter(({ id }) => !run.bonuses.includes(id));
  const bonus = bonuses.length > 0 ? pickFrom(bonuses, random).id : undefined;
  const tower = pickFrom([...content.towers.map(({ id }) => id), ...run.unlocked], random);
  const buff = pickFrom(content.run.buffs, random).id;
  const others: Gain[] = [
    ...(bonus ? [{ labels: [`bonus ${bonus}`], give: (run: Run) => run.bonuses.push(bonus) }] : []),
    {
      labels: [`buff for ${tower}`, `kind ${buff}`],
      give: (run) => run.buffs.push({ tower, buff }),
    },
    { labels: ["nuggets 100"], give: (run) => run.nuggets += 100 },
    ...(run.vault < content.run.vault
      ? [{
        labels: ["gold 300"],
        give: (run: Run) => run.vault = Math.min(content.run.vault, run.vault + 300),
      }]
      : []),
  ];
  return [...upgrades, ...shuffled(others, random).slice(0, 2)];
}

/**
 * Gives something, or takes an upgrade away. Without the second one, what the AI nearly always owns could hardly
 * ever be measured.
 */
function gains(content: Content, player: Player, seed: number, random: Random): Found[] {
  const { second } = upgradesOf(content);
  return atTwoMoments(content, player, seed, random, (run) => {
    const isNeeded = (id: string) =>
      second.some(({ type, from }) => from.id === id && run.unlocked.includes(type.id));
    const lost = shuffled(run.unlocked.filter((id) => !isNeeded(id)), random).slice(0, 2);
    const kept = lost.map((id) => `upgrade ${id}`);
    const changes: Gain[] = [
      { labels: kept, give: () => {} },
      ...gainsFor(content, run, random).map(({ labels, give }) => ({
        labels: [...kept, ...labels],
        give,
      })),
      ...lost.map((id): Gain => ({
        labels: kept.filter((label) => label !== `upgrade ${id}`),
        give: (run) => run.unlocked = run.unlocked.filter((other) => other !== id),
      })),
    ];
    return changes.map(({ labels, give }) => {
      const copy = copyRun(run);
      give(copy);
      playOn(content, copy, player);
      return ended(copy, labels);
    });
  });
}

/** Two first upgrades: none of them, each alone, and both. */
function pairs(content: Content, player: Player, seed: number, random: Random): Found[] {
  return atTwoMoments(content, player, seed, random, (run) => {
    const open = upgradesOf(content).first.map(({ id }) => id)
      .filter((id) => !run.unlocked.includes(id));
    if (open.length < 2) return [];
    const two = shuffled(open, random).slice(0, 2).sort();
    return [[], [two[0]!], [two[1]!], two].map((unlocked) => {
      const copy = copyRun(run);
      copy.unlocked.push(...unlocked);
      playOn(content, copy, player);
      const labels = unlocked.map((id) => `upgrade ${id}`);
      return ended(copy, unlocked.length === 2 ? [...labels, `pair ${two.join(" ")}`] : labels);
    });
  });
}

/** Rides to every kind of stop that can be reached. Skirmishes are what the others are compared with. */
function forks(content: Content, player: Player, seed: number, random: Random): Found[] {
  return atTwoMoments(content, player, seed, random, (run) => {
    const next = [...Map.groupBy(reachable(run), ({ kind }) => kind).values()]
      .map((same) => pickFrom(same, random));
    if (next.length < 2) return [];
    const isLow = run.vault < content.run.vault * 0.6;
    return next.map(({ id, kind }) => {
      const copy = copyRun(run);
      travel(copy, id);
      playOn(content, copy, player);
      if (kind === "skirmish") return ended(copy, []);
      return ended(copy, [`to ${kind}, vault ${isLow ? "low" : "fine"}`]);
    });
  });
}

const kindOf = ({ gains: [gain] }: Choice) => gain?.kind;

/** Buys one thing of each kind first, or nothing at all. After that, the AI goes on as it likes. */
function towns(content: Content, player: Player, seed: number, random: Random): Found[] {
  const found: Found[] = [];
  const run = createRun(content, seed);
  while (!isEnded(run)) {
    playOn(content, run, player, {
      until: (run) => run.phase === "reward" && currentStop(run)!.kind === "town",
    });
    if (isEnded(run)) break;
    const stop = currentStop(run)!;
    const open = choicesAt(content, run, stop).map((choice, index) => ({ choice, index }))
      .filter(({ choice }) => !obstacleTo(content, run, choice));
    const one = [...Map.groupBy(open, ({ choice }) => kindOf(choice)).values()]
      .map((same) => pickFrom(same, random));
    if (one.length > 0) {
      const nothing = copyRun(run);
      leave(nothing);
      playOn(content, nothing, player);
      const group = [ended(nothing, [])];
      for (const { choice, index } of one) {
        const copy = copyRun(run);
        choose(content, copy, index, choice.towers && pickFrom(choice.towers, random));
        playOn(content, copy, player);
        group.push(ended(copy, [`buy ${kindOf(choice)}`]));
      }
      const { vault } = run;
      found.push({ when: stop.column < EARLY ? "early" : "late", vault, group });
    }
    playOn(content, run, player, { until: (run) => run.phase !== "reward" });
  }
  return found;
}

/** A player that differs in one thing, for a whole run. */
export interface Rule {
  name: string;
  player: Player;
  content?: Content;
}

const isUpgradeOf = (ids: string[]) => ({ gains }: Choice) =>
  gains.some((gain) => gain.kind === "upgrade" && ids.includes(gain.tower));

export function rulesFor(content: Content, player: Player, seed: number): Rule[] {
  const random = createRandom(seed + 5);
  const { first } = upgradesOf(content);
  const openTo = (run: Run) =>
    choicesAt(content, run, currentStop(run)!).map((choice, index) => ({ choice, index }))
      .filter(({ choice }) => !obstacleTo(content, run, choice));
  const isTown = (run: Run) => currentStop(run)!.kind === "town";
  const anyOf = (list: ReturnType<typeof openTo>): Pick | undefined => {
    const taken = list.length > 0 ? pickFrom(list, random) : undefined;
    if (!taken) return undefined;
    const { index, choice: { towers } } = taken;
    return { index, tower: towers && pickFrom(towers, random) };
  };
  const prefer = (is: (stop: Stop) => boolean): Player["travel"] => (content, run) => {
    const stop = player.travel(content, run);
    const liked = reachable(run).filter(is);
    return liked.length === 0 || liked.some(({ id }) => id === stop) ? stop : liked[0]!.id;
  };
  const changed = (change: (content: Content) => void): Content => {
    const copy = structuredClone(content);
    change(copy);
    return copy;
  };
  /** Takes what belongs to these towers whenever it can. */
  const follow = (ids: string[]): Player["decide"] => (content, run) => {
    const open = openTo(run);
    const upgrade = open.find(({ choice }) => isUpgradeOf(ids)(choice));
    if (upgrade) return { index: upgrade.index };
    const buff = open.find(({ choice }) => choice.towers?.some((id) => ids.includes(id)));
    if (!buff) return player.decide(content, run);
    return {
      index: buff.index,
      tower: buff.choice.towers!.filter((id) => ids.includes(id)).at(-1),
    };
  };
  /** Takes the best of the rest. If nothing else is offered, it has to take it. */
  const avoid = (id: string): Player["decide"] => (content, run) =>
    player.decide(content, run, (choice) => !isUpgradeOf([id])(choice)) ??
      (isTown(run) ? undefined : player.decide(content, run));
  const everyTower = (content: Content) => content.towers.flatMap(linesOf).flat();
  return [
    {
      name: "rides anywhere",
      player: { ...player, travel: (_, run) => pickFrom(reachable(run), random).id },
    },
    {
      name: "takes any reward",
      player: {
        ...player,
        decide: (content, run) => isTown(run) ? player.decide(content, run) : anyOf(openTo(run)),
      },
    },
    {
      name: "buys anything in town",
      player: {
        ...player,
        decide: (content, run) =>
          !isTown(run)
            ? player.decide(content, run)
            : random() < 0.3
            ? undefined
            : anyOf(openTo(run)),
      },
    },
    {
      name: "buys nothing in town",
      player: {
        ...player,
        decide: (content, run) => isTown(run) ? undefined : player.decide(content, run),
      },
    },
    {
      name: "hunts wanted gangs",
      player: { ...player, travel: prefer(({ kind }) => kind === "wanted") },
    },
    {
      name: "avoids wanted gangs",
      player: { ...player, travel: prefer(({ kind }) => kind !== "wanted") },
    },
    {
      name: "never trains towers",
      player,
      content: changed((copy) => {
        for (const type of everyTower(copy)) type.training = [1e9, 1e9];
      }),
    },
    {
      name: "gets no interest",
      player,
      content: changed(({ run }) => {
        run.interest = { share: 0, limit: 0 };
        // Some bonuses pay interest as well.
        run.bonuses = run.bonuses.map((bonus) => ({ ...bonus, interest: 0, limit: 0 }));
      }),
    },
    {
      name: "builds at most five towers",
      player,
      content: changed((copy) => {
        for (const map of copy.maps) {
          const best = map.spots.toSorted((a, b) => reach(map, b, 2.4) - reach(map, a, 2.4));
          map.spots = best.slice(0, 5);
        }
      }),
    },
    ...content.towers.flatMap(linesOf).map((line): Rule => ({
      name: `follows ${line.at(-1)!.id}`,
      player: { ...player, decide: follow(line.slice(1).map(({ id }) => id)) },
    })),
    ...first.map(({ id }): Rule => ({
      name: `without ${id}`,
      player: { ...player, decide: avoid(id) },
    })),
  ];
}

export function rules(content: Content, player: Player, seed: number, random: Random): Found[] {
  const base = play(content, player, seed);
  const chosen = shuffled(rulesFor(content, player, seed), random).slice(0, 6);
  const group: Group = [{ labels: [], won: base.won ? 1 : 0 }];
  for (const rule of chosen) {
    const run = createRun(content, seed);
    playOn(rule.content ?? content, run, rule.player);
    group.push(ended(run, [`rule ${rule.name}`]));
  }
  return [{ when: "whole run", vault: content.run.vault, group, base }];
}

/** The same AI once as it likes, and once without each first upgrade. */
function second(content: Content, player: Player, seed: number): Found[] {
  const without = rulesFor(content, player, seed).filter(({ name }) => name.startsWith("without "));
  const group = [{ name: "", player }, ...without].map(({ name, player }) => {
    const run = createRun(content, seed);
    playOn(content, run, player);
    return ended(run, name ? [`rule ${name}`] : []);
  });
  return [{ when: "whole run", vault: content.run.vault, group }];
}

export const EXPERIMENTS: Record<
  Experiment,
  (content: Content, player: Player, seed: number, random: Random) => Found[]
> = { gains, forks, towns, pairs, rules, second };

export function experiment(name: Experiment, content: Content, player: Player, seed: number) {
  return EXPERIMENTS[name](content, player, seed, createRandom(seed + 99))
    .filter(({ group }) => group.length > 1);
}

function played(content: Content, run: Run, seed: number, battles: Played["battles"]): Played {
  const { kind, column, battle } = currentStop(run)!;
  return {
    seed,
    won: run.phase === "won",
    vault: run.vault,
    nuggets: run.nuggets,
    end: { column, kind, gang: content.gangs.find(({ id }) => id === battle?.gang)?.name },
    kinds: run.path.map((id) => run.stops[id]!.kind),
    damage: run.tally.damage,
    battles,
  };
}

/** Plays one run and remembers what is needed to tell about it. */
export function play(content: Content, player: Player, seed: number): Played {
  const battles: Played["battles"] = [];
  const run = createRun(content, seed);
  playOn(content, run, player, {
    fought: (run, { vault, bought }) => {
      const { column, kind } = currentStop(run)!;
      battles.push({ column, kind, stolen: run.vault - vault, bought });
    },
  });
  return played(content, run, seed, battles);
}

/** What the AI says about its chance before every ride of a run, and whether it was right. */
export function estimates(content: Content, thinker: Thinker, seed: number): Estimate[] {
  const said: number[] = [];
  const run = createRun(content, seed);
  playOn(content, run, {
    ...thinker.player,
    travel(content, run) {
      said.push(thinker.chance(run));
      return thinker.player.travel(content, run);
    },
  });
  // The AI never has to judge the moment before the first ride, so it has not learned it.
  return said.slice(1).map((chance) => ({ chance, won: run.phase === "won" }));
}

/** One decision of an example run. The runs are copies that have just taken each option. */
export interface Turn {
  column: number;
  vault: number;
  nuggets: number;
  options: { name: string; run: Run }[];
  taken: number;
  /** What the battle before this decision brought. */
  before?: { kind: Stop["kind"]; place: string; stolen: number; towers: string[] } | undefined;
}

type Naming = (choice: Choice, tower: string | undefined) => string;

/** Follows one run and keeps what else would have been possible at every fork and reward. */
export function trace(
  content: Content,
  player: Player,
  seed: number,
  nameOf: Naming,
  nameOfStop: (stop: Stop) => string,
): Turn[] {
  const turns: Turn[] = [];
  let before: Turn["before"];
  const run = createRun(content, seed);
  const keep = (options: Turn["options"], taken: number) => {
    const { vault, nuggets } = run;
    turns.push({ column: run.path.length, vault, nuggets, options, taken, before });
    before = undefined;
  };
  const asked: Player = {
    travel(content, run) {
      const id = player.travel(content, run);
      const next = reachable(run);
      const options = next.map((stop) => {
        const copy = copyRun(run);
        travel(copy, stop.id);
        return { name: nameOfStop(stop), run: copy };
      });
      keep(options, next.findIndex((stop) => stop.id === id));
      return id;
    },
    decide(content, run) {
      const pick = player.decide(content, run);
      const isTown = currentStop(run)!.kind === "town";
      const list = choicesAt(content, run, currentStop(run)!).map((choice, index) => ({
        choice,
        index,
        // The tower that the AI would choose is only known for its own pick.
        tower: index === pick?.index ? pick.tower : choice.towers?.at(-1),
      })).filter(({ choice }) => !obstacleTo(content, run, choice));
      const options = list.map(({ choice, index, tower }) => {
        const copy = copyRun(run);
        choose(content, copy, index, tower);
        return { name: nameOf(choice, tower), run: copy };
      });
      if (isTown) {
        const copy = copyRun(run);
        leave(copy);
        options.push({ name: "Ride on", run: copy });
      }
      const taken = pick ? list.findIndex(({ index }) => index === pick.index) : options.length - 1;
      keep(options, taken);
      return pick;
    },
    fight: player.fight,
  };
  playOn(content, run, asked, {
    fought(run, { vault, bought }: Fought) {
      const stop = currentStop(run)!;
      before = {
        kind: stop.kind,
        place: content.maps.find(({ id }) => id === stop.battle!.map)!.name,
        stolen: run.vault - vault,
        towers: bought,
      };
    },
  });
  // The end, with nothing left to decide.
  const { vault, nuggets } = run;
  turns.push({ column: run.path.length, vault, nuggets, options: [], taken: 0, before });
  return turns;
}

/** How often a run is won from here, if what is still unknown is drawn anew each time. */
export function chanceOf(content: Content, player: Player, run: Run, seeds: number[]): number {
  if (isEnded(run)) return run.phase === "won" ? 1 : 0;
  const here = currentStop(run)?.id;
  const won = seeds.filter((seed) => {
    const copy = copyRun(run);
    const drawn = redraw(content, redraw(content, run.stops, seed, "offers"), seed + 1, "dice");
    // What is offered at this stop is known already.
    copy.stops = drawn.map((stop) =>
      stop.id === here && run.phase === "reward" ? run.stops[stop.id]! : stop
    );
    playOn(content, copy, player);
    return copy.phase === "won";
  });
  return won.length / seeds.length;
}
