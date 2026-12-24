/** Creates the overworld of a run. See plan.md of 008-branching-overworld. */

import { type Content, linesOf, STOPS, type TowerType, type WaveGroup } from "./content.ts";

/** What a stop can give. */
export type Offer =
  /** The next upgrade in this order that is still locked. */
  | { kind: "line"; towers: string[] }
  | { kind: "bonus"; bonus: string }
  /** For a tower type that the player chooses. */
  | { kind: "buff"; buff: string }
  /** For the vault. */
  | { kind: "gold"; amount: number }
  | { kind: "nuggets"; amount: number };

export interface Stop {
  /** Its place in the list of stops. */
  readonly id: number;
  /** The row across the trails: 0 for the first stop of a run and 14 for the hideout. */
  readonly column: number;
  /** The lane, from 0 to 4. */
  readonly row: number;
  readonly kind: "skirmish" | "wanted" | "town" | "camp" | "mystery" | "hideout";
  /** The stops to which a trail leads. */
  readonly next: number[];
  /** Missing where nobody fights. A mystery with a battle is an ambush. */
  readonly battle?: { gang: string; map: string; waves: number };
  readonly offers: Offer[];
  /** What happens at a mystery stop without a battle. */
  readonly event?: string;
  /** From 0 up to 1. Decides whether a bet is won, and about the buff for a wanted gang. */
  readonly luck: number;
}

export const LANES = 5;
const LAST = STOPS - 1;
/** So many trails are laid. Where they share stops, they meet and split. */
const ROUTES = 5;
/** On every trail, with the hideout and without ambushes. */
const BATTLES = { least: 8, most: 10 };
/** So many stops without a battle may follow each other. Fewer than there are maps. */
const MOST_QUIET = 2;
/** So many skirmishes may follow each other. */
const MOST_SKIRMISHES = 2;
/** Seconds after the start of the wave, so that others are ahead of him. */
const MINIBOSS_DELAY = 3;
/** No wanted gang before this row, as nobody can prepare for one with a single upgrade. */
const FIRST_WANTED = 3;
const MAX_ATTEMPTS = 500;
const MAX_REPAIRS = 3000;

type Kind = Stop["kind"];
/** A stop whose offers are not known yet. */
type Place = { column: number; row: number; next: number[]; kind: Kind };

interface Dice {
  /** A number from 0 up to, but not including, 1. */
  next(): number;
  chance(share: number): boolean;
  between(min: number, max: number): number;
  pick<T>(list: readonly T[]): T;
  shuffled<T>(list: readonly T[]): T[];
}

function createDice(seed: number): Dice {
  let value = Math.abs(Math.trunc(seed)) % 2147483646 + 1;
  const next = () => (value = value * 48271 % 2147483647) / 2147483647;
  // The first numbers of small seeds are all small.
  for (let i = 0; i < 5; i++) next();
  const between = (min: number, max: number) => min + Math.floor(next() * (max - min + 1));
  return {
    next,
    chance: (share) => next() < share,
    between,
    pick: (list) => list[between(0, list.length - 1)]!,
    shuffled: (list) =>
      list.map((entry) => ({ entry, order: next() })).sort((a, b) => a.order - b.order)
        .map(({ entry }) => entry),
  };
}

/** Everything the base towers can become, one list for each way through the tree. */
const upgradeLines = (content: Content): string[][] =>
  content.towers.flatMap(linesOf).map((line) => line.slice(1).map((type) => type.id));

const isQuiet = (kind: Kind) => kind === "town" || kind === "camp" || kind === "mystery";

export function createOverworld(content: Content, seed: number): Stop[] {
  const dice = createDice(seed);
  const maps = content.maps.map((map) => map.id);
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    const places = layTrails(dice);
    if (!drawKinds(content, dice, places)) continue;
    const stops = drawStops(content, dice, places, maps);
    if (givesEnough(content, stops)) return stops;
  }
  throw new Error("The game data allows no overworld that follows the rules");
}

