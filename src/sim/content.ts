/** Content types and their validation. The format is described in contracts/game-data.md. */

import { createTrail } from "./trail.ts";

export const TOWER_SPRITES = [
  "gunslinger",
  "marksman",
  "shotgun",
  "fan",
  "lasso",
  "dynamiter",
  "keg",
  "fire",
  "nitro",
  "miner",
] as const;
export const BANDIT_SPRITES = [
  "bandit",
  "rider",
  "brute",
  "armoured",
  "doctor",
  "stagecoach",
  "leader",
  "dan",
  "kate",
  "mule",
  "jack",
  "ike",
  "sal",
  "rattlesnake",
  "quinn",
  "slab",
] as const;
export const SCENERIES = [
  "prairie",
  "railway",
  "mine",
  "canyon",
  "goldmine",
  "fort",
  "camp",
  "graves",
  "snow",
  "swamp",
  "street",
  "ranch",
  "valley",
] as const;
/** Closer spots could not be tapped reliably on the smallest phone. */
export const MIN_SPOT_DISTANCE = 1.5;
/** On every trail through the overworld, with the hideout. */
export const STOPS = 15;

export type Effect =
  | {
    kind: "damage";
    amount: number;
    /** How many bandits are hit at once, each with the full amount. 1 if it is missing. */
    targets?: number;
    /** In degrees. The others are only hit within this angle around the first. All around if missing. */
    cone?: number;
    /** Multiplies the bounty of bandits it defeats. */
    bountyFactor?: number;
  }
  | {
    kind: "blast";
    amount: number;
    radius: number;
    ignoresArmour?: true;
    /** Lets the ground within the radius burn afterwards. */
    fire?: { amount: number; interval: number; duration: number };
  }
  | {
    kind: "slow";
    factor: number;
    duration: number;
    /** How many bandits are caught at once. 1 if it is missing. */
    targets?: number;
  };

/** A tower, together with everything it can become. */
export interface TowerType {
  id: string;
  name: string;
  description: string;
  look: { sprite: typeof TOWER_SPRITES[number]; color: string };
  /** For an upgrade, what is paid on top. */
  price: number;
  /** What level 2 and level 3 cost. */
  training: [number, number];
  range: number;
  cooldown: number;
  flightTime: number;
  effect: Effect;
  /** Aims at bandits that heal others before all others. */
  healersFirst?: true;
  /** The player chooses one of them. Nothing is left to upgrade if it is missing. */
  upgrades?: TowerType[];
}

export interface BanditType {
  id: string;
  name: string;
  description: string;
  health: number;
  speed: number;
  bounty: number;
  theft: number;
  look: { sprite: typeof BANDIT_SPRITES[number]; color: string };
  /** Is taken off the damage of every hit. */
  armour?: number;
  healing?: { amount: number; interval: number; radius: number };
  /** Continue on foot when this one is defeated. */
  passengers?: { bandit: string; count: number };
  /** Is announced when he appears. */
  boss?: true;
}

export interface WaveGroup {
  bandit: string;
  count: number;
  interval: number;
  delay: number;
  /** Multiplies the health. Depends on the stop and is not part of the data. */
  toughness?: number;
}

export interface Spot {
  id: string;
  x: number;
  y: number;
}

export interface GameMap {
  id: string;
  name: string;
  look: { ground: string; trail: string; scenery: typeof SCENERIES[number] };
  width: number;
  height: number;
  trail: [number, number][];
  /** As long as the first one, and with the same end. Outlaws take turns between both. */
  secondTrail?: [number, number][];
  spots: Spot[];
}

export interface Gang {
  id: string;
  name: string;
  /** The outlaw that stands for it in the overworld. */
  look: BanditType["look"];
  /** The first and the last stop at which it can wait, counted from 1. */
  from: number;
  to: number;
  /** A battle uses the first ones, as many as it has waves. */
  waves: WaveGroup[][];
  /** The boss and his escort. They join the last wave if the gang is wanted. */
  wanted?: WaveGroup[];
}

/** Applies until the end of a run. */
export interface Bonus {
  id: string;
  name: string;
  description: string;
  /** More cash at the start of every battle. */
  cash?: number;
  /** Is added to the share of the interest. */
  interest?: number;
  /** Is added to the most interest that is paid after a wave. */
  limit?: number;
}

/** What can happen at a mystery stop. The player takes one of the choices. */
export interface FrontierEvent {
  id: string;
  name: string;
  text: string;
  choices: EventChoice[];
}

