/** The game rules. See data-model.md for the order of events and contracts/simulation.md. */

import type {
  BanditType,
  Content,
  Effect,
  GameMap,
  Spot,
  TowerType,
  WaveGroup,
} from "./content.ts";
import { type Stats, statsAt } from "./levels.ts";
import { type Point, positionAt, type Trail, trailsOf } from "./trail.ts";

export const STEPS_PER_SECOND = 60;
/** How far apart passengers leave a destroyed coach. */
const PASSENGER_GAP = 0.4;

export type Phase = "building" | "wave" | "won" | "lost";

export interface Tower {
  readonly spot: Spot;
  /** Changes with every upgrade. */
  type: TowerType;
  /** How well trained it is, from 1 to 3. A new type starts at 1. */
  level: number;
  /** What it can do at its level. */
  stats: Stats;
  /** All cash paid for it, including upgrades and training. */
  paid: number;
  /** The step from which on the tower can shoot again. */
  readyAt: number;
}

export interface Bandit {
  readonly number: number;
  readonly type: BanditType;
  health: number;
  readonly maxHealth: number;
  /** The number of the trail along which it rides. */
  readonly trail: number;
  /** Distance covered along the trail. */
  distance: number;
  /** Applies to the speed until the step in slowedUntil. */
  slowFactor: number;
  slowedUntil: number;
  /** The step in which it heals others next. Never for most types. */
  healsAt: number;
}

export interface Shot {
  /** The id of the tower type that fired it. */
  readonly tower: string;
  readonly effect: Effect;
  /** The number of the targeted bandit. */
  readonly target: number;
  /** Where the target will be on landing. Dynamite explodes here. */
  readonly aim: Point;
  readonly landsAt: number;
}

/** Ground that burns after a blast. */
export interface Fire {
  readonly tower: string;
  readonly at: Point;
  readonly radius: number;
  readonly amount: number;
  /** Between two hits, in steps. */
  readonly interval: number;
  readonly endsAt: number;
  hitsAt: number;
}

export interface Arrival {
  readonly type: BanditType;
  readonly toughness: number;
  readonly trail: number;
  readonly step: number;
}

/** Where and how a round is played. */
export interface Battle {
  readonly map: GameMap;
  readonly waves: WaveGroup[][];
  readonly cash: number;
  readonly vault: number;
  readonly refundShare: number;
  /** The share of every bounty that is lost with each wave. */
  readonly bountyLoss: number;
  readonly interest: { readonly share: number; readonly limit: number };
  /** The upgrades that the player may use. */
  readonly unlocked: readonly string[];
  /** Which tower types are stronger in this run. */
  readonly buffs: readonly TowerBuff[];
}

/** The ids of a tower type and of the buff that it has. */
export interface TowerBuff {
  readonly tower: string;
  readonly buff: string;
}

/** What the player achieved in a battle. */
export interface Tally {
  /** Outlaws that did not reach the bank. */
  stopped: number;
  /** From bounties and interest. */
  earned: number;
  /** Health taken from outlaws, by the id of the tower type. */
  damage: Record<string, number>;
}

export interface Round {
  readonly content: Content;
  readonly battle: Battle;
  /** One, or two of the same length that meet before the bank. */
  readonly trails: readonly Trail[];
  step: number;
  phase: Phase;
  /** The current or last wave, counted from 1. 0 before the first wave. */
  wave: number;
  cash: number;
  vault: number;
  towers: Tower[];
  /** In the order in which they appeared. */
  bandits: Bandit[];
  shots: Shot[];
  fires: Fire[];
  /** Bandits of the current wave that are still to come, the next one first. */
  arrivals: Arrival[];
  nextNumber: number;
  tally: Tally;
}

export type Command =
  | { kind: "startWave" }
  | { kind: "build"; spot: string; tower: string }
  /** The tower is the type that the one on the spot becomes. */
  | { kind: "upgrade"; spot: string; tower: string }
  | { kind: "train"; spot: string }
  | { kind: "sell"; spot: string };

export type Result = { ok: true } | { ok: false; reason: string };

