/** The game rules. See data-model.md for the order of events and contracts/simulation.md. */

import type {
  BanditType,
  Content,
  Effect,
  Specialisation,
  Spot,
  TowerStats,
  TowerType,
} from "./content.ts";
import { createTrail, type Point, positionAt, type Trail } from "./trail.ts";

export const STEPS_PER_SECOND = 60;
/** How far apart passengers leave a destroyed coach. */
const PASSENGER_GAP = 0.4;

export type Phase = "building" | "wave" | "won" | "lost";

export interface Tower {
  readonly spot: Spot;
  readonly type: TowerType;
  level: 1 | 2 | 3;
  /** Set at level 3. */
  specialisation?: Specialisation;
  /** The values of the current level. */
  stats: TowerStats;
  /** All cash paid for it, including upgrades. */
  paid: number;
  /** The step from which on the tower can shoot again. */
  readyAt: number;
}

export interface Bandit {
  readonly number: number;
  readonly type: BanditType;
  health: number;
  /** Distance covered along the trail. */
  distance: number;
  /** Applies to the speed until the step in slowedUntil. */
  slowFactor: number;
  slowedUntil: number;
  /** The step in which it heals others next. Never for most types. */
  healsAt: number;
}

export interface Shot {
  readonly effect: Effect;
  /** The number of the targeted bandit. */
  readonly target: number;
  /** Where the target will be on landing. Dynamite explodes here. */
  readonly aim: Point;
  readonly landsAt: number;
}

export interface Arrival {
  readonly type: BanditType;
  readonly step: number;
}

export interface Round {
  readonly content: Content;
  readonly trail: Trail;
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
  /** Bandits of the current wave that are still to come, the next one first. */
  arrivals: Arrival[];
  nextNumber: number;
}

export type Command =
  | { kind: "startWave" }
  | { kind: "build"; spot: string; tower: string }
  /** The specialisation is needed from level 2 to 3 only. */
  | { kind: "upgrade"; spot: string; specialisation?: string }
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

export function createRound(content: Content): Round {
  return {
    content,
    trail: createTrail(content.map.trail),
    step: 0,
    phase: "building",
    wave: 0,
    cash: content.round.cash,
    vault: content.round.vault,
    towers: [],
    bandits: [],
    shots: [],
    arrivals: [],
    nextNumber: 1,
  };
}