export interface EventChoice {
  name: string;
  /** For the player, or from them if it is negative. */
  nuggets?: number;
  /** Taken from the vault if it is negative, or for the vault. */
  gold?: number;
  /** What the player gets besides: the upgrade or the bonus of this stop. */
  gains?: "unlock" | "bonus";
  /** Pays this many nuggets, but only with this chance. */
  bet?: { chance: number; nuggets: number };
}

/** Makes one tower type stronger until the end of a run. Has exactly one of the factors. */
export interface Buff {
  id: string;
  name: string;
  /** Multiplies the damage, or how long a tower slows. */
  power?: number;
  range?: number;
  /** Multiplies the time between two shots, so less is better. */
  cooldown?: number;
}

export interface LevelGain {
  /** For the damage, or for how long a tower slows. */
  power: number;
  range: number;
}

export interface RunRules {
  vault: number;
  /** The share of all paid cash that selling a tower returns. */
  refundShare: number;
  /** Paid after every wave but the last: a share of the unspent cash, up to a limit. */
  interest: { share: number; limit: number };
  /**
   * One entry for each row of the overworld. The strength multiplies the number of outlaws, health
   * the health of all of them, and bossHealth that of a wanted boss in addition.
   */
  stops: {
    cash: number;
    strength: number;
    health: number;
    bossHealth: number;
    /** The share of every bounty that is lost with each wave, so that money stays scarce. */
    bountyLoss: number;
  }[];
  /** What a tower of level 2 and of level 3 is multiplied with, compared with level 1. */
  levels: [LevelGain, LevelGain];
  /** How much more health all outlaws have in the last wave than in the first, as a share. */
  waveGrowth: number;
  /**
   * What is added to that share in the last wave, and less in the few waves before. For skirmishes at the
   * first and at the last stop before the hideout, and evenly in between.
   */
  finale: { skirmish: [number, number]; wanted: number };
  /** They ride in alone with these waves of every wanted battle, before the gang's own boss. */
  minibosses: { wave: number; bandit: string }[];
  /** Multiplies the health of all outlaws in skirmishes and ambushes. */
  skirmishStrength: number;
  /** Multiplies the health of all outlaws in wanted gangs. */
  wantedStrength: number;
  /** The smallest and the largest number of waves. */
  waves: { skirmish: [number, number]; wanted: [number, number]; hideout: number };
  /** What a camp and the doctor in a town add to the vault. */
  gold: { camp: number; doctor: number };
  nuggets: {
    /** For a won battle. Ambushes pay like skirmishes. */
    skirmish: number;
    wanted: number;
    /** In addition, if nothing was stolen. */
    clean: number;
    /** What a stop gives if all of its unlocks are already owned. */
    instead: number;
  };
  /** In nuggets, for an upgrade of the second and of the third row and everything else in a town. */
  prices: { first: number; second: number; bonus: number; buff: number; doctor: number };
  /** How often each kind of stop is drawn, compared with the others. */
  frequency: Record<"skirmish" | "wanted" | "town" | "camp" | "mystery", number>;
  /** The share of mystery stops that hide a battle. */
  ambush: number;
  bonuses: Bonus[];
  /** One of them goes to a random tower type when a wanted gang is beaten. */
  buffs: Buff[];
  /** How much gold may be stolen during a won run for one, two or three stars. */
  stars: { one: number; two: number; three: number };
}

export interface Content {
  /** The towers that can be built on an empty spot. */
  towers: TowerType[];
  bandits: BanditType[];
  maps: GameMap[];
  gangs: Gang[];
  events: FrontierEvent[];
  run: RunRules;
}

/** All ways from a base tower to a type without upgrades. */
export const linesOf = (type: TowerType): TowerType[][] =>
  type.upgrades ? type.upgrades.flatMap(linesOf).map((line) => [type, ...line]) : [[type]];

/** The parsed JSON files, not yet validated. */
export type RawFiles = Record<keyof Content, unknown>;

/** Returns what is wrong with a value, or nothing if it is valid. */
type Rule = (value: unknown) => string | undefined;
type Rules = Record<string, Rule>;
type Entry = Record<string, unknown>;

