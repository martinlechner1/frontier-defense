/** Creates the overworld of a run. See plan.md of 003-overworld. */

import { type Content, linesOf, STOPS, type TowerType, type WaveGroup } from "./content.ts";

/** What a stop can give. The player takes one of its offers. */
export type Offer =
  /** The next upgrade in this order that is still locked. */
  | { kind: "line"; towers: string[] }
  | { kind: "bonus"; bonus: string }
  | { kind: "gold"; amount: number };

export interface Stop {
  /** Its place in the list of stops. */
  readonly id: number;
  /** 0 for the first stop of a run and 5 for the hideout. */
  readonly column: number;
  readonly row: number;
  readonly kind: "skirmish" | "wanted" | "town" | "hideout";
  /** The stops to which a trail leads. */
  readonly next: number[];
  /** Missing in towns. */
  readonly battle?: { gang: string; map: string; waves: number };
  readonly offers: Offer[];
  /** For the vault, in addition to the offer. */
  readonly gold: number;
}

/** Towns lie only here, so that every path has at least three battles before the hideout. */
const TOWN_COLUMNS = [2, 4];
const LAST = STOPS - 1;
/** Nearly every overworld follows the rules after a few attempts. */
const MAX_ATTEMPTS = 5000;

interface Dice {
  /** A number from 0 up to, but not including, 1. */
  next(): number;
  chance(share: number): boolean;
  between(min: number, max: number): number;
  shuffled<T>(list: readonly T[]): T[];
}

function createDice(seed: number): Dice {
  let value = Math.abs(Math.trunc(seed)) % 2147483646 + 1;
  const next = () => (value = value * 48271 % 2147483647) / 2147483647;
  // The first numbers of small seeds are all small.
  for (let i = 0; i < 5; i++) next();
  return {
    next,
    chance: (share) => next() < share,
    between: (min, max) => min + Math.floor(next() * (max - min + 1)),
    shuffled: (list) =>
      list.map((entry) => ({ entry, order: next() })).sort((a, b) => a.order - b.order)
        .map(({ entry }) => entry),
  };
}

/** Everything the base towers can become, one list for each way through the tree. */
const upgradeLines = (content: Content): string[][] =>
  content.towers.flatMap(linesOf).map((line) => line.slice(1).map((type) => type.id));

export function createOverworld(content: Content, seed: number): Stop[] {
  const dice = createDice(seed);
  const maps = dice.shuffled(content.maps).map((map) => map.id);
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    const stops = drawStops(content, dice, maps);
    if (followsTheRules(content, stops)) return stops;
  }
  throw new Error("The game data allows no overworld that follows the rules");
}

function drawStops(content: Content, dice: Dice, maps: string[]): Stop[] {
  const sizes = Array.from({ length: STOPS }, (_, i) => i === LAST ? 1 : dice.chance(0.7) ? 3 : 2);
  const stops: Stop[] = [];
  sizes.forEach((size, column) => {
    const firstOfNext = stops.length + size;
    const kinds = drawKinds(dice, column, size);
    const lines = dice.shuffled(upgradeLines(content));
    const gangs = dice.shuffled(
      content.gangs.filter((gang) => gang.from <= column + 1 && column + 1 <= gang.to),
    );
    kinds.forEach((kind, row) => {
      const next = drawTrails(dice, size, sizes[column + 1] ?? 0, row);
      stops.push({
        id: stops.length,
        column,
        row,
        kind,
        next: next.map((r) => firstOfNext + r),
        ...(kind !== "town" && {
          battle: {
            gang: gangs[row % gangs.length]!.id,
            // The same for the whole column, so that two battles in a row are never on the same map.
            map: maps[column % maps.length]!,
            waves: drawWaves(content, dice, kind),
          },
        }),
        offers: drawOffers(content, dice, kind, column, lines),
        gold: kind === "wanted" ? content.run.gold.wanted : 0,
      });
    });
  });
  return stops;
}

function drawKinds(dice: Dice, column: number, size: number): Stop["kind"][] {
  if (column === LAST) return ["hideout"];
  if (column === 0) return Array.from({ length: size }, () => "skirmish" as const);
  const kinds: Stop["kind"][] = ["skirmish", "wanted"];
  if (size === 3) {
    const hasTown = TOWN_COLUMNS.includes(column);
    kinds.push(hasTown ? "town" : dice.chance(0.5) ? "skirmish" : "wanted");
  } else if (TOWN_COLUMNS.includes(column) && dice.chance(0.5)) {
    kinds[dice.between(0, 1)] = "town";
  }
  return dice.shuffled(kinds);
}

/** The rows of the next column to which trails lead. Together they reach every stop there. */
function drawTrails(dice: Dice, size: number, nextSize: number, row: number): number[] {
  if (nextSize < 3) return Array.from({ length: nextSize }, (_, i) => i);
  if (row === 0) return [0, 1];
  if (row === size - 1) return [1, 2];
  return [[0, 1, 2], [0, 1], [1, 2]][dice.between(0, 2)]!;
}