export type GameEvent =
  | { kind: "shotFired"; spot: Spot; target: Point; flightTime: number; effect: Effect["kind"] }
  | { kind: "exploded"; position: Point; radius: number }
  | { kind: "banditDefeated"; position: Point; bounty: number }
  | { kind: "healed"; position: Point; radius: number }
  | { kind: "goldStolen"; amount: number }
  | { kind: "bossAppeared"; name: string }
  | { kind: "interestPaid"; amount: number }
  | { kind: "phaseChanged"; phase: Phase };

const toSteps = (seconds: number) => Math.round(seconds * STEPS_PER_SECOND);
/** Rounds down. The tiny addition keeps rounding errors from costing a dollar. */
const wholeDollars = (amount: number) => Math.floor(amount + 1e-6);
const rejected = (reason: string): Result => ({ ok: false, reason });

export function createRound(content: Content, battle: Battle): Round {
  return {
    content,
    battle,
    trails: trailsOf(battle.map),
    step: 0,
    phase: "building",
    wave: 0,
    cash: battle.cash,
    vault: battle.vault,
    towers: [],
    bandits: [],
    shots: [],
    fires: [],
    arrivals: [],
    nextNumber: 1,
    tally: { stopped: 0, earned: 0, damage: {} },
  };
}

/** What a tower of this type can do in this battle, with the buffs of the run. */
export function statsIn({ content, battle }: Round, type: TowerType, level: number): Stats {
  const buffs = battle.buffs.filter(({ tower }) => tower === type.id)
    .map(({ buff }) => content.run.buffs.find(({ id }) => id === buff)!);
  return statsAt(content, type, level, buffs);
}

export function apply(round: Round, command: Command): Result {
  if (isOver(round)) return rejected("the round is over");
  switch (command.kind) {
    case "startWave":
      return startWave(round);
    case "build":
      return build(round, command.spot, command.tower);
    case "upgrade":
      return upgrade(round, command.spot, command.tower);
    case "train":
      return train(round, command.spot);
    case "sell":
      return sell(round, command.spot);
  }
}

/** Advances the round by one step of 1/60 s. */
export function step(round: Round): GameEvent[] {
  if (isOver(round)) return [];
  const events: GameEvent[] = [];
  round.step++;
  letBanditsAppear(round, events);
  moveBandits(round);
  robBank(round, events);
  if (round.vault === 0) {
    changePhase(round, "lost", events);
    return events;
  }
  landShots(round, events);
  burnBandits(round, events);
  healBandits(round, events);
  fireTowers(round, events);
  if (round.phase === "wave" && round.bandits.length === 0 && round.arrivals.length === 0) {
    round.shots = [];
    round.fires = [];
    const isLastWave = round.wave === round.battle.waves.length;
    payInterest(round, events);
    changePhase(round, isLastWave ? "won" : "building", events);
  }
  return events;
}

export function isOver(round: Round): boolean {
  return round.phase === "won" || round.phase === "lost";
}

export function isSlowed(round: Round, bandit: Bandit): boolean {
  return round.step <= bandit.slowedUntil;
}

/** Where an outlaw is, or will be when it is further ahead. */
export const placeOf = (round: Round, { trail, distance }: Bandit, ahead = 0): Point =>
  positionAt(round.trails[trail]!, distance + ahead);

/** In map units per step. */
export function speedOf(round: Round, bandit: Bandit): number {
  const factor = isSlowed(round, bandit) ? bandit.slowFactor : 1;
  return bandit.type.speed * factor / STEPS_PER_SECOND;
}

function changePhase(round: Round, phase: Phase, events: GameEvent[]) {
  round.phase = phase;
  events.push({ kind: "phaseChanged", phase });
}

/** What the bank would pay at the end of the next wave for this amount of cash. */
export function nextInterest(round: Round, cash = round.cash): number {
  const wave = round.phase === "building" ? round.wave + 1 : round.wave;
  if (isOver(round) || wave >= round.battle.waves.length) return 0;
  const { share, limit } = round.battle.interest;
  return Math.min(limit, wholeDollars(cash * share));
}

function payInterest(round: Round, events: GameEvent[]) {
  const amount = nextInterest(round);
  if (amount === 0) return;
  round.cash += amount;
  round.tally.earned += amount;
  events.push({ kind: "interestPaid", amount });
}