const show = (value: unknown) => JSON.stringify(value) ?? String(value);
const isNumber = (value: unknown): value is number => Number.isFinite(value);
const isEntry = (value: unknown): value is Entry =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function numberRule(expectation: string, accepts: (value: number) => boolean): Rule {
  return (value) => {
    if (!isNumber(value)) return `must be a number, but is ${show(value)}`;
    if (!accepts(value)) return `must be ${expectation}, but is ${value}`;
  };
}

const anyNumber = numberRule("a number", () => true);
const positive = numberRule("greater than 0", (n) => n > 0);
const notNegative = numberRule("at least 0", (n) => n >= 0);
const share = numberRule("between 0 and 1", (n) => n > 0 && n < 1);
const positiveWhole = numberRule(
  "a whole number greater than 0",
  (n) => Number.isInteger(n) && n > 0,
);
const notNegativeWhole = numberRule(
  "a whole number of at least 0",
  (n) => Number.isInteger(n) && n >= 0,
);

const text: Rule = (value) =>
  typeof value === "string" && value.trim() !== ""
    ? undefined
    : `must be a text, but is ${show(value)}`;
const color: Rule = (value) =>
  typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value)
    ? undefined
    : `must be a colour like #b5522b, but is ${show(value)}`;
const oneOf = (options: readonly string[]): Rule => (value) =>
  options.includes(value as string)
    ? undefined
    : `must be one of ${options.join(", ")}, but is ${show(value)}`;
const object: Rule = (value) =>
  isEntry(value) ? undefined : `must be an object, but is ${show(value)}`;
/** For fields that are checked separately. */
const unchecked: Rule = () => undefined;

const onlyTrue: Rule = (value) =>
  value === true ? undefined : `must be true or missing, but is ${show(value)}`;

const EFFECT_RULES: Record<Effect["kind"], Rules> = {
  damage: { kind: unchecked, amount: positive },
  blast: { kind: unchecked, amount: positive, radius: positive },
  slow: { kind: unchecked, factor: share, duration: positive },
};

const OPTIONAL_EFFECT_RULES: Record<Effect["kind"], Rules> = {
  damage: {
    targets: positiveWhole,
    cone: numberRule("greater than 0 and at most 360", (n) => n > 0 && n <= 360),
    bountyFactor: positiveWhole,
  },
  blast: { ignoresArmour: onlyTrue, fire: object },
  slow: { targets: positiveWhole },
};

const FIRE_RULES: Rules = { amount: positive, interval: positive, duration: positive };

const twoPrices: Rule = (value) =>
  Array.isArray(value) && value.length === 2 && value.every((price) => !positiveWhole(price))
    ? undefined
    : "must be two whole numbers greater than 0";

const TOWER_RULES: Rules = {
  id: text,
  name: text,
  description: text,
  look: object,
  price: positiveWhole,
  training: twoPrices,
  range: positive,
  cooldown: positive,
  flightTime: notNegative,
  effect: object,
};

const OPTIONAL_TOWER_RULES: Rules = { healersFirst: onlyTrue, upgrades: unchecked };

const BANDIT_RULES: Rules = {
  id: text,
  name: text,
  description: text,
  health: positive,
  speed: positive,
  bounty: notNegativeWhole,
  theft: positiveWhole,
  look: object,
};
const OPTIONAL_BANDIT_RULES: Rules = {
  armour: positive,
  healing: object,
  passengers: object,
  boss: onlyTrue,
};
const HEALING_RULES: Rules = { amount: positive, interval: positive, radius: positive };
const PASSENGER_RULES: Rules = { bandit: text, count: positiveWhole };

const GROUP_RULES: Rules = {
  bandit: text,
  count: positiveWhole,
  interval: positive,
  delay: notNegative,
};

const stopNumber = numberRule(
  `a whole number from 1 to ${STOPS}`,
  (n) => Number.isInteger(n) && n >= 1 && n <= STOPS,
);
const waveNumbers: Rule = (value) => {
  const isValid = Array.isArray(value) && value.length === 2 &&
    value.every((n) => positiveWhole(n) === undefined) && value[0] <= value[1];
  if (!isValid) {
    return `must be the smallest and the largest number of waves, but is ${show(value)}`;
  }
};