/** Lays trails from the first row to the hideout that only lead to nearby stops and never cross. */
function layTrails(dice: Dice): Place[] {
  const lanes = Array.from({ length: LANES }, (_, lane) => lane);
  const starts = dice.shuffled(lanes);
  /** For each row and lane, the lanes of the next row to which trails lead. */
  const links = Array.from({ length: LAST }, () => lanes.map(() => new Set<number>()));
  for (let route = 0; route < ROUTES; route++) {
    // The first three start on different lanes, so that there are at least three first stops.
    let lane = route < 3 ? starts[route]! : dice.pick(lanes);
    for (const row of links.slice(0, -1)) {
      const open = [lane - 1, lane, lane + 1].filter((to) =>
        lanes.includes(to) && !(to !== lane && row[to]!.has(lane))
      );
      const to = dice.pick(open);
      row[lane]!.add(to);
      lane = to;
    }
    links.at(-1)![lane]!.add(Math.floor(LANES / 2));
  }
  const places: Place[] = [];
  const idOf = new Map<string, number>();
  links.forEach((row, column) =>
    row.forEach((next, lane) => {
      if (next.size === 0) return;
      idOf.set(`${column} ${lane}`, places.length);
      places.push({ column, row: lane, next: [...next].sort(), kind: "skirmish" });
    })
  );
  idOf.set(`${LAST} ${Math.floor(LANES / 2)}`, places.length);
  places.push({ column: LAST, row: Math.floor(LANES / 2), next: [], kind: "hideout" });
  for (const place of places) {
    place.next = place.next.map((lane) => idOf.get(`${place.column + 1} ${lane}`)!);
  }
  return places;
}

/** Draws what waits at each stop, and again where a rule is broken. False if that does not help. */
function drawKinds(content: Content, dice: Dice, places: Place[]): boolean {
  const { frequency } = content.run;
  const kinds = Object.keys(frequency) as (keyof typeof frequency)[];
  const total = kinds.reduce((sum, kind) => sum + frequency[kind], 0);
  const draw = (column: number): Kind => {
    if (column === 0) return "skirmish";
    // The last chance to spend nuggets.
    if (column === LAST - 1) return "town";
    let value = dice.next() * total;
    const kind = kinds.find((kind) => (value -= frequency[kind]) < 0) ?? "skirmish";
    return column < FIRST_WANTED && kind === "wanted" ? "skirmish" : kind;
  };
  for (const place of places) if (place.kind !== "hideout") place.kind = draw(place.column);
  let wrong = brokenRules(places);
  for (let i = 0; i < MAX_REPAIRS && wrong.length > 0; i++) {
    const place = places[dice.pick(wrong)]!;
    const before = place.kind;
    place.kind = draw(place.column);
    const still = brokenRules(places);
    // A step back now and then leads out of dead ends.
    if (still.length <= wrong.length || dice.chance(0.05)) wrong = still;
    else place.kind = before;
  }
  return wrong.length === 0;
}

/** The stops at which a trail breaks a rule about kinds of stops (FR-004, FR-006, FR-025, FR-007 of 009). */
function brokenRules(places: Place[]): number[] {
  const wrong = new Set<number>();
  const before = places.map(() => ({
    least: Infinity,
    most: 0,
    quiet: 0,
    skirmishes: 0,
    towns: Infinity,
  }));
  const after = places.map(() => ({ least: Infinity, most: 0, towns: 0 }));
  places.forEach(({ column, kind, next }, id) => {
    const here = before[id]!;
    if (column === 0) here.least = here.towns = 0;
    const town = Number(kind === "town");
    const own = Number(!isQuiet(kind));
    const quiet = own ? 0 : here.quiet + 1;
    if (quiet > MOST_QUIET) wrong.add(id);
    const skirmishes = kind === "skirmish" ? here.skirmishes + 1 : 0;
    if (skirmishes > MOST_SKIRMISHES) wrong.add(id);
    // Where a trail splits, there has to be something to choose from.
    const isSplit = next.length > 1 && column < LAST - 2;
    if (isSplit && next.every((to) => places[to]!.kind === places[next[0]!]!.kind)) {
      next.forEach((to) => wrong.add(to));
    }
    for (const to of next) {
      const there = before[to]!;
      // The town there cannot change, so this stop has to.
      if (places[to]!.column === LAST - 1 && quiet >= MOST_QUIET) wrong.add(id);
      there.least = Math.min(there.least, here.least + own);
      there.towns = Math.min(there.towns, here.towns + town);
      there.most = Math.max(there.most, here.most + own);
      there.quiet = Math.max(there.quiet, quiet);
      there.skirmishes = Math.max(there.skirmishes, skirmishes);
      if (kind !== "skirmish" && kind !== "mystery" && places[to]!.kind === kind) {
        wrong.add(id).add(to);
      }
    }
  });
  for (let id = places.length - 1; id >= 0; id--) {
    const { kind, next } = places[id]!;
    const own = Number(!isQuiet(kind));
    const here = after[id]!;
    here.least = own + (next.length === 0 ? 0 : Math.min(...next.map((to) => after[to]!.least)));
    here.most = own + Math.max(0, ...next.map((to) => after[to]!.most));
    here.towns = Number(kind === "town") +
      (next.length === 0 ? 0 : Math.min(...next.map((to) => after[to]!.towns)));
    // One more than the town before the hideout.
    if (before[id]!.towns + here.towns < 2) wrong.add(id);
    const isTooShort = before[id]!.least + here.least < BATTLES.least;
    if (isTooShort || before[id]!.most + here.most > BATTLES.most) wrong.add(id);
  }
  // The first row, the towns before the hideout and the hideout itself cannot change.
  return [...wrong].filter((id) => places[id]!.column > 0 && places[id]!.column < LAST - 1);
}