function startWave(round: Round): Result {
  if (round.phase === "wave") return rejected("a wave is running");
  const groups = round.battle.waves[round.wave]!;
  let number = ridersBefore(round, round.wave);
  round.wave++;
  round.phase = "wave";
  round.arrivals = groups.flatMap((group) => {
    const type = round.content.bandits.find((b) => b.id === group.bandit)!;
    return Array.from({ length: group.count }, (_, i) => ({
      type,
      toughness: group.toughness ?? 1,
      // They take turns.
      trail: number++ % round.trails.length,
      step: round.step + 1 + toSteps(group.delay + i * group.interval),
    }));
  }).sort((a, b) => a.step - b.step);
  return { ok: true };
}

/** How many outlaws ride in all waves before this one, counted from 0. */
const ridersBefore = ({ battle }: Round, wave: number): number =>
  battle.waves.slice(0, wave).flat().reduce((sum, { count }) => sum + count, 0);

/** The number of the trail that the boss of the next wave takes, if there is a boss and a second trail. */
export function bossTrail(round: Round): number | undefined {
  const { trails, battle, wave, phase, content } = round;
  if (trails.length < 2 || phase !== "building") return undefined;
  let number = ridersBefore(round, wave);
  for (const { bandit, count } of battle.waves[wave] ?? []) {
    if (content.bandits.find(({ id }) => id === bandit)!.boss) return number % trails.length;
    number += count;
  }
  return undefined;
}

function build(round: Round, spotId: string, towerId: string): Result {
  const spot = round.battle.map.spots.find((s) => s.id === spotId);
  if (!spot) return rejected("unknown spot");
  const type = round.content.towers.find((t) => t.id === towerId);
  if (!type) return rejected("unknown tower");
  if (round.towers.some((t) => t.spot === spot)) return rejected("the spot is occupied");
  if (round.cash < type.price) return rejected("not enough cash");
  round.cash -= type.price;
  const stats = statsIn(round, type, 1);
  round.towers.push({ spot, type, level: 1, stats, paid: type.price, readyAt: round.step });
  return { ok: true };
}

function upgrade(round: Round, spotId: string, towerId: string): Result {
  const tower = round.towers.find((t) => t.spot.id === spotId);
  if (!tower) return rejected("no tower here");
  const type = tower.type.upgrades?.find((t) => t.id === towerId);
  if (!type) return rejected("the tower cannot become this");
  if (!round.battle.unlocked.includes(type.id)) return rejected("the upgrade is locked");
  if (round.cash < type.price) return rejected("not enough cash");
  round.cash -= type.price;
  tower.paid += type.price;
  tower.type = type;
  setLevel(round, tower, 1);
  return { ok: true };
}

/** What the next level of a tower costs, or nothing if there is none. */
export const trainingPrice = ({ type, level }: Tower): number | undefined =>
  type.training[level - 1];

function train(round: Round, spotId: string): Result {
  const tower = round.towers.find((t) => t.spot.id === spotId);
  if (!tower) return rejected("no tower here");
  const price = trainingPrice(tower);
  if (price === undefined) return rejected("the tower is fully trained");
  if (round.cash < price) return rejected("not enough cash");
  round.cash -= price;
  tower.paid += price;
  setLevel(round, tower, tower.level + 1);
  return { ok: true };
}

function setLevel(round: Round, tower: Tower, level: number) {
  tower.level = level;
  tower.stats = statsIn(round, tower.type, level);
}

/** What the player gets back for a tower, in whole dollars. */
export function refundFor(round: Round, tower: Tower): number {
  return wholeDollars(tower.paid * round.battle.refundShare);
}

function sell(round: Round, spotId: string): Result {
  const tower = round.towers.find((t) => t.spot.id === spotId);
  if (!tower) return rejected("no tower here");
  round.cash += refundFor(round, tower);
  round.towers = round.towers.filter((t) => t !== tower);
  return { ok: true };
}

function letBanditsAppear(round: Round, events: GameEvent[]) {
  while (round.arrivals[0] && round.arrivals[0].step <= round.step) {
    const { type, toughness, trail } = round.arrivals.shift()!;
    addBandit(round, type, trail, 0, toughness);
    if (type.boss) events.push({ kind: "bossAppeared", name: type.name });
  }
}