const MAP_RULES: Rules = {
  id: text,
  name: text,
  look: object,
  width: positive,
  height: positive,
  trail: unchecked,
  spots: unchecked,
};
const MAP_LOOK_RULES: Rules = { ground: color, trail: color, scenery: oneOf(SCENERIES) };
const SPOT_RULES: Rules = { id: text, x: anyNumber, y: anyNumber };
const GANG_RULES: Rules = {
  id: text,
  name: text,
  look: object,
  from: stopNumber,
  to: stopNumber,
  waves: unchecked,
};
const RUN_RULES: Rules = {
  vault: positiveWhole,
  refundShare: share,
  interest: object,
  stops: unchecked,
  levels: unchecked,
  waveGrowth: notNegative,
  finale: object,
  minibosses: unchecked,
  skirmishStrength: positive,
  wantedStrength: positive,
  waves: object,
  gold: object,
  nuggets: object,
  prices: object,
  frequency: object,
  ambush: share,
  bonuses: unchecked,
  buffs: unchecked,
  stars: object,
};
const STAR_RULES: Rules = {
  one: notNegativeWhole,
  two: notNegativeWhole,
  three: notNegativeWhole,
};
const INTEREST_RULES: Rules = { share, limit: positiveWhole };
const STOP_RULES: Rules = {
  cash: positiveWhole,
  strength: positive,
  health: positive,
  bossHealth: positive,
  bountyLoss: numberRule("at least 0 and less than 1", (n) => n >= 0 && n < 1),
};
const LEVEL_RULES: Rules = { power: positive, range: positive };
const MINIBOSS_RULES: Rules = { wave: positiveWhole, bandit: text };
const WAVES_RULES: Rules = { skirmish: waveNumbers, wanted: waveNumbers, hideout: positiveWhole };
const FINALE_RULES: Rules = {
  skirmish: (value) =>
    Array.isArray(value) && value.length === 2 && value.every((v) => !notNegative(v))
      ? undefined
      : "must be two numbers of at least 0",
  wanted: anyNumber,
};
const GOLD_RULES: Rules = { camp: positiveWhole, doctor: positiveWhole };
const NUGGET_RULES: Rules = {
  skirmish: positiveWhole,
  wanted: positiveWhole,
  clean: notNegativeWhole,
  instead: positiveWhole,
};
const PRICE_RULES: Rules = {
  first: positiveWhole,
  second: positiveWhole,
  bonus: positiveWhole,
  buff: positiveWhole,
  doctor: positiveWhole,
};
const FREQUENCY_RULES: Rules = {
  skirmish: positive,
  wanted: notNegative,
  town: notNegative,
  camp: notNegative,
  mystery: notNegative,
};
const BONUS_RULES: Rules = { id: text, name: text, description: text };
const OPTIONAL_BONUS_RULES: Rules = {
  cash: positiveWhole,
  interest: share,
  limit: positiveWhole,
};
const BUFF_RULES: Rules = { id: text, name: text };
const BUFF_FACTOR_RULES: Rules = { power: positive, range: positive, cooldown: positive };
const EVENT_RULES: Rules = { id: text, name: text, text, choices: unchecked };
const CHOICE_RULES: Rules = { name: text };
const OPTIONAL_CHOICE_RULES: Rules = {
  gold: numberRule("a whole number", Number.isInteger),
  nuggets: numberRule("a whole number", Number.isInteger),
  gains: oneOf(["unlock", "bonus"]),
  bet: object,
};
const BET_RULES: Rules = { chance: share, nuggets: positiveWhole };

