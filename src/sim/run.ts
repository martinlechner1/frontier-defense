/** A journey through the overworld: the path, the vault and everything that is unlocked. */

import { type Content, linesOf } from "./content.ts";
import { createOverworld, type Offer, type Stop, wavesOf } from "./overworld.ts";
import type { Battle, Result, Tally, TowerBuff } from "./round.ts";

export interface Run {
  readonly seed: number;
  stops: Stop[];
  /** The stops chosen so far. The last one is where the player is. */
  path: number[];
  vault: number;
  /** The money for towns and events. */
  nuggets: number;
  unlocked: string[];
  bonuses: string[];
  /** From wanted gangs and gunsmiths. The same tower type can have several. */
  buffs: TowerBuff[];
  /** Which offers of the current town are sold out, by their place in the list. */
  bought: number[];
  phase: "travelling" | "battle" | "reward" | "won" | "lost";
  tally: RunTally;
}

/** What the player achieved in all battles of a run. */
export interface RunTally extends Tally {
  battles: number;
  /** Battles in which nothing was stolen. */
  clean: number;
  stolen: number;
}

export const emptyTally = (): RunTally => (
  { battles: 0, clean: 0, stolen: 0, stopped: 0, earned: 0, damage: {} }
);

export type Reward =
  | { kind: "upgrade"; tower: string }
  | { kind: "bonus"; bonus: string }
  /** For the tower type that the player chooses with it. */
  | { kind: "buff"; buff: string }
  /** For the vault. */
  | { kind: "gold"; amount: number }
  | { kind: "nuggets"; amount: number };

/** What the player can take at a stop. */
export interface Choice {
  /** Only events name their choices. */
  name?: string;
  /** In nuggets. */
  cost: number;
  /** What it takes from the vault. */
  fromVault?: number;
  gains: Reward[];
  /** Pays this many nuggets, but only with this chance. */
  bet?: { chance: number; nuggets: number };
  /** The tower types for which the player can use it. One of them has to be chosen. */
  towers?: string[];
  /** Its place in the list of offers. */
  offer?: number;
}

const rejected = (reason: string): Result => ({ ok: false, reason });

export function createRun(content: Content, seed: number): Run {
  return {
    seed,
    stops: createOverworld(content, seed),
    path: [],
    vault: content.run.vault,
    nuggets: 0,
    unlocked: [],
    bonuses: [],
    buffs: [],
    bought: [],
    phase: "travelling",
    tally: emptyTally(),
  };
}

export const currentStop = (run: Run): Stop | undefined => run.stops[run.path.at(-1) ?? -1];

/** Where the player can go now. */
export function reachable(run: Run): Stop[] {
  if (run.phase !== "travelling") return [];
  const stop = currentStop(run);
  return stop
    ? stop.next.map((id) => run.stops[id]!)
    : run.stops.filter((stop) => stop.column === 0);
}

export function travel(run: Run, id: number): Result {
  if (run.phase !== "travelling") return rejected("you cannot travel now");
  const stop = reachable(run).find((stop) => stop.id === id);
  if (!stop) return rejected("no trail leads there");
  run.path.push(id);
  run.bought = [];
  run.phase = stop.battle ? "battle" : "reward";
  return { ok: true };
}

/** The battle at the current stop. */
export function battleOf(content: Content, run: Run): Battle {
  const stop = currentStop(run)!;
  const { refundShare, interest, stops, bonuses } = content.run;
  const owned = bonuses.filter((bonus) => run.bonuses.includes(bonus.id));
  const sum = (field: "cash" | "interest" | "limit") =>
    owned.reduce((total, bonus) => total + (bonus[field] ?? 0), 0);
  const { cash, bountyLoss } = stops[stop.column]!;
  return {
    map: content.maps.find((map) => map.id === stop.battle!.map)!,
    waves: wavesOf(content, stop),
    cash: cash + sum("cash"),
    vault: run.vault,
    refundShare,
    bountyLoss,
    interest: {
      share: interest.share + sum("interest"),
      limit: interest.limit + sum("limit"),
    },
    unlocked: [...run.unlocked],
    buffs: [...run.buffs],
  };
}

/** What a won battle pays. */
export interface Pay {
  nuggets: number;
  /** In addition, as nothing was stolen. */
  extra: number;
}

