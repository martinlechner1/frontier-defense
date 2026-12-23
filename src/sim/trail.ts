export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Trail {
  readonly points: readonly Point[];
  /** Distance from the start of the trail to each point. */
  readonly distances: readonly number[];
  readonly length: number;
}

export function createTrail(points: readonly (readonly [number, number])[]): Trail {
  const distances: number[] = [];
  let length = 0;
  points.forEach(([x, y], i) => {
    const before = points[i - 1];
    if (before) length += Math.sqrt((x - before[0]) ** 2 + (y - before[1]) ** 2);
    distances.push(length);
  });
  return { points: points.map(([x, y]) => ({ x, y })), distances, length };
}

export function positionAt(trail: Trail, distance: number): Point {
  const next = trail.distances.findIndex((d) => d > distance);
  if (next === -1) return trail.points.at(-1)!;
  if (next === 0) return trail.points[0]!;
  const from = trail.points[next - 1]!;
  const to = trail.points[next]!;
  const start = trail.distances[next - 1]!;
  const share = (distance - start) / (trail.distances[next]! - start);
  return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share };
}