function addBandit(
  round: Round,
  type: BanditType,
  trail: number,
  distance: number,
  toughness = 1,
) {
  const health = Math.round(type.health * toughness);
  round.bandits.push({
    number: round.nextNumber++,
    type,
    health,
    maxHealth: health,
    trail,
    distance,
    slowFactor: 1,
    slowedUntil: 0,
    healsAt: type.healing ? round.step + toSteps(type.healing.interval) : Infinity,
  });
}

function moveBandits(round: Round) {
  for (const bandit of round.bandits) bandit.distance += speedOf(round, bandit);
}

function robBank(round: Round, events: GameEvent[]) {
  const hasArrived = (bandit: Bandit) => bandit.distance >= round.trails[bandit.trail]!.length;
  if (!round.bandits.some(hasArrived)) return;
  for (const bandit of round.bandits.filter(hasArrived)) {
    const amount = Math.min(bandit.type.theft, round.vault);
    round.vault -= amount;
    if (amount > 0) events.push({ kind: "goldStolen", amount });
  }
  round.bandits = round.bandits.filter((bandit) => !hasArrived(bandit));
}

function healBandits(round: Round, events: GameEvent[]) {
  for (const doctor of round.bandits) {
    const { healing } = doctor.type;
    if (!healing || doctor.healsAt > round.step) continue;
    doctor.healsAt = round.step + toSteps(healing.interval);
    const position = placeOf(round, doctor);
    const patients = round.bandits.filter((bandit) =>
      bandit !== doctor && bandit.health < bandit.maxHealth &&
      isWithin(placeOf(round, bandit), position, healing.radius)
    );
    for (const bandit of patients) {
      bandit.health = Math.min(bandit.maxHealth, bandit.health + healing.amount);
    }
    if (patients.length > 0) events.push({ kind: "healed", position, radius: healing.radius });
  }
}

function landShots(round: Round, events: GameEvent[]) {
  const landing = round.shots.filter((shot) => shot.landsAt <= round.step);
  if (landing.length === 0) return;
  round.shots = round.shots.filter((shot) => shot.landsAt > round.step);
  for (const { tower, effect, target: number, aim } of landing) {
    if (effect.kind === "blast") {
      events.push({ kind: "exploded", position: aim, radius: effect.radius });
      for (const bandit of banditsWithin(round, aim, effect.radius)) {
        damage(round, tower, bandit, effect, events);
      }
      if (effect.fire) light(round, tower, aim, effect.radius, effect.fire);
      continue;
    }
    const target = round.bandits.find((bandit) => bandit.number === number);
    if (!target) continue;
    if (effect.kind === "damage") {
      damage(round, tower, target, effect, events);
    } else {
      target.slowFactor = effect.factor;
      target.slowedUntil = round.step + toSteps(effect.duration);
    }
  }
}

function banditsWithin(round: Round, at: Point, radius: number): Bandit[] {
  return round.bandits.filter((bandit) => isWithin(placeOf(round, bandit), at, radius));
}

function light(
  round: Round,
  tower: string,
  at: Point,
  radius: number,
  { amount, interval, duration }: { amount: number; interval: number; duration: number },
) {
  round.fires.push({
    tower,
    at,
    radius,
    amount,
    interval: toSteps(interval),
    hitsAt: round.step + toSteps(interval),
    endsAt: round.step + toSteps(duration),
  });
}

function burnBandits(round: Round, events: GameEvent[]) {
  for (const fire of round.fires) {
    if (fire.hitsAt > round.step) continue;
    fire.hitsAt += fire.interval;
    for (const bandit of banditsWithin(round, fire.at, fire.radius)) {
      damage(round, fire.tower, bandit, fire, events);
    }
  }
  round.fires = round.fires.filter((fire) => fire.endsAt > round.step);
}

