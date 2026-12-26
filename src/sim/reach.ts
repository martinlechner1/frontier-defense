/** How much of a trail can be reached from a building spot. */

import type { GameMap } from "./content.ts";
import type { Point } from "./trail.ts";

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