function drawWaves(content: Content, dice: Dice, kind: "skirmish" | "wanted" | "hideout"): number {
  const { waves } = content.run;
  return kind === "hideout" ? waves.hideout : dice.between(...waves[kind]);
}

/** Takes lines from the given list, so that the stops of a column offer different ones. */
function drawOffers(
  content: Content,
  dice: Dice,
  kind: Stop["kind"],
  column: number,
  lines: string[][],
): Offer[] {
  const takeLine = (besides?: Offer): Offer => {
    const start = besides?.kind === "line" ? besides.towers[0] : undefined;
    const i = Math.max(0, lines.findIndex((towers) => towers[0] !== start));
    const [towers] = lines.splice(i, 1);
    if (lines.length === 0) lines.push(...dice.shuffled(upgradeLines(content)));
    return { kind: "line", towers: towers! };
  };
  if (kind === "hideout") return [];
  if (kind === "town") return [{ kind: "gold", amount: content.run.gold.town }, takeLine()];
  if (kind === "wanted") {
    const first = takeLine();
    return [first, takeLine(first)];
  }
  const { bonuses } = content.run;
  if (column > 0 && bonuses.length > 0 && dice.chance(0.25)) {
    return [{ kind: "bonus", bonus: bonuses[dice.between(0, bonuses.length - 1)]!.id }];
  }
  return [takeLine()];
}

/** All ways from a first stop to the hideout. */
export function pathsOf(stops: Stop[]): Stop[][] {
  const from = (stop: Stop): Stop[][] =>
    stop.next.length === 0
      ? [[stop]]
      : stop.next.flatMap((id) => from(stops[id]!)).map((path) => [stop, ...path]);
  return stops.filter((stop) => stop.column === 0).flatMap(from);
}

/** What holds on every path: enough upgrades, and no armour before there can be an answer to it. */
function followsTheRules(content: Content, stops: Stop[]): boolean {
  const basics = new Set(upgradeLines(content).map((line) => line[0]!));
  const armour = Math.max(0, ...content.bandits.map((bandit) => bandit.armour ?? 0));
  const answers = new Set(
    content.towers.flatMap(linesOf).flat().filter((type) => beats(type, armour)).map((t) => t.id),
  );
  const armoured = new Set(content.bandits.filter((b) => b.armour).map((bandit) => bandit.id));
  const hasArmour = stops.map((stop) =>
    stop.battle !== undefined &&
    wavesOf(content, stop).flat().some((group) => armoured.has(group.bandit))
  );
  const isEnough = (owned: string[]) => {
    const level2 = owned.filter((id) => basics.has(id)).length;
    return level2 >= 2 && owned.length > level2;
  };
  /** The given sets are all that a player can own on arrival. */
  const holdsFrom = (stop: Stop, sets: string[][]): boolean => {
    if (hasArmour[stop.id] && !sets.some((owned) => owned.some((id) => answers.has(id)))) {
      return false;
    }
    if (stop.kind === "hideout") return sets.some(isEnough);
    const later = new Map<string, string[]>();
    for (const owned of sets) {
      for (const offer of stop.offers) {
        const step = offer.kind === "line" && offer.towers.find((id) => !owned.includes(id));
        const set = step ? [...owned, step].sort() : owned;
        later.set(set.join(), set);
      }
    }
    return stop.next.every((id) => holdsFrom(stops[id]!, [...later.values()]));
  };
  return stops.filter((stop) => stop.column === 0).every((stop) => holdsFrom(stop, [[]]));
}

/** Whether most of each hit gets through the armour. */
function beats({ effect }: TowerType, armour: number): boolean {
  if (effect.kind === "slow") return false;
  if (effect.kind === "blast" && effect.ignoresArmour) return true;
  return effect.amount > 1.5 * armour;
}

/** The waves of a battle. The number of outlaws depends on how far the stop is. */
export function wavesOf(content: Content, { battle, column, kind }: Stop): WaveGroup[][] {
  if (!battle) return [];
  const gang = content.gangs.find((gang) => gang.id === battle.gang)!;
  const factor = kind === "wanted" ? content.run.wantedStrength : 1;
  const { bossHealth, strength: base } = content.run.stops[column]!;
  const strength = base * factor;
  const isBoss = (id: string) => content.bandits.find((bandit) => bandit.id === id)!.boss;
  const join = (wave: WaveGroup[], i: number) => {
    const isLast = i === battle.waves - 1;
    return kind === "wanted" && isLast ? [...wave, ...gang.wanted ?? []] : wave;
  };
  return gang.waves.slice(0, battle.waves).map(join).map((wave) =>
    wave.map((group) => {
      if (isBoss(group.bandit)) {
        return kind === "wanted" ? { ...group, toughness: bossHealth } : group;
      }
      const count = Math.max(1, Math.round(group.count * strength));
      // Stronger gangs come closer together, but also for longer.
      return { ...group, count, interval: group.interval * Math.sqrt(group.count / count) };
    })
  );
}