export function validateContent(files: RawFiles): { content: Content } | { errors: string[] } {
  const errors: string[] = [];
  const report = (place: string, problem: string) => errors.push(`${place}: ${problem}`);

  function checkFields(
    place: string,
    value: unknown,
    rules: Rules,
    optional: Rules = {},
  ): value is Entry {
    if (!isEntry(value)) {
      report(place, "must be an object");
      return false;
    }
    for (const [field, rule] of Object.entries(rules)) {
      const problem = field in value ? rule(value[field]) : "is missing";
      if (problem) report(place, `"${field}" ${problem}`);
    }
    for (const [field, rule] of Object.entries(optional)) {
      const problem = field in value ? rule(value[field]) : undefined;
      if (problem) report(place, `"${field}" ${problem}`);
    }
    for (const field of Object.keys(value)) {
      const isKnown = Object.hasOwn(rules, field) || Object.hasOwn(optional, field);
      if (!isKnown) report(place, `unknown field "${field}"`);
    }
    return true;
  }

  function listAt(place: string, value: unknown, least = 1): unknown[] {
    if (!Array.isArray(value)) {
      report(place, "must be a list");
      return [];
    }
    if (value.length < least) report(place, `must have at least ${least} entry`);
    return value;
  }

  /** Checks a list whose entries have an id, and returns the entries that are objects. */
  function checkNamed(
    file: string,
    word: string,
    value: unknown,
    rules: Rules,
    optional: Rules = {},
    ids = new Set<unknown>(),
  ) {
    const checked: { place: string; entry: Entry }[] = [];
    listAt(file, value).forEach((entry, i) => {
      const name = isEntry(entry) && typeof entry.id === "string" ? ` ("${entry.id}")` : "";
      const place = `${file}, ${word} ${i + 1}${name}`;
      if (!checkFields(place, entry, rules, optional)) return;
      if (entry.id !== undefined && ids.has(entry.id)) {
        report(place, `the id "${entry.id}" is used twice`);
      }
      ids.add(entry.id);
      checked.push({ place, entry });
    });
    return checked;
  }

  function checkLook(place: string, look: unknown, sprites: readonly string[]) {
    if (isEntry(look)) checkFields(`${place}, look`, look, { sprite: oneOf(sprites), color });
  }

  function checkEffect(place: string, effect: unknown) {
    if (!isEntry(effect)) return;
    const kinds = Object.keys(EFFECT_RULES);
    const problem = oneOf(kinds)(effect.kind);
    if (problem) report(`${place}, effect`, `"kind" ${problem}`);
    else {
      const kind = effect.kind as Effect["kind"];
      checkFields(`${place}, effect`, effect, EFFECT_RULES[kind], OPTIONAL_EFFECT_RULES[kind]);
      if (isEntry(effect.fire)) checkFields(`${place}, effect, fire`, effect.fire, FIRE_RULES);
    }
  }

  /** Checks towers and everything they can become. An id is used only once in the whole tree. */
  function checkTowers(file: string, value: unknown, ids = new Set<unknown>()) {
    const checked = checkNamed(file, "entry", value, TOWER_RULES, OPTIONAL_TOWER_RULES, ids);
    for (const { place, entry } of checked) {
      checkEffect(place, entry.effect);
      checkLook(place, entry.look, TOWER_SPRITES);
      if ("upgrades" in entry) checkTowers(`${place}, upgrades`, entry.upgrades, ids);
    }
  }

  function checkRun(run: unknown, bandits: Entry[]) {
    const place = "data/run.json";
    if (!checkFields(place, run, RUN_RULES)) return;
    if (!Array.isArray(run.stops) || run.stops.length !== STOPS) {
      report(place, `must have exactly ${STOPS} stops`);
    } else {
      run.stops.forEach((stop, i) => checkFields(`${place}, stop ${i + 1}`, stop, STOP_RULES));
    }
    if (!Array.isArray(run.levels) || run.levels.length !== 2) {
      report(place, 'must have exactly 2 "levels", for level 2 and level 3');
    } else {
      run.levels.forEach((gain, i) => checkFields(`${place}, level ${i + 2}`, gain, LEVEL_RULES));
    }
    listAt(`${place}, minibosses`, run.minibosses, 0).forEach((entry, i) => {
      const where = `${place}, miniboss ${i + 1}`;
      if (!checkFields(where, entry, MINIBOSS_RULES)) return;
      const type = bandits.find((bandit) => bandit.id === entry.bandit);
      if (!type) report(where, `the bandit "${entry.bandit}" does not exist`);
      else if (!type.boss) report(where, `the bandit "${entry.bandit}" must be a boss`);
    });
    if (isEntry(run.waves)) checkFields(`${place}, waves`, run.waves, WAVES_RULES);
    if (isEntry(run.finale)) checkFields(`${place}, finale`, run.finale, FINALE_RULES);
    if (isEntry(run.stars)) checkFields(`${place}, stars`, run.stars, STAR_RULES);
    if (isEntry(run.gold)) checkFields(`${place}, gold`, run.gold, GOLD_RULES);
    if (isEntry(run.nuggets)) checkFields(`${place}, nuggets`, run.nuggets, NUGGET_RULES);
    if (isEntry(run.prices)) checkFields(`${place}, prices`, run.prices, PRICE_RULES);
    if (isEntry(run.frequency)) checkFields(`${place}, frequency`, run.frequency, FREQUENCY_RULES);
    const bonuses = checkNamed(place, "bonus", run.bonuses, BONUS_RULES, OPTIONAL_BONUS_RULES);
    for (const { place, entry } of bonuses) {
      if (!("cash" in entry || "interest" in entry || "limit" in entry)) {
        report(place, 'must have "cash", "interest" or "limit"');
      }
    }
    for (const buff of checkNamed(place, "buff", run.buffs, BUFF_RULES, BUFF_FACTOR_RULES)) {
      const count = Object.keys(BUFF_FACTOR_RULES).filter((field) => field in buff.entry).length;
      if (count !== 1) {
        report(buff.place, 'must have exactly one of "power", "range" and "cooldown"');
      }
    }
    checkInterest(place, run, bonuses.map(({ entry }) => entry.interest));
  }

  function checkEvents(events: unknown) {
    for (const { place, entry } of checkNamed("data/events.json", "entry", events, EVENT_RULES)) {
      const choices = listAt(`${place}, choices`, entry.choices);
      if (choices.length < 2) report(place, "must have at least 2 choices");
      choices.forEach((choice, i) => {
        const where = `${place}, choice ${i + 1}`;
        if (!checkFields(where, choice, CHOICE_RULES, OPTIONAL_CHOICE_RULES)) return;
        if (isEntry(choice.bet)) checkFields(`${where}, bet`, choice.bet, BET_RULES);
      });
      // Otherwise a player with little money could not go on.
      const isFree = (choice: unknown) =>
        isEntry(choice) &&
        [choice.gold, choice.nuggets].every((amount) => !isNumber(amount) || amount >= 0);
      if (!choices.some(isFree)) report(place, "must have a choice without a cost");
    }
  }

  function checkInterest(file: string, { refundShare, interest }: Entry, bonuses: unknown[]) {
    const place = `${file}, interest`;
    if (!isEntry(interest) || !checkFields(place, interest, INTEREST_RULES)) return;
    if (share(refundShare) !== undefined || share(interest.share) !== undefined) return;
    // Otherwise it would pay off to sell everything just before a wave ends. Rounded for display.
    const lost = Number((1 - Number(refundShare)).toFixed(4));
    const most = [interest.share, ...bonuses].filter(isNumber).reduce((sum, n) => sum + n, 0);
    if (Number(most.toFixed(4)) >= lost) {
      report(
        place,
        `"share" with all bonuses must be less than the share lost when selling (${lost})`,
      );
    }
  }

  function checkTraits(place: string, { healing, passengers }: Entry, all: Entry[]) {
    if (isEntry(healing)) checkFields(`${place}, healing`, healing, HEALING_RULES);
    if (!isEntry(passengers)) return;
    if (!checkFields(`${place}, passengers`, passengers, PASSENGER_RULES)) return;
    if (typeof passengers.bandit !== "string") return;
    const type = all.find((bandit) => bandit.id === passengers.bandit);
    const name = `the bandit "${passengers.bandit}"`;
    if (!type) report(`${place}, passengers`, `${name} does not exist`);
    else if (type.passengers) report(`${place}, passengers`, `${name} has passengers itself`);
  }

  /** The largest number of waves a gang can need, or 0 if the numbers are not valid. */
  function longestBattle({ from, to }: Entry): number {
    const waves = isEntry(files.run) ? files.run.waves : undefined;
    if (!isEntry(waves)) return 0;
    const largest = Math.max(
      ...(from === STOPS ? [] : [waves.skirmish, waves.wanted].flat().map(Number)),
      to === STOPS ? Number(waves.hideout) : 0,
    );
    return Number.isFinite(largest) ? largest : 0;
  }

  function checkGangs(bandits: Entry[]) {
    const banditIds = new Set(bandits.map((bandit) => bandit.id));
    const isBoss = (group: unknown) =>
      isEntry(group) && bandits.some((bandit) => bandit.boss && bandit.id === group.bandit);
    const file = "data/gangs.json";
    const gangs = checkNamed(file, "entry", files.gangs, GANG_RULES, { wanted: unchecked });
    for (const { place, entry } of gangs) {
      checkLook(place, entry.look, BANDIT_SPRITES);
      const needed = longestBattle(entry);
      const waves = listAt(`${place}, waves`, entry.waves);
      if (waves.length > 0 && waves.length < needed) {
        report(place, `must have at least ${needed} waves`);
      }
      waves.forEach((wave, w) => checkWave(`${place}, waves, wave ${w + 1}`, wave, banditIds));
      if (!("wanted" in entry)) continue;
      const wanted = listAt(`${place}, wanted`, entry.wanted);
      checkWave(`${place}, wanted`, entry.wanted, banditIds);
      const count = wanted.filter(isBoss)
        .reduce((sum: number, group) => sum + Number(isEntry(group) && group.count), 0);
      const isKnown = wanted.every((group) => isEntry(group) && banditIds.has(group.bandit));
      if (isKnown && wanted.length > 0 && count !== 1) {
        report(`${place}, wanted`, "must have exactly one boss");
      }
    }
    const ranges = gangs.map(({ entry }) => [entry.from, entry.to]);
    if (ranges.flat().some((stop) => stopNumber(stop) !== undefined)) return;
    for (let stop = 1; stop <= STOPS; stop++) {
      const isCovered = ranges.some(([from, to]) => Number(from) <= stop && stop <= Number(to));
      if (!isCovered) report(file, `there is no gang for stop ${stop}`);
    }
  }

  function checkWave(wavePlace: string, wave: unknown, banditIds: Set<unknown>) {
    listAt(wavePlace, wave).forEach((group, g) => {
      const place = `${wavePlace}, group ${g + 1}`;
      if (!checkFields(place, group, GROUP_RULES)) return;
      if (typeof group.bandit === "string" && !banditIds.has(group.bandit)) {
        report(place, `the bandit "${group.bandit}" does not exist`);
      }
    });
  }

  /** Returns whether it can be used. */
  function checkTrail(file: string, name: string, trail: unknown): trail is [number, number][] {
    const before = errors.length;
    if (!Array.isArray(trail) || trail.length < 2) {
      report(file, `"${name}" must have at least 2 points`);
      return false;
    }
    trail.forEach((point, i) => {
      const place = `${file}, trail point ${i + 1}`;
      if (!Array.isArray(point) || point.length !== 2 || !point.every(isNumber)) {
        report(place, "must be two numbers");
      } else if (i > 0 && show(point) === show(trail[i - 1])) {
        report(place, "is the same as the one before");
      }
    });
    return errors.length === before;
  }

  function checkMap(file: string, map: Entry) {
    if (isEntry(map.look)) checkFields(`${file}, look`, map.look, MAP_LOOK_RULES);
    const { trail, secondTrail } = map;
    const isUsable = "trail" in map && checkTrail(file, "trail", trail);
    if (secondTrail !== undefined && checkTrail(file, "secondTrail", secondTrail) && isUsable) {
      const [first, second] = [createTrail(trail as [number, number][]), createTrail(secondTrail)];
      if (show(first.points.at(-1)) !== show(second.points.at(-1))) {
        report(file, '"secondTrail" must end where "trail" ends');
      } else if (Math.abs(first.length - second.length) > 0.001) {
        report(file, '"secondTrail" must be as long as "trail"');
      }
    }
    if (!("spots" in map)) return;
    const placed: { id: unknown; x: number; y: number }[] = [];
    for (const { place, entry } of checkNamed(file, "spot", map.spots, SPOT_RULES)) {
      const { id, x, y } = entry;
      if (!isNumber(x) || !isNumber(y)) continue;
      if (x < 0 || y < 0 || x > Number(map.width) || y > Number(map.height)) {
        report(place, "lies outside the map");
      }
      const near = placed.find((s) => (s.x - x) ** 2 + (s.y - y) ** 2 < MIN_SPOT_DISTANCE ** 2);
      if (near) report(place, `is less than ${MIN_SPOT_DISTANCE} away from "${near.id}"`);
      placed.push({ id, x, y });
    }
  }

  checkTowers("data/towers.json", files.towers);
  const bandits = checkNamed(
    "data/bandits.json",
    "entry",
    files.bandits,
    BANDIT_RULES,
    OPTIONAL_BANDIT_RULES,
  );
  for (const { place, entry } of bandits) {
    checkLook(place, entry.look, BANDIT_SPRITES);
    checkTraits(place, entry, bandits.map((bandit) => bandit.entry));
  }
  checkGangs(bandits.map(({ entry }) => entry));
  for (
    const { place, entry } of checkNamed("data/maps.json", "entry", files.maps, MAP_RULES, {
      secondTrail: unchecked,
    })
  ) {
    checkMap(place, entry);
  }
  checkRun(files.run, bandits.map(({ entry }) => entry));
  checkEvents(files.events);

  return errors.length > 0 ? { errors } : { content: files as Content };
}
