import { files } from "../../src/data.ts";
import {
  type Content,
  type GameMap,
  type TowerType,
  validateContent,
} from "../../src/sim/content.ts";
import type { Point } from "../../src/sim/trail.ts";
import {
  apply,
  type Battle,
  type Command,
  createRound,
  isOver,
  type Round,
  step,
  trainingPrice,
} from "../../src/sim/round.ts";

export function shippedContent(): Content {
  const result = validateContent(files);
  if ("errors" in result) throw new Error(result.errors.join("\n"));
  return result.content;
}

/** A tower and everything it can become. */
export const familyOf = (type: TowerType): TowerType[] => [
  type,
  ...(type.upgrades ?? []).flatMap(familyOf),
];

/** Plays a battle: buys in the given order as soon as the cash allows, and starts each wave at once. */
export function playBattle(content: Content, battle: Battle, orders: Command[]): Round {
  const round = createRound(content, battle);
  const open = [...orders];
  while (!isOver(round)) {
    while (open[0] && round.cash >= priceOf(open[0], round)) apply(round, open.shift()!);
    if (round.phase === "building") apply(round, { kind: "startWave" });
    step(round);
  }
  return round;
}

function priceOf(command: Command, { content, towers }: Round): number {
  if (command.kind === "build") return content.towers.find((t) => t.id === command.tower)!.price;
  if (command.kind !== "upgrade" && command.kind !== "train") return 0;
  const tower = towers.find((tower) => tower.spot.id === command.spot)!;
  if (command.kind === "train") return trainingPrice(tower) ?? 0;
  return tower.type.upgrades!.find((t) => t.id === command.tower)!.price;
}

/** How much of the trail is within range of a point, separately for each uninterrupted stretch. */
export function stretches(map: GameMap, at: Point, range: number): number[] {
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

export const reach = (map: GameMap, at: Point, range: number): number =>
  stretches(map, at, range).reduce((sum, length) => sum + length, 0);

/** All spots, those from which a tower reaches the longest part of the trail first. */
export const bestSpots = (map: GameMap, range: number): string[] =>
  map.spots.toSorted((a, b) => reach(map, b, range) - reach(map, a, range)).map((spot) => spot.id);
