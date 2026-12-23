/** The game rules. See data-model.md for the order of events and contracts/simulation.md. */

import type { BanditType, Content, Effect, Spot, TowerType } from "./content.ts";
import { createTrail, type Point, positionAt, type Trail } from "./trail.ts";

export const STEPS_PER_SECOND = 60;

export type Phase = "building" | "wave" | "won" | "lost";

export interface Tower {
  readonly spot: Spot;
  readonly type: TowerType;
  /** The step from which on the tower can shoot again. */
  readyAt: number;
}

export interface Bandit {
  readonly number: number;
  readonly type: BanditType;
  health: number;
  /** Distance covered along the trail. */
  distance: number;
}

export interface Shot {
  readonly effect: Effect;
  /** The number of the targeted bandit. */
  readonly target: number;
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
  | { kind: "build"; spot: string; tower: string };

export type Result = { ok: true } | { ok: false; reason: string };

export type GameEvent =
  | { kind: "shotFired"; spot: Spot; target: Point; flightTime: number }
  | { kind: "banditDefeated"; position: Point; bounty: number }
  | { kind: "goldStolen"; amount: number }
  | { kind: "phaseChanged"; phase: Phase };

const toSteps = (seconds: number) => Math.round(seconds * STEPS_PER_SECOND);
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
  }
}

/** Advances the round by one step of 1/60 s. */
export function step(round: Round): GameEvent[] {
  if (isOver(round)) return [];
  const events: GameEvent[] = [];
  round.step++;
  letBanditsAppear(round);
  moveBandits(round);
  robBank(round, events);
  if (round.vault === 0) {
    changePhase(round, "lost", events);
    return events;
  }
  landShots(round, events);
  fireTowers(round, events);
  if (round.phase === "wave" && round.bandits.length === 0 && round.arrivals.length === 0) {
    round.shots = [];
    const isLastWave = round.wave === round.content.waves.length;
    changePhase(round, isLastWave ? "won" : "building", events);
  }
  return events;
}

export function isOver(round: Round): boolean {
  return round.phase === "won" || round.phase === "lost";
}

function changePhase(round: Round, phase: Phase, events: GameEvent[]) {
  round.phase = phase;
  events.push({ kind: "phaseChanged", phase });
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
  round.towers.push({ spot, type, readyAt: round.step });
  return { ok: true };
}

function letBanditsAppear(round: Round) {
  while (round.arrivals[0] && round.arrivals[0].step <= round.step) {
    const { type } = round.arrivals.shift()!;
    round.bandits.push({ number: round.nextNumber++, type, health: type.health, distance: 0 });
  }
}

function moveBandits(round: Round) {
  for (const bandit of round.bandits) bandit.distance += bandit.type.speed / STEPS_PER_SECOND;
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

function landShots(round: Round, events: GameEvent[]) {
  const landing = round.shots.filter((shot) => shot.landsAt <= round.step);
  round.shots = round.shots.filter((shot) => shot.landsAt > round.step);
  for (const shot of landing) {
    if (shot.effect.kind !== "damage") {
      throw new Error(`The effect "${shot.effect.kind}" does not exist yet (US2)`);
    }
    const target = round.bandits.find((bandit) => bandit.number === shot.target);
    if (target) damage(round, target, shot.effect.amount, events);
  }
}

function damage(round: Round, bandit: Bandit, amount: number, events: GameEvent[]) {
  bandit.health -= amount;
  if (bandit.health > 0) return;
  round.bandits = round.bandits.filter((other) => other !== bandit);
  round.cash += bandit.type.bounty;
  const position = positionAt(round.trail, bandit.distance);
  events.push({ kind: "banditDefeated", position, bounty: bandit.type.bounty });
}

function fireTowers(round: Round, events: GameEvent[]) {
  const positions = round.bandits.map((bandit) => positionAt(round.trail, bandit.distance));
  for (const tower of round.towers) {
    if (tower.readyAt > round.step) continue;
    const { spot, type } = tower;
    let target = -1;
    round.bandits.forEach((bandit, i) => {
      const { x, y } = positions[i]!;
      const inRange = (x - spot.x) ** 2 + (y - spot.y) ** 2 <= type.range ** 2;
      if (!inRange) return;
      if (target === -1 || bandit.distance > round.bandits[target]!.distance) target = i;
    });
    if (target === -1) continue;
    tower.readyAt = round.step + toSteps(type.cooldown);
    round.shots.push({
      effect: type.effect,
      target: round.bandits[target]!.number,
      landsAt: round.step + toSteps(type.flightTime),
    });
    events.push({
      kind: "shotFired",
      spot,
      target: positions[target]!,
      flightTime: type.flightTime,
    });
  }
}
