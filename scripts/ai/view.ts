/** What a player can see, as numbers for the network. Nothing else reaches it (FR-003). */

import {
  type Content,
  type GameMap,
  linesOf,
  STOPS,
  type TowerType,
} from "../../src/sim/content.ts";
import type { Stats } from "../../src/sim/levels.ts";
import type { Stop } from "../../src/sim/overworld.ts";
import { type Round, statsIn } from "../../src/sim/round.ts";
import { currentStop, reachable, type Run } from "../../src/sim/run.ts";
import { positionAt } from "../../src/sim/trail.ts";

export interface List {
  index: number[];
  value: number[];
}

const KINDS = ["skirmish", "wanted", "town", "camp", "mystery", "hideout"] as const;
/** The trail is divided into this many parts, to tell which towers reach the same ones. */
const PARTS = 10;

/** Every input has a fixed place, which only depends on the content of the game. */
function createNames(names: string[]) {
  const places = new Map(names.map((name, i) => [name, i]));
  return {
    all: names,
    at(name: string): number {
      const place = places.get(name);
      if (place === undefined) throw new Error(`there is no input "${name}"`);
      return place;
    },
  };
}

function inputsOf(content: Content, types: TowerType[]) {
  const ids = (list: readonly { id: string }[], before: string) =>
    list.map(({ id }) => `${before} ${id}`);
  const kinds = (...before: string[]) =>
    before.flatMap((text) => KINDS.map((kind) => text.replace("*", kind)));
  const count = (from: number, to: number, before: string) =>
    Array.from({ length: to - from + 1 }, (_, i) => `${before} ${from + i}`);
  const run = [
    "stop",
    ...count(0, STOPS, "stop"),
    "vault",
    "vault is low",
    "vault is nearly empty",
    "nuggets",
    "upgrades",
    "late with few upgrades",
    ...ids(types, "has"),
    ...ids(content.run.bonuses, "has"),
    "buffs",
    ...content.run.buffs.flatMap(({ id }) => ids(types, `${id} for`)),
    ...kinds("ahead *", "most *", "near *", "at *", "at *, vault", "next *"),
    ...ids(content.gangs, "against"),
    ...ids(content.maps, "on"),
    "choosing",
  ];
  const battle = [
    ...run.map((name) => `run ${name}`),
    ...ids(content.maps, "map"),
    "waves",
    "interest",
    ...count(0, 3, "cash"),
    "free spots",
    "free reach",
    "vault",
    "vault is low",
    "stolen so far",
    "wave",
    "waves left",
    ...count(0, 6, "waves left"),
    "building",
    "wave runs",
    "keeps the money",
    ...ids(content.bandits, "next"),
    ...ids(content.bandits, "here"),
    "in danger",
    "health",
    "far",
  ];
  const tower = [
    ...types.map(({ id }) => id),
    ...count(1, 3, "level"),
    ...count(0, PARTS - 1, "part"),
    "reach",
    "slows",
    "slows, reach",
    "power",
    "power, reach",
    "power on many, reach",
    "strong hits",
    "wide",
    "against armour",
    "fire",
    "buffed",
  ];
  return { run, battle, tower };
}

/** Large amounts say less and less, but small ones decide what is affordable. */
const cashParts = (cash: number): [number, number, number, number] => [
  cash / 600,
  Math.min(1, cash / 60),
  Math.min(1, cash / 150),
  Math.min(1, cash / 350),
];