/** Ends the battle at the current stop with what is left in the vault, and pays the player. */
export function finishBattle(content: Content, run: Run, vault: number, tally?: Tally): Pay {
  const pay = { nuggets: 0, extra: 0 };
  if (run.phase !== "battle") return pay;
  const stop = currentStop(run)!;
  const isClean = vault === run.vault;
  addToTally(run, vault, tally);
  run.vault = vault;
  if (vault <= 0) run.phase = "lost";
  else if (stop.kind === "hideout") run.phase = "won";
  else {
    const { skirmish, wanted, clean } = content.run.nuggets;
    pay.nuggets = stop.kind === "wanted" ? wanted : skirmish;
    if (isClean) pay.extra = clean;
    run.nuggets += pay.nuggets + pay.extra;
    if (stop.kind === "wanted") run.buffs.push(buffFor(content, run, stop));
    run.phase = "reward";
  }
  return pay;
}

function addToTally({ tally: sum, vault: before }: Run, vault: number, battle?: Tally) {
  sum.battles++;
  sum.stolen += before - vault;
  if (vault === before) sum.clean++;
  if (!battle) return;
  sum.stopped += battle.stopped;
  sum.earned += battle.earned;
  for (const [tower, amount] of Object.entries(battle.damage)) {
    sum.damage[tower] = (sum.damage[tower] ?? 0) + amount;
  }
}

/** A random buff for a random type that the player can use. Upgrades come before the base towers. */
function buffFor({ towers, run: { buffs } }: Content, run: Run, { luck }: Stop): TowerBuff {
  const usable = run.unlocked.length > 0 ? run.unlocked : towers.map((tower) => tower.id);
  const place = luck * usable.length;
  const index = Math.floor(place);
  // What is left after choosing the tower is as random as before.
  return { tower: usable[index]!, buff: buffs[Math.floor((place - index) * buffs.length)]!.id };
}

/** What an offer gives with everything that is unlocked now. Nothing if all of it is already owned. */
function gainOf(run: Run, offer: Offer): Reward | undefined {
  if (offer.kind === "bonus") return run.bonuses.includes(offer.bonus) ? undefined : offer;
  if (offer.kind !== "line") return offer;
  const tower = offer.towers.find((id) => !run.unlocked.includes(id));
  return tower === undefined ? undefined : { kind: "upgrade", tower };
}

/** What the player could take at a stop, with everything that is unlocked now. */
export function choicesAt(content: Content, run: Run, stop: Stop): Choice[] {
  if (stop.kind === "hideout") return [];
  if (stop.event !== undefined) return choicesOfEvent(content, run, stop);
  const isTown = stop.kind === "town";
  const choices: Choice[] = [];
  const offered = new Set<string>();
  const add = (gain: Reward | undefined, offer?: number) => {
    const key = JSON.stringify(gain);
    if (!gain || offered.has(key)) return;
    offered.add(key);
    const cost = isTown ? priceOf(content, gain) : 0;
    choices.push({
      cost,
      gains: [gain],
      ...(gain.kind === "buff" && { towers: usableTowers(content, run) }),
      ...(offer !== undefined && { offer }),
    });
  };
  const isOpen = isTown && currentStop(run) === stop;
  stop.offers.forEach((offer, i) => {
    if (!(isOpen && run.bought.includes(i))) add(gainOf(run, offer), i);
  });
  if (isTown) return choices;
  // Something else steps in for what the player already owns.
  for (const offer of substitutes(content, stop)) if (choices.length < 2) add(gainOf(run, offer));
  return choices;
}

/** Everything that could be offered instead: other upgrades, then bonuses, then gold. */
function substitutes({ towers, run: { bonuses, nuggets } }: Content, { id }: Stop): Offer[] {
  // Starts elsewhere at every stop, so that it is not always the same.
  const rotated = <T>(list: T[]): T[] => {
    const start = id % list.length;
    return [...list.slice(start), ...list.slice(0, start)];
  };
  const lines = towers.flatMap(linesOf).map((line) => line.slice(1).map((type) => type.id));
  return [
    ...rotated(lines).map((towers): Offer => ({ kind: "line", towers })),
    ...rotated(bonuses).map((bonus): Offer => ({ kind: "bonus", bonus: bonus.id })),
    { kind: "nuggets", amount: nuggets.instead },
  ];
}