function drawStops(content: Content, dice: Dice, places: Place[], maps: string[]): Stop[] {
  const events = dice.shuffled(content.events);
  const rows = Array.from({ length: STOPS }, (_, column) => ({
    lines: dice.shuffled(upgradeLines(content)),
    gangs: dice.shuffled(
      content.gangs.filter((gang) => gang.from <= column + 1 && column + 1 <= gang.to),
    ).map((gang) => gang.id),
    maps: dice.shuffled(maps),
  }));
  /** The maps of the last battles on all ways to each stop. */
  const mapsBefore = places.map(() => new Set<string>());
  return places.map(({ column, row, kind, next }, id) => {
    const { lines, gangs, maps } = rows[column]!;
    const isAmbush = kind === "mystery" && dice.chance(content.run.ambush);
    const event = kind === "mystery" && !isAmbush && events[column % events.length]!.id;
    const isBattle = !isQuiet(kind) || isAmbush;
    const map = maps.find((map) => !mapsBefore[id]!.has(map)) ?? maps[0]!;
    if (isBattle) {
      // The next stops of the row take others first.
      maps.push(...maps.splice(maps.indexOf(map), 1));
      gangs.push(gangs.shift()!);
    }
    for (const to of next) {
      for (const last of isBattle ? [map] : mapsBefore[id]!) mapsBefore[to]!.add(last);
    }
    return {
      id,
      column,
      row,
      kind,
      next,
      ...(isBattle && {
        battle: {
          gang: gangs.at(-1)!,
          map,
          waves: drawWaves(content, dice, kind),
        },
      }),
      ...(event && { event }),
      luck: dice.next(),
      offers: drawOffers(content, dice, kind, isAmbush, lines),
    };
  });
}

function drawWaves({ run: { waves } }: Content, dice: Dice, kind: Kind): number {
  if (kind === "hideout") return waves.hideout;
  return dice.between(...waves[kind === "wanted" ? "wanted" : "skirmish"]);
}

/** Takes lines from the given list, so that the stops of a row offer different ones. */
function drawOffers(
  content: Content,
  dice: Dice,
  kind: Kind,
  isAmbush: boolean,
  lines: string[][],
): Offer[] {
  const takeLine = (besides?: Offer): Offer => {
    const start = besides?.kind === "line" ? besides.towers[0] : undefined;
    const i = Math.max(0, lines.findIndex((towers) => towers[0] !== start));
    const [towers] = lines.splice(i, 1);
    if (lines.length === 0) lines.push(...dice.shuffled(upgradeLines(content)));
    return { kind: "line", towers: towers! };
  };
  const takeTwo = () => {
    const first = takeLine();
    return [first, takeLine(first)];
  };
  const { bonuses, buffs, gold } = content.run;
  const bonus = (): Offer => ({ kind: "bonus", bonus: dice.pick(bonuses).id });
  if (kind === "hideout") return [];
  if (kind === "camp") return [{ kind: "gold", amount: gold.camp }, bonus()];
  if (kind === "town") {
    const buff = { kind: "buff", buff: dice.pick(buffs).id } as const;
    return [...takeTwo(), bonus(), buff, { kind: "gold", amount: gold.doctor }];
  }
  if (kind === "mystery" && !isAmbush) return [takeLine(), bonus()];
  return takeTwo();
}