function damage(
  round: Round,
  tower: string,
  bandit: Bandit,
  hit: { amount: number; ignoresArmour?: true; bountyFactor?: number },
  events: GameEvent[],
) {
  const { type } = bandit;
  const armour = hit.ignoresArmour ? 0 : type.armour ?? 0;
  const taken = Math.min(bandit.health, Math.max(1, hit.amount - armour));
  const { tally } = round;
  tally.damage[tower] = (tally.damage[tower] ?? 0) + taken;
  bandit.health -= taken;
  if (bandit.health > 0) return;
  round.bandits = round.bandits.filter((other) => other !== bandit);
  const bounty = bountyOf(round, type.bounty) * (hit.bountyFactor ?? 1);
  round.cash += bounty;
  tally.stopped++;
  tally.earned += bounty;
  events.push({
    kind: "banditDefeated",
    position: placeOf(round, bandit),
    bounty,
  });
  if (!type.passengers) return;
  const passenger = round.content.bandits.find((b) => b.id === type.passengers!.bandit)!;
  for (let i = 0; i < type.passengers.count; i++) {
    addBandit(round, passenger, bandit.trail, Math.max(0, bandit.distance - i * PASSENGER_GAP));
  }
}

function fireTowers(round: Round, events: GameEvent[]) {
  // Most steps end early, which makes simulated runs much faster.
  const ready = round.towers.filter((tower) => tower.readyAt <= round.step);
  if (ready.length === 0) return;
  const inOrder = round.bandits
    .map((bandit) => ({ bandit, at: placeOf(round, bandit) }));
  const shooting = ready.filter(({ spot, stats }) =>
    inOrder.some(({ at }) => isWithin(at, spot, stats.range))
  );
  if (shooting.length === 0) return;
  // The one furthest along first, on either trail, as both are equally long. If two are equally far, the
  // one that appeared first.
  inOrder.sort((a, b) => b.bandit.distance - a.bandit.distance);
  for (const tower of shooting) {
    const { spot, type, stats } = tower;
    const { effect } = stats;
    const inRange = inOrder.filter(({ at }) => isWithin(at, spot, stats.range));
    const healer = type.healersFirst && inRange.find(({ bandit }) => bandit.type.healing);
    const count = effect.kind === "blast" ? 1 : effect.targets ?? 1;
    const [first] = inRange;
    if (!first) continue;
    const cone = effect.kind === "damage" ? effect.cone : undefined;
    const inCone = cone === undefined
      ? inRange
      : inRange.filter(({ at }) => isInCone(at, first.at, spot, cone));
    const targets = healer ? [healer] : inCone.slice(0, count);
    tower.readyAt = round.step + toSteps(stats.cooldown);
    for (const { bandit } of targets) shoot(round, tower, bandit, events);
  }
}

function shoot(round: Round, { spot, type, stats }: Tower, target: Bandit, events: GameEvent[]) {
  const { effect } = stats;
  const { flightTime } = type;
  const flight = toSteps(flightTime);
  const aim = placeOf(round, target, speedOf(round, target) * flight);
  round.shots.push({
    tower: type.id,
    effect,
    target: target.number,
    aim,
    landsAt: round.step + flight,
  });
  events.push({ kind: "shotFired", spot, target: aim, flightTime, effect: effect.kind });
}

/** Later waves pay less, but always whole dollars and never nothing. */
function bountyOf({ battle, wave }: Round, bounty: number): number {
  const share = 1 - battle.bountyLoss * (wave - 1);
  return Math.max(Math.min(1, bounty), Math.round(bounty * share));
}

/** Whether two points lie in the same direction, seen from here. The cone is in degrees. */
function isInCone(point: Point, middle: Point, from: Point, cone: number): boolean {
  const [ax, ay] = [point.x - from.x, point.y - from.y];
  const [bx, by] = [middle.x - from.x, middle.y - from.y];
  const lengths = Math.sqrt((ax ** 2 + ay ** 2) * (bx ** 2 + by ** 2));
  // The small margin keeps the first bandit in his own cone in spite of rounding.
  return ax * bx + ay * by >= lengths * (Math.cos(cone / 2 * Math.PI / 180) - 1e-9);
}

function isWithin(a: Point, b: Point, distance: number): boolean {
  return (a.x - b.x) ** 2 + (a.y - b.y) ** 2 <= distance ** 2;
}