export function createView(content: Content) {
  const types = content.towers.flatMap(linesOf).flat()
    .filter((type, i, all) => all.indexOf(type) === i);
  const inputs = inputsOf(content, types);
  const names = {
    run: createNames(inputs.run),
    battle: createNames(inputs.battle),
    tower: createNames(inputs.tower),
  };
  const put = (list: List, place: number, value: number) => {
    if (value === 0) return;
    list.index.push(place);
    list.value.push(value);
  };

  /** The stops from here to the hideout: how many of each kind on average, and how far the next ones are. */
  const known = new WeakMap<Stop[], Map<number, Record<string, number>>>();
  function aheadOf(stops: Stop[]): Map<number, Record<string, number>> {
    let ahead = known.get(stops);
    if (ahead) return ahead;
    ahead = new Map();
    for (const { id, next } of stops.toReversed()) {
      const facts: Record<string, number> = {};
      for (const kind of KINDS) {
        const ways = next.map((to) => {
          const isIt = stops[to]!.kind === kind;
          const after = ahead!.get(to)!;
          return {
            count: after[kind]! + (isIt ? 1 : 0),
            most: after[`most ${kind}`]! + (isIt ? 1 : 0),
            far: isIt ? 1 : 1 + after[`far ${kind}`]!,
          };
        });
        const none = { count: 0, most: 0, far: STOPS };
        const list = ways.length > 0 ? ways : [none];
        facts[kind] = list.reduce((sum, { count }) => sum + count, 0) / list.length;
        facts[`most ${kind}`] = Math.max(...list.map(({ most }) => most));
        facts[`far ${kind}`] = Math.min(STOPS, ...list.map(({ far }) => far));
      }
      ahead.set(id, facts);
    }
    known.set(stops, ahead);
    return ahead;
  }

  /** A run between two decisions: about to choose the next stop, or right after choosing it. */
  function seeRun(run: Run): List {
    const list: List = { index: [], value: [] };
    const add = (name: string, value: number) => put(list, names.run.at(name), value);
    const stop = currentStop(run);
    const isHere = run.phase !== "travelling";
    const column = run.path.length;
    const vault = run.vault / content.run.vault;
    add("stop", column / STOPS);
    add(`stop ${column}`, 1);
    add("vault", vault);
    add("vault is low", Math.max(0, 0.5 - vault) * 2);
    add("vault is nearly empty", Math.max(0, 0.2 - vault) * 5);
    add("nuggets", run.nuggets / 200);
    add("upgrades", run.unlocked.length / 8);
    add("late with few upgrades", Math.max(0, column / 2 - run.unlocked.length) / 4);
    for (const id of run.unlocked) add(`has ${id}`, 1);
    for (const id of run.bonuses) add(`has ${id}`, 1);
    add("buffs", run.buffs.length / 5);
    for (const { tower, buff } of run.buffs) add(`${buff} for ${tower}`, 1);
    if (stop) {
      const facts = aheadOf(run.stops).get(stop.id)!;
      for (const kind of KINDS) {
        add(`ahead ${kind}`, facts[kind]! / 3);
        add(`most ${kind}`, facts[`most ${kind}`]! / 4);
        add(`near ${kind}`, 1 / facts[`far ${kind}`]!);
      }
    }
    if (isHere && stop) {
      add(`at ${stop.kind}`, 1);
      add(`at ${stop.kind}, vault`, vault);
      // What a mystery hides is only known once the battle has begun.
      const { battle } = stop;
      if (battle && stop.kind !== "mystery") {
        add(`against ${battle.gang}`, 1);
        add(`on ${battle.map}`, 1);
      }
    } else {
      add("choosing", 1);
      for (const kind of new Set(reachable(run).map((next) => next.kind))) add(`next ${kind}`, 1);
    }
    return merged(list);
  }

  /** The same input can appear twice, such as two equal buffs. */
  function merged({ index, value }: List): List {
    const sums = new Map<number, number>();
    index.forEach((place, i) => sums.set(place, (sums.get(place) ?? 0) + value[i]!));
    return { index: [...sums.keys()], value: [...sums.values()] };
  }

  const covered = new Map<string, number[]>();
  /** How much of each part of the trail lies within range, in map units. */
  function coverage(
    map: GameMap,
    round: Round,
    spot: { id: string; x: number; y: number },
    range: number,
  ) {
    const key = `${map.id} ${spot.id} ${range}`;
    const found = covered.get(key);
    if (found) return found;
    const { trails } = round;
    const { length } = trails[0]!;
    const parts = new Array<number>(PARTS).fill(0);
    const count = Math.round(length / 0.05);
    for (let i = 0; i < count; i++) {
      // Only a part of the outlaws rides along each trail.
      for (const trail of trails) {
        const { x, y } = positionAt(trail, (i + 0.5) * length / count);
        if ((x - spot.x) ** 2 + (y - spot.y) ** 2 <= range ** 2) {
          parts[Math.floor(i * PARTS / count)]! += length / count / trails.length;
        }
      }
    }
    covered.set(key, parts);
    return parts;
  }

  /** Remembers what does not change during a battle. */
  function battleView(run: Run, start: Round) {
    const { map, waves } = start.battle;
    const fixed: List = { index: [], value: [] };
    const at = (name: string) => names.battle.at(name);
    const seen = seeRun(run);
    seen.index.forEach((place, i) => put(fixed, at(`run ${inputs.run[place]}`), seen.value[i]!));
    put(fixed, at(`map ${map.id}`), 1);
    put(fixed, at("waves"), waves.length / 15);
    put(fixed, at("interest"), start.battle.interest.share * 5);
    const cash = [0, 1, 2, 3].map((i) => at(`cash ${i}`));
    const free = [at("free spots"), at("free reach")] as const;
    const reach = new Map(map.spots.map((spot) => [
      spot.id,
      coverage(map, start, spot, 2.4).reduce((sum, part) => sum + part, 0),
    ]));
    const statsOf = new Map<string, Stats>();
    const stats = (type: TowerType, level: number): Stats => {
      const key = type.id + level;
      let found = statsOf.get(key);
      if (!found) statsOf.set(key, found = statsIn(start, type, level));
      return found;
    };
    const towers = new Map<string, List>();

    /** One tower. It looks the same wherever the same type and level stands on the same spot. */
    function seeTower(
      spot: { id: string; x: number; y: number },
      type: TowerType,
      level: number,
    ): List {
      const key = `${spot.id} ${type.id} ${level}`;
      const found = towers.get(key);
      if (found) return found;
      const list: List = { index: [], value: [] };
      const add = (name: string, value: number) => put(list, names.tower.at(name), value);
      const { effect, range, cooldown } = stats(type, level);
      add(type.id, 1);
      add(`level ${level}`, 1);
      const parts = coverage(map, start, spot, range);
      const total = parts.reduce((sum, part) => sum + part, 0);
      parts.forEach((part, i) => add(`part ${i}`, part / 2));
      add("reach", total / 8);
      if (effect.kind === "slow") {
        add("slows", (1 - effect.factor) * Math.min(2, effect.duration / cooldown / 2));
        add("slows, reach", (1 - effect.factor) * (effect.targets ?? 1) * total / 16);
      } else {
        const many = effect.kind === "blast" ? 1 + effect.radius : effect.targets ?? 1;
        add("power", effect.amount / cooldown / 40);
        add("power, reach", effect.amount / cooldown * total / 300);
        add("power on many, reach", effect.amount / cooldown * many * total / 900);
        add("strong hits", Math.min(2, effect.amount / 80));
        add("wide", effect.kind === "blast" ? effect.radius : 0);
        add("against armour", effect.kind === "blast" && effect.ignoresArmour ? 1 : 0);
        const fire = effect.kind === "blast" ? effect.fire : undefined;
        add("fire", fire ? fire.amount * fire.duration / fire.interval / 60 : 0);
      }
      const buffs = start.battle.buffs.filter(({ tower }) => tower === type.id).length;
      add("buffed", buffs / 2);
      towers.set(key, list);
      return list;
    }

    function see(round: Round): List {
      const list: List = { index: [...fixed.index], value: [...fixed.value] };
      const add = (name: string, value: number) => put(list, at(name), value);
      const isBuilding = round.phase === "building";
      const left = waves.length - round.wave;
      cashParts(round.cash).forEach((part, i) => put(list, cash[i]!, part));
      add("vault", round.vault / content.run.vault);
      add("vault is low", Math.max(0, 0.5 - round.vault / content.run.vault) * 2);
      add("stolen so far", (round.battle.vault - round.vault) / content.run.vault);
      add("wave", round.wave / 15);
      add("waves left", left / 15);
      add(`waves left ${Math.min(left, 6)}`, 1);
      add(isBuilding ? "building" : "wave runs", 1);
      const freeSpots = map.spots.filter((spot) =>
        !round.towers.some((tower) => tower.spot === spot)
      );
      put(list, free[0], freeSpots.length / 10);
      put(list, free[1], freeSpots.reduce((sum, { id }) => sum + reach.get(id)!, 0) / 40);
      if (isBuilding) {
        // The preview shows types and numbers of the next wave, but no more.
        for (const { bandit, count } of waves[round.wave] ?? []) add(`next ${bandit}`, count / 10);
      } else {
        let [health, far] = [0, 0];
        for (const outlaw of round.bandits) {
          health += outlaw.health;
          far = Math.max(far, outlaw.distance / round.trails[0]!.length);
          add("in danger", outlaw.health / 1000 * (outlaw.distance / round.trails[0]!.length) ** 3);
          add(`here ${outlaw.type.id}`, 0.1);
        }
        add("health", Math.log1p(health / 200) / 3);
        add("far", far);
        for (const { type } of round.arrivals) add(`next ${type.id}`, 0.1);
      }
      return merged(list);
    }
    return {
      see,
      /** Nothing is bought until more can be afforded. Without it, a purchase could still follow at once. */
      keeping: at("keeps the money"),
      seeTower,
      stats,
      towers: (round: Round) =>
        round.towers.map(({ spot, type, level }) => seeTower(spot, type, level)),
      /** What changes if this much is paid, and if a free spot is used. */
      changes(cash0: number, paid: number, spot?: string): number[] {
        const [before, after] = [cashParts(cash0), cashParts(cash0 - paid)];
        const list = before.flatMap((part, i) => [cash[i]!, after[i]! - part]);
        if (spot !== undefined) list.push(free[0], -1 / 10, free[1], -reach.get(spot)! / 40);
        return list;
      },
    };
  }

  return { inputs, types, seeRun, battleView };
}
export type View = ReturnType<typeof createView>;
export type BattleView = ReturnType<View["battleView"]>;