/** All ways from a first stop to the hideout. */
export function pathsOf(stops: Stop[]): Stop[][] {
  const from = (stop: Stop): Stop[][] =>
    stop.next.length === 0
      ? [[stop]]
      : stop.next.flatMap((id) => from(stops[id]!)).map((path) => [stop, ...path]);
  return stops.filter((stop) => stop.column === 0).flatMap(from);
}

/**
 * Whether every trail offers enough (FR-007): two upgrades of the second row and one of the third before
 * the hideout, and no armour before there can be an answer to it. It follows a player who always takes
 * the first offer after a battle, and nothing elsewhere.
 */
function givesEnough(content: Content, stops: Stop[]): boolean {
  const basics = [...new Set(upgradeLines(content).map((line) => line[0]!))];
  const armour = Math.max(0, ...content.bandits.map((bandit) => bandit.armour ?? 0));
  const types = content.towers.flatMap(linesOf).flat();
  const isAnswer = basics.map((id) => beats(types.find((type) => type.id === id)!, armour));
  const armoured = new Set(content.bandits.filter((b) => b.armour).map((bandit) => bandit.id));
  const hasArmour = (stop: Stop) => {
    const gang = content.gangs.find((gang) => gang.id === stop.battle?.gang);
    return gang !== undefined &&
      [...gang.waves, gang.wanted ?? []].flat().some((group) => armoured.has(group.bandit));
  };
  // For each stop, how often each upgrade of the second row can have been offered on the way there. The
  // second time, one of its own upgrades is unlocked.
  const states = stops.map(() => new Map<string, number[]>());
  const start = basics.map(() => 0);
  for (const stop of stops) {
    const here = states[stop.id]!;
    if (stop.column === 0) here.set(start.join(), start);
    const all = [...here.values()];
    if (hasArmour(stop) && !all.every((n) => n.some((count, i) => count > 0 && isAnswer[i]))) {
      return false;
    }
    if (stop.kind === "hideout") {
      return all.every((n) =>
        n.filter((count) => count > 0).length >= 2 && n.some((count) => count > 1)
      );
    }
    const offer = stop.kind === "mystery" || !stop.battle ? undefined : stop.offers[0];
    const taken = offer?.kind === "line" ? basics.indexOf(offer.towers[0]!) : -1;
    for (const state of all) {
      const later = state.map((count, i) => i === taken ? Math.min(2, count + 1) : count);
      for (const id of stop.next) states[id]!.set(later.join(), later);
    }
  }
  return false;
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
  const isWanted = kind === "wanted";
  // Tougher, not more of them, as every outlaw also brings a bounty.
  const { minibosses, skirmishStrength, wantedStrength, waveGrowth, finale, stops } = content.run;
  const { bossHealth, health: stopHealth, strength } = stops[column]!;
  const like = isWanted || kind === "hideout" ? kind : "skirmish";
  const health = stopHealth *
    { wanted: wantedStrength, skirmish: skirmishStrength, hideout: 1 }[like];
  const [first, last] = finale.skirmish;
  const extra = like === "skirmish"
    ? first + (last - first) * column / (LAST - 1)
    : like === "wanted"
    ? finale.wanted
    : 0;
  const isBoss = (id: string) => content.bandits.find((bandit) => bandit.id === id)!.boss;
  const join = (wave: WaveGroup[], i: number) => {
    if (!isWanted) return wave;
    if (i === battle.waves - 1) return [...wave, ...gang.wanted ?? []];
    const riding = minibosses.filter((miniboss) => miniboss.wave === i + 1);
    return [
      ...wave,
      ...riding.map(({ bandit }) => ({ bandit, count: 1, interval: 1, delay: MINIBOSS_DELAY })),
    ];
  };
  return gang.waves.slice(0, battle.waves).map(join).map((wave, i) => {
    const progress = i / Math.max(1, battle.waves - 1);
    const toughness = health * (1 + waveGrowth * progress + extra * progress ** 4);
    return wave.map((group) => {
      if (isBoss(group.bandit)) {
        return withToughness(group, isWanted ? bossHealth * toughness : toughness);
      }
      const count = Math.max(1, Math.round(group.count * strength));
      // Stronger gangs come closer together, but also for longer.
      const interval = group.interval * Math.sqrt(group.count / count);
      return withToughness({ ...group, count, interval }, toughness);
    });
  });
}

const withToughness = (group: WaveGroup, toughness: number): WaveGroup =>
  toughness === 1 ? group : { ...group, toughness };
