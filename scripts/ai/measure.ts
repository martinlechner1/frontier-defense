/** What something is worth, from runs that only differ in this. See plan.md of 010-strategy-ai. */

import { createRandom } from "./battles.ts";

/** One way in which a run went on. */
export interface Trial {
  /** What is different here. Nothing if it is the one to compare with. */
  labels: string[];
  /** 1 or 0, or anything between. */
  won: number;
}

/** Trials that are the same up to one moment. */
export type Group = Trial[];

export interface Effect {
  /** Is added to the chance of winning, from -1 to 1. */
  effect: number;
  /** The real value lies between these in 95 of 100 cases. */
  low: number;
  high: number;
  /** In how many groups it was compared with something else. */
  pairs: number;
}

export type Verdict = "stands out" | "normal" | "too close to tell";

/** This much is worth a look. */
export const LARGE = 0.05;
const RESAMPLES = 120;

/** Certainly different from its alternatives, and by enough to matter. */
export function verdictOf({ effect, low, high }: Effect): Verdict {
  if (Math.abs(effect) >= LARGE && (low > LARGE / 2 || high < -LARGE / 2)) return "stands out";
  return high - low > 4 * LARGE ? "too close to tell" : "normal";
}

/** The sums of one group from which the effects are calculated. */
interface Sums {
  places: number[];
  /** For each pair of places. */
  products: number[];
  results: number[];
}

/**
 * The effects that explain best why the trials of the same group ended differently. Whether a group was going
 * well before does not matter, as only differences within it count.
 */
export function measure(
  groups: Group[],
  options: { extra?: string[][] } = {},
): Map<string, Effect> {
  const useful = groups.filter((group) => group.length > 1);
  const names = [...new Set(useful.flat().flatMap(({ labels }) => labels))].sort();
  const place = new Map(names.map((name, i) => [name, i]));
  const sums = useful.map((group) => sumsOf(group, place));
  const all = solve(sums, names.length);
  // Drawing the groups again and again shows how much the result depends on chance.
  const random = createRandom(4711);
  const again = Array.from(
    { length: RESAMPLES },
    () => solve(sums.map(() => sums[Math.floor(random() * sums.length)]!), names.length),
  );
  const effects = new Map(names.map((name, i): [string, Effect] => {
    const pairs = useful.filter((group) => {
      const having = group.filter(({ labels }) => labels.includes(name)).length;
      return having > 0 && having < group.length;
    }).length;
    return [name, rangeOf(all[i]!, again.map((values) => values[i]!), pairs)];
  }));
  // Differences to the average of similar things, with a certainty of their own.
  for (const similar of options.extra ?? []) {
    const known = similar.filter((name) => place.has(name));
    const average = (values: number[]) =>
      known.reduce((sum, name) => sum + values[place.get(name)!]!, 0) / known.length;
    const [mean, means] = [average(all), again.map(average)];
    for (const name of known) {
      const i = place.get(name)!;
      const range = again.map((values, k) => values[i]! - means[k]!);
      effects.set(`${name} vs similar`, rangeOf(all[i]! - mean, range, effects.get(name)!.pairs));
    }
  }
  return effects;
}

function rangeOf(effect: number, samples: number[], pairs: number): Effect {
  const mean = samples.reduce((sum, value) => sum + value, 0) / samples.length;
  const spread = Math.sqrt(
    samples.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (samples.length - 1),
  );
  // Even if all of the few pairs ended in the same way, that proves little.
  const error = 1.96 * Math.max(spread, 0.5 / Math.max(1, pairs));
  return { effect, low: effect - error, high: effect + error, pairs };
}

function sumsOf(group: Group, place: Map<string, number>): Sums {
  const places = [...new Set(group.flatMap(({ labels }) => labels))].map((name) =>
    place.get(name)!
  );
  const size = places.length;
  const rows = group.map(({ labels }) => {
    const having = new Set(labels.map((name) => place.get(name)!));
    return places.map((place) => having.has(place) ? 1 : 0);
  });
  const mean = (list: number[]) => list.reduce((sum, value) => sum + value, 0) / list.length;
  const means = places.map((_, i) => mean(rows.map((row) => row[i]!)));
  const won = mean(group.map((trial) => trial.won));
  const products = new Array<number>(size * size).fill(0);
  const results = new Array<number>(size).fill(0);
  rows.forEach((row, t) => {
    for (let i = 0; i < size; i++) {
      const a = row[i]! - means[i]!;
      results[i]! += a * (group[t]!.won - won);
      for (let j = 0; j < size; j++) products[i * size + j]! += a * (row[j]! - means[j]!);
    }
  });
  return { places, products, results };
}

/** Linear least squares. A tiny share of caution keeps what cannot be told apart from exploding. */
function solve(sums: Sums[], size: number): number[] {
  const rows = Array.from(
    { length: size },
    (_, i) => Float64Array.from({ length: size + 1 }, (_, j) => i === j ? 0.5 : 0),
  );
  for (const { places, products, results } of sums) {
    places.forEach((a, i) => {
      rows[a]![size]! += results[i]!;
      places.forEach((b, j) => rows[a]![b]! += products[i * places.length + j]!);
    });
  }
  for (let i = 0; i < size; i++) {
    const pivot = rows[i]![i]!;
    for (let j = i; j <= size; j++) rows[i]![j]! /= pivot;
    for (let k = 0; k < size; k++) {
      const factor = rows[k]![i]!;
      if (k === i || factor === 0) continue;
      for (let j = i; j <= size; j++) rows[k]![j]! -= factor * rows[i]![j]!;
    }
  }
  return rows.map((row) => row[size]!);
}

/** What the AI said about its chance in one moment, and how the run ended. */
export interface Estimate {
  chance: number;
  won: boolean;
}

/** Estimates of 0 to 10 percent, 10 to 20 percent, and so on. */
export interface Tenth {
  count: number;
  /** The average of what the AI said, and the part that was won. Both are 0 if there are none. */
  said: number;
  won: number;
}

export function tenthsOf(estimates: Estimate[]): Tenth[] {
  return Array.from({ length: 10 }, (_, tenth) => {
    const same = estimates.filter(({ chance }) =>
      Math.min(9, Math.floor(chance * 10 + 1e-9)) === tenth
    );
    const count = same.length;
    const average = (of: (one: Estimate) => number) =>
      count === 0 ? 0 : same.reduce((sum, one) => sum + of(one), 0) / count;
    return { count, said: average((one) => one.chance), won: average((one) => one.won ? 1 : 0) };
  });
}