function choicesOfEvent(content: Content, run: Run, stop: Stop): Choice[] {
  const { choices } = content.events.find(({ id }) => id === stop.event)!;
  const offers = [...stop.offers, ...substitutes(content, stop)];
  return choices.flatMap(({ name, nuggets = 0, gold = 0, gains, bet }): Choice[] => {
    const cost = Math.max(0, -nuggets);
    const kind = gains === "unlock" ? "line" : gains;
    const gain = gains && offers.filter((offer) => offer.kind === kind)
      .map((offer) => gainOf(run, offer)).find((gain) => gain !== undefined);
    // Nobody pays for something they already own.
    if (gains && !gain && (cost > 0 || gold < 0)) return [];
    const rewards: Reward[] = [];
    if (nuggets > 0) rewards.push({ kind: "nuggets", amount: nuggets });
    if (gold > 0) rewards.push({ kind: "gold", amount: gold });
    if (gains) rewards.push(gain ?? { kind: "nuggets", amount: content.run.nuggets.instead });
    return [{
      name,
      cost,
      ...(gold < 0 && { fromVault: -gold }),
      gains: rewards,
      ...(bet && { bet }),
    }];
  });
}

/** Every type that the player can have in a battle. */
const usableTowers = ({ towers }: Content, run: Run): string[] => [
  ...towers.map((tower) => tower.id),
  ...run.unlocked,
];

function priceOf({ towers, run: { prices } }: Content, gain: Reward): number {
  if (gain.kind === "gold") return prices.doctor;
  if (gain.kind === "buff") return prices.buff;
  if (gain.kind !== "upgrade") return prices.bonus;
  const isFirst = towers.some((base) => base.upgrades?.some((type) => type.id === gain.tower));
  return isFirst ? prices.first : prices.second;
}

/** Why a choice cannot be taken now. Nothing if it can. */
export function obstacleTo(content: Content, run: Run, choice: Choice): string | undefined {
  const { cost, fromVault = 0, gains } = choice;
  if (cost > run.nuggets) return "you do not have enough nuggets";
  // An empty vault would end the run.
  if (fromVault > 0 && fromVault >= run.vault) return "the vault does not hold enough";
  const isDoctor = cost > 0 && gains.every((gain) => gain.kind === "gold") && gains.length > 0;
  if (isDoctor && run.vault === content.run.vault) return "the vault is full";
  return undefined;
}

/**
 * Takes one of the choices, for a tower type if it needs one. Whether a bet is won was decided when the
 * overworld was created.
 */
export function choose(
  content: Content,
  run: Run,
  index: number,
  tower?: string,
): Result | { ok: true; isWon: boolean } {
  if (run.phase !== "reward") return rejected("there is nothing to choose now");
  const stop = currentStop(run)!;
  const choice = choicesAt(content, run, stop)[index];
  if (!choice) return rejected("unknown choice");
  const obstacle = obstacleTo(content, run, choice);
  if (obstacle) return rejected(obstacle);
  if (choice.towers && !choice.towers.some((id) => id === tower)) {
    return rejected("a tower has to be chosen");
  }
  run.nuggets -= choice.cost;
  run.vault -= choice.fromVault ?? 0;
  for (const gain of choice.gains) {
    if (gain.kind === "upgrade") run.unlocked.push(gain.tower);
    else if (gain.kind === "bonus") run.bonuses.push(gain.bonus);
    else if (gain.kind === "buff") run.buffs.push({ tower: tower!, buff: gain.buff });
    else if (gain.kind === "nuggets") run.nuggets += gain.amount;
    else run.vault = Math.min(content.run.vault, run.vault + gain.amount);
  }
  if (stop.kind === "town") {
    if (choice.offer !== undefined) run.bought.push(choice.offer);
    return { ok: true };
  }
  run.phase = "travelling";
  if (!choice.bet) return { ok: true };
  const isWon = stop.luck < choice.bet.chance;
  if (isWon) run.nuggets += choice.bet.nuggets;
  return { ok: true, isWon };
}

/** Rides on from a town. */
export function leave(run: Run): Result {
  if (run.phase !== "reward") return rejected("there is nothing to leave now");
  if (currentStop(run)!.kind !== "town") return rejected("a choice has to be made first");
  run.phase = "travelling";
  return { ok: true };
}

export function giveUp(run: Run) {
  if (run.phase !== "won") run.phase = "lost";
}
