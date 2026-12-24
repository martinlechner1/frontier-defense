/**
 * Learns what situations in a run are worth: plays runs, compares what was known at each stop with how
 * the run ended, and uses the result to choose better in the next round.
 * Usage: deno run --allow-read --allow-write=scripts/ai scripts/ai/train-runs.ts rounds seconds
 */

import { createPool } from "./pool.ts";
import { type Facts, type Report, valueOf, type Values } from "./runner.ts";

const CORES = 10;
/** Keeps facts that are rarely seen from getting extreme values. */
const CAUTION = 8;
const [rounds = 3, seconds = 60] = Deno.args.map(Number);
const file = (name: string) => new URL(`./${name}.json`, import.meta.url);
const { habits } = JSON.parse(Deno.readTextFileSync(file("habits")));
const pool = createPool(CORES);

/** From 0 for a run that ends at once to 1 for a win with a full vault. */
const success = ({ won, vault, reached }: Report) =>
  won ? 0.7 + 0.3 * vault / 1000 : 0.4 * reached / 15;

/** Finds the values that explain the results best (ridge regression). */
function learn(samples: { facts: Facts; result: number }[]): Values {
  const names = [...new Set(samples.flatMap(({ facts }) => Object.keys(facts)))];
  const place = new Map(names.map((name, i) => [name, i]));
  const size = names.length;
  // The normal equations, with the results in the last column.
  const rows = names.map((_, i) =>
    Array.from({ length: size + 1 }, (_, j) => i === j ? CAUTION : 0)
  );
  for (const { facts, result } of samples) {
    const known = Object.entries(facts).map(([name, fact]) => [place.get(name)!, fact] as const);
    for (const [i, a] of known) {
      for (const [j, b] of known) rows[i]![j]! += a * b;
      rows[i]![size]! += a * result;
    }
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
  return Object.fromEntries(names.map((name, i) => [name, rows[i]![size]!]));
}

/** Goes on with what is known. Delete the file to start from nothing. */
let values: Values | undefined;
try {
  values = JSON.parse(Deno.readTextFileSync(file("values")));
} catch {
  // The first training.
}
/** What was learned last is not always best, as a player who nearly always wins sees few mistakes. */
let best: { values: Values; won: number } | undefined;
const batches: Report[][] = [];
for (let round = 0; round < rounds; round++) {
  const until = Date.now() + seconds * 1000;
  const style = {
    habits,
    ...(values && { values }),
    curiosity: values ? 0.2 : 1,
  };
  const reports = (await Promise.all(Array.from({ length: CORES }, (_, i) =>
    pool.run<Report[]>({
      kind: "runs",
      style,
      first: 500_000_000 + round * 1e6 + i,
      every: CORES,
      count: 1e6,
      until,
    })))).flat();
  batches.push(reports);
  const samples = batches.slice(-3).flat().flatMap((report) =>
    report.facts.map((facts) => ({ facts, result: success(report) }))
  );
  const share = reports.filter((report) => report.won).length / reports.length;
  if (values && share > (best?.won ?? 0)) best = { values, won: share };
  values = learn(samples);
  const middle = samples.reduce((sum, { result }) => sum + result, 0) / samples.length;
  const spread = samples.reduce((sum, { result }) => sum + (result - middle) ** 2, 0);
  const rest = samples.reduce(
    (sum, { facts, result }) => sum + (result - valueOf(facts, values!)) ** 2,
    0,
  );
  console.log(
    `round ${round + 1}: ${reports.length} runs, won ${(share * 100).toFixed(0)}%, ` +
      `explains ${(100 - 100 * rest / spread).toFixed(0)}% of ${samples.length} situations`,
  );
  const sorted = Object.entries(best?.values ?? values).sort((a, b) => b[1] - a[1])
    .map(([name, value]) => [name, Math.round(value * 1e4) / 1e4]);
  Deno.writeTextFileSync(
    file("values"),
    JSON.stringify(Object.fromEntries(sorted), undefined, 2) + "\n",
  );
}
Deno.exit();
