import { files } from "../../src/data.ts";
import { type Content, validateContent } from "../../src/sim/content.ts";
import type { Point } from "../../src/sim/trail.ts";
import { apply, type Command, createRound, isOver, type Round, step } from "../../src/sim/round.ts";

export function shippedContent(): Content {
  const result = validateContent(files);
  if ("errors" in result) throw new Error(result.errors.join("\n"));
  return result.content;
}

export interface Plan {
  /** Keeps this much cash when buying, until the given wave has ended. */
  save?: { amount: number; until: number };
  beforeWave?: (round: Round) => void;
}

/**
 * Plays a whole round: builds and upgrades in the given order as soon as the cash allows, and starts
 * each wave at once.
 */
export function play(orders: Command[], plan: Plan = {}, content = shippedContent()): Round {
  const round = createRound(content);
  const open = [...orders];
  while (!isOver(round)) {
    const kept = plan.save && round.wave < plan.save.until ? plan.save.amount : 0;
    while (open[0] && round.cash - priceOf(open[0], round) >= kept) apply(round, open.shift()!);
    if (round.phase === "building") {
      plan.beforeWave?.(round);
      apply(round, { kind: "startWave" });
    }
    step(round);
  }
  return round;
}

function priceOf(command: Command, { content, towers }: Round): number {
  if (command.kind === "build") return content.towers.find((t) => t.id === command.tower)!.price;
  if (command.kind !== "upgrade") return 0;
  const { type } = towers.find((tower) => tower.spot.id === command.spot)!;
  const path = type.specialisations.find((s) => s.id === command.specialisation);
  return (path ?? type.upgrade).price;
}

/** All cash received in a round in which nothing was sold. */
export const income = (round: Round): number =>
  round.towers.reduce((sum, tower) => sum + tower.paid, round.cash);

/** How much of the trail is within range of a point, separately for each uninterrupted stretch. */
export function stretches(map: Content["map"], at: Point, range: number): number[] {
  const STEP = 0.02;
  const found: number[] = [];
  let isInside = false;
  for (let i = 1; i < map.trail.length; i++) {
    const [x0, y0] = map.trail[i - 1]!;
    const [x1, y1] = map.trail[i]!;
    const steps = Math.round(Math.hypot(x1 - x0, y1 - y0) / STEP);
    for (let n = 0; n < steps; n++) {
      const [x, y] = [x0 + (x1 - x0) * n / steps, y0 + (y1 - y0) * n / steps];
      const wasInside = isInside;
      isInside = Math.hypot(x - at.x, y - at.y) <= range;
      if (isInside && !wasInside) found.push(0);
      if (isInside) found[found.length - 1]! += STEP;
    }
  }
  return found;
}

export const reach = (map: Content["map"], at: Point, range: number): number =>
  stretches(map, at, range).reduce((sum, length) => sum + length, 0);

/** All spots, those from which a tower reaches the longest part of the trail first. */
export function bestSpots(range: number): string[] {
  const { map } = shippedContent();
  return map.spots.toSorted((a, b) => reach(map, b, range) - reach(map, a, range))
    .map((spot) => spot.id);
}