export function apply(round: Round, command: Command): Result {
  if (isOver(round)) return rejected("the round is over");
  switch (command.kind) {
    case "startWave":
      return startWave(round);
    case "build":
      return build(round, command.spot, command.tower);
    case "upgrade":
      return upgrade(round, command.spot, command.specialisation);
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
  healBandits(round, events);
  fireTowers(round, events);
  if (round.phase === "wave" && round.bandits.length === 0 && round.arrivals.length === 0) {
    round.shots = [];
    const isLastWave = round.wave === round.content.waves.length;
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
  if (isOver(round) || wave >= round.content.waves.length) return 0;
  const { share, limit } = round.content.round.interest;
  return Math.min(limit, wholeDollars(cash * share));
}

function payInterest(round: Round, events: GameEvent[]) {
  const amount = nextInterest(round);
  if (amount === 0) return;
  round.cash += amount;
  events.push({ kind: "interestPaid", amount });
}

function startWave(round: Round): Result {
  if (round.phase === "wave") return rejected("a wave is running");
  const groups = round.content.waves[round.wave]!;
  round.wave++;
  round.phase = "wave";
  round.arrivals = groups.flatMap((group) => {
    const type = round.content.bandits.find((b) => b.id === group.bandit)!;
    return Array.from({ length: group.count }, (_, i) => ({
      type,
      step: round.step + 1 + toSteps(group.delay + i * group.interval),
    }));
  }).sort((a, b) => a.step - b.step);
  return { ok: true };
}

function build(round: Round, spotId: string, towerId: string): Result {
  const spot = round.content.map.spots.find((s) => s.id === spotId);
  if (!spot) return rejected("unknown spot");
  const type = round.content.towers.find((t) => t.id === towerId);
  if (!type) return rejected("unknown tower");
  if (round.towers.some((t) => t.spot === spot)) return rejected("the spot is occupied");
  if (round.cash < type.price) return rejected("not enough cash");
  round.cash -= type.price;
  round.towers.push({
    spot,
    type,
    level: 1,
    stats: type,
    paid: type.price,
    readyAt: round.step,
  });
  return { ok: true };
}

function upgrade(round: Round, spotId: string, specialisationId?: string): Result {
  const tower = round.towers.find((t) => t.spot.id === spotId);
  if (!tower) return rejected("no tower here");
  if (tower.level === 3) return rejected("the tower is fully upgraded");
  if (tower.level === 1 && specialisationId) return rejected("a specialisation needs level 2");
  const specialisation = tower.type.specialisations.find((s) => s.id === specialisationId);
  if (tower.level === 2 && !specialisation) return rejected("unknown specialisation");
  const stats = specialisation ?? tower.type.upgrade;
  if (round.cash < stats.price) return rejected("not enough cash");
  round.cash -= stats.price;
  tower.paid += stats.price;
  tower.stats = stats;
  tower.level = specialisation ? 3 : 2;
  tower.specialisation = specialisation;
  return { ok: true };
}

/** What the player gets back for a tower, in whole dollars. */
export function refundFor(round: Round, tower: Tower): number {
  return wholeDollars(tower.paid * round.content.round.refundShare);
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
    const { type } = round.arrivals.shift()!;
    addBandit(round, type, 0);
    if (type.boss) events.push({ kind: "bossAppeared", name: type.name });
  }
}

function addBandit(round: Round, type: BanditType, distance: number) {
  round.bandits.push({
    number: round.nextNumber++,
    type,
    health: type.health,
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
  const hasArrived = (bandit: Bandit) => bandit.distance >= round.trail.length;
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
    const position = positionAt(round.trail, doctor.distance);
    const patients = round.bandits.filter((bandit) =>
      bandit !== doctor && bandit.health < bandit.type.health &&
      isWithin(positionAt(round.trail, bandit.distance), position, healing.radius)
    );
    for (const bandit of patients) {
      bandit.health = Math.min(bandit.type.health, bandit.health + healing.amount);
    }
    if (patients.length > 0) events.push({ kind: "healed", position, radius: healing.radius });
  }
}

function landShots(round: Round, events: GameEvent[]) {
  const landing = round.shots.filter((shot) => shot.landsAt <= round.step);
  round.shots = round.shots.filter((shot) => shot.landsAt > round.step);
  for (const { effect, target: number, aim } of landing) {
    if (effect.kind === "blast") {
      events.push({ kind: "exploded", position: aim, radius: effect.radius });
      // The list changes when a bandit is defeated, so the hits are collected first.
      const hit = round.bandits.filter((bandit) =>
        isWithin(positionAt(round.trail, bandit.distance), aim, effect.radius)
      );
      for (const bandit of hit) damage(round, bandit, effect.amount, 1, events);
      continue;
    }
    const target = round.bandits.find((bandit) => bandit.number === number);
    if (!target) continue;
    if (effect.kind === "damage") {
      damage(round, target, effect.amount, effect.bountyFactor ?? 1, events);
    } else {
      target.slowFactor = effect.factor;
      target.slowedUntil = round.step + toSteps(effect.duration);
    }
  }
}

function damage(
  round: Round,
  bandit: Bandit,
  amount: number,
  bountyFactor: number,
  events: GameEvent[],
) {
  const { type } = bandit;
  bandit.health -= Math.max(1, amount - (type.armour ?? 0));
  if (bandit.health > 0) return;
  round.bandits = round.bandits.filter((other) => other !== bandit);
  const bounty = type.bounty * bountyFactor;
  round.cash += bounty;
  events.push({
    kind: "banditDefeated",
    position: positionAt(round.trail, bandit.distance),
    bounty,
  });
  if (!type.passengers) return;
  const passenger = round.content.bandits.find((b) => b.id === type.passengers!.bandit)!;
  for (let i = 0; i < type.passengers.count; i++) {
    addBandit(round, passenger, Math.max(0, bandit.distance - i * PASSENGER_GAP));
  }
}

function fireTowers(round: Round, events: GameEvent[]) {
  const positions = new Map(
    round.bandits.map((bandit) => [bandit, positionAt(round.trail, bandit.distance)]),
  );
  // The one furthest along first. If two are equally far, the one that appeared first.
  const inOrder = [...round.bandits].sort((a, b) => b.distance - a.distance);
  for (const tower of round.towers) {
    if (tower.readyAt > round.step) continue;
    const { spot, type, stats } = tower;
    const { effect } = stats;
    const inRange = inOrder.filter((b) => isWithin(positions.get(b)!, spot, stats.range));
    const healer = type.healersFirst && inRange.find((bandit) => bandit.type.healing);
    const count = effect.kind === "slow" ? effect.targets ?? 1 : 1;
    const targets = healer ? [healer] : inRange.slice(0, count);
    if (targets.length === 0) continue;
    tower.readyAt = round.step + toSteps(stats.cooldown);
    for (const target of targets) shoot(round, tower, target, events);
  }
}

function shoot(round: Round, { spot, stats }: Tower, target: Bandit, events: GameEvent[]) {
  const { effect, flightTime } = stats;
  const flight = toSteps(flightTime);
  const aim = positionAt(round.trail, target.distance + speedOf(round, target) * flight);
  round.shots.push({ effect, target: target.number, aim, landsAt: round.step + flight });
  events.push({ kind: "shotFired", spot, target: aim, flightTime, effect: effect.kind });
}

function isWithin(a: Point, b: Point, distance: number): boolean {
  return (a.x - b.x) ** 2 + (a.y - b.y) ** 2 <= distance ** 2;
}
