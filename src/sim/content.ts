/** Content types and their validation. The format is described in contracts/game-data.md. */

export const TOWER_SPRITES = ["gunslinger", "dynamiter", "sharpshooter", "lasso"] as const;
export const BANDIT_SPRITES = [
  "bandit",
  "rider",
  "brute",
  "armoured",
  "doctor",
  "stagecoach",
  "leader",
] as const;
/** Closer spots could not be tapped reliably on the smallest phone. */
export const MIN_SPOT_DISTANCE = 1.5;

export type Effect =
  | {
    kind: "damage";
    amount: number;
    /** Multiplies the bounty of bandits it defeats. */
    bountyFactor?: number;
  }
  | { kind: "blast"; amount: number; radius: number }
  | {
    kind: "slow";
    factor: number;
    duration: number;
    /** How many bandits are caught at once. 1 if it is missing. */
    targets?: number;
  };

/** The complete values of a tower at one level. */
export interface TowerStats {
  description: string;
  price: number;
  range: number;
  cooldown: number;
  flightTime: number;
  effect: Effect;
}

export interface Specialisation extends TowerStats {
  id: string;
  name: string;
}

/** The type itself holds the values of level 1. */
export interface TowerType extends TowerStats {
  id: string;
  name: string;
  look: { sprite: typeof TOWER_SPRITES[number]; color: string };
  /** Level 2. */
  upgrade: TowerStats;
  /** The two ways to level 3. */
  specialisations: [Specialisation, Specialisation];
  /** Aims at bandits that heal others before all others. */
  healersFirst?: true;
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
}

export interface Spot {
  id: string;
  x: number;
  y: number;
}

export interface GameMap {
  width: number;
  height: number;
  trail: [number, number][];
  spots: Spot[];
}

export interface Content {
  towers: TowerType[];
  bandits: BanditType[];
  waves: WaveGroup[][];
  map: GameMap;
  round: {
    cash: number;
    vault: number;
    refundShare: number;
    /** Paid after every wave but the last: a share of the unspent cash, up to a limit. */
    interest: { share: number; limit: number };
  };
}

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
  damage: { bountyFactor: positiveWhole },
  blast: {},
  slow: { targets: positiveWhole },
};

const STATS_RULES: Rules = {
  description: text,
  price: positiveWhole,
  range: positive,
  cooldown: positive,
  flightTime: notNegative,
  effect: object,
};

const SPECIALISATION_RULES: Rules = { id: text, name: text, ...STATS_RULES };
const TOWER_RULES: Rules = {
  ...SPECIALISATION_RULES,
  look: object,
  upgrade: object,
  specialisations: unchecked,
};
const OPTIONAL_TOWER_RULES: Rules = { healersFirst: onlyTrue };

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

const MAP_RULES: Rules = { width: positive, height: positive, trail: unchecked, spots: unchecked };
const SPOT_RULES: Rules = { id: text, x: anyNumber, y: anyNumber };
const ROUND_RULES: Rules = {
  cash: positiveWhole,
  vault: positiveWhole,
  refundShare: share,
  interest: object,
};
const INTEREST_RULES: Rules = { share, limit: positiveWhole };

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

  function listAt(place: string, value: unknown): unknown[] {
    if (!Array.isArray(value)) {
      report(place, "must be a list");
      return [];
    }
    if (value.length === 0) report(place, "must have at least 1 entry");
    return value;
  }

  /** Checks a list whose entries have an id, and returns the entries that are objects. */
  function checkNamed(
    file: string,
    word: string,
    value: unknown,
    rules: Rules,
    optional: Rules = {},
  ) {
    const ids = new Set<unknown>();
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
    }
  }

  function checkLevels(place: string, { upgrade, specialisations }: Entry) {
    if (isEntry(upgrade)) {
      checkFields(`${place}, upgrade`, upgrade, STATS_RULES);
      checkEffect(`${place}, upgrade`, upgrade.effect);
    }
    if (specialisations === undefined) return;
    if (!Array.isArray(specialisations) || specialisations.length !== 2) {
      report(place, "must have exactly 2 specialisations");
      return;
    }
    const checked = checkNamed(place, "specialisation", specialisations, SPECIALISATION_RULES);
    for (const { place, entry } of checked) checkEffect(place, entry.effect);
  }

  function checkRound(round: unknown) {
    const place = "data/round.json";
    if (!checkFields(place, round, ROUND_RULES) || !isEntry(round.interest)) return;
    const { refundShare, interest } = round;
    if (!checkFields(`${place}, interest`, interest, INTEREST_RULES)) return;
    if (typeof refundShare !== "number" || typeof interest.share !== "number") return;
    // Otherwise it would pay off to sell everything just before a wave ends. Rounded for display.
    const lost = Number((1 - refundShare).toFixed(4));
    if (interest.share >= lost && share(interest.share) === undefined && lost > 0) {
      report(
        `${place}, interest`,
        `"share" must be less than the share lost when selling (${lost})`,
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

  function checkWaves(banditIds: Set<unknown>) {
    const file = "data/waves.json";
    listAt(file, files.waves).forEach((wave, w) => {
      const wavePlace = `${file}, wave ${w + 1}`;
      listAt(wavePlace, wave).forEach((group, g) => {
        const place = `${wavePlace}, group ${g + 1}`;
        if (!checkFields(place, group, GROUP_RULES)) return;
        if (typeof group.bandit === "string" && !banditIds.has(group.bandit)) {
          report(place, `the bandit "${group.bandit}" does not exist`);
        }
      });
    });
  }

  function checkTrail(file: string, trail: unknown) {
    if (!Array.isArray(trail) || trail.length < 2) {
      report(file, '"trail" must have at least 2 points');
      return;
    }
    trail.forEach((point, i) => {
      const place = `${file}, trail point ${i + 1}`;
      if (!Array.isArray(point) || point.length !== 2 || !point.every(isNumber)) {
        report(place, "must be two numbers");
      } else if (i > 0 && show(point) === show(trail[i - 1])) {
        report(place, "is the same as the one before");
      }
    });
  }

  function checkMap() {
    const file = "data/map.json";
    const map = files.map;
    if (!checkFields(file, map, MAP_RULES)) return;
    if ("trail" in map) checkTrail(file, map.trail);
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

  const towers = checkNamed(
    "data/towers.json",
    "entry",
    files.towers,
    TOWER_RULES,
    OPTIONAL_TOWER_RULES,
  );
  for (const { place, entry } of towers) {
    checkEffect(place, entry.effect);
    checkLook(place, entry.look, TOWER_SPRITES);
    checkLevels(place, entry);
  }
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
  checkWaves(new Set(bandits.map(({ entry }) => entry.id)));
  checkMap();
  checkRound(files.round);

  return errors.length > 0 ? { errors } : { content: files as Content };
}
