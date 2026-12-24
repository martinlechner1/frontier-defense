/**
 * Learns the habits for battles by trial and error (cross-entropy method): play with many variations,
 * keep the best ones, and vary around them again.
 * Usage: deno run --allow-read --allow-write=scripts/ai scripts/ai/train.ts seconds
 */

import { shippedContent } from "../../tests/content/play.ts";
import { createRandom, normal } from "./battles.ts";
import { type Habits, habitSpreads } from "./fighter.ts";
import { createPool } from "./pool.ts";

const PLAYERS = 60;
/** After the first battles, only these play the others. */
const FINALISTS = 24;
const FIRST_BATTLES = 12;
const BATTLES = 48;
const BEST = 12;
const FILE = new URL("./habits.json", import.meta.url);

const seconds = Number(Deno.args[0] ?? 60);
const content = shippedContent();
const pool = createPool(10);
const random = createRandom(Date.now());
const names = Object.keys(habitSpreads(content));
const mean = (list: number[]) => list.reduce((sum, value) => sum + value, 0) / list.length;

interface Knowledge {
  generation: number;
  habits: Habits;
  spreads: Habits;
}
let known: Knowledge = { generation: 0, habits: {}, spreads: habitSpreads(content) };
try {
  known = JSON.parse(Deno.readTextFileSync(FILE));
} catch {
  // The first training starts from nothing.
}

/** An empty vault ends the run, which is worse than losing all but one dollar. */
const loss = (stolen: number[]) => mean(stolen.map((s) => s + (s >= content.run.vault ? 500 : 0)));

const end = Date.now() + seconds * 1000;
while (Date.now() < end) {
  // Everyone plays the same battles, new ones in every generation.
  const start = known.generation * 1000 + 1;
  const seeds = Array.from({ length: BATTLES }, (_, i) => start + i);
  const players = Array.from({ length: PLAYERS }, (_, i): Habits =>
    Object.fromEntries(
      names.map((name) => [
        name,
        (known.habits[name] ?? 0) + (i === 0 ? 0 : normal(random) * (known.spreads[name] ?? 0)),
      ]),
    ));
  const play = (habits: Habits, some: number[]) =>
    pool.run<number[]>({ kind: "practice", habits, seeds: some });
  const first = await Promise.all(players.map(async (habits) => {
    const stolen = await play(habits, seeds.slice(0, FIRST_BATTLES));
    return { habits, stolen, loss: loss(stolen) };
  }));
  const center = first[0]!;
  const byLoss = (a: { loss: number }, b: { loss: number }) => a.loss - b.loss;
  const finalists = first.toSorted(byLoss).slice(0, FINALISTS);
  // The center always plays on, to see the progress.
  if (!finalists.includes(center)) finalists.push(center);
  await Promise.all(finalists.map(async (player) => {
    player.stolen.push(...await play(player.habits, seeds.slice(FIRST_BATTLES)));
    player.loss = loss(player.stolen);
  }));
  const best = finalists.toSorted(byLoss).slice(0, BEST);
  const habits: Habits = {};
  const spreads: Habits = {};
  for (const name of names) {
    const values = best.map((player) => player.habits[name]!);
    const now = mean(values);
    const spread = Math.sqrt(mean(values.map((value) => (value - now) ** 2)));
    // Half a step, as every generation is judged by only a few battles.
    habits[name] = 0.5 * (known.habits[name] ?? 0) + 0.5 * now;
    spreads[name] = Math.max(0.05, 0.6 * known.spreads[name]! + 0.4 * spread);
  }
  known = { generation: known.generation + 1, habits, spreads };
  console.log(
    `generation ${known.generation}: center ${center.loss.toFixed(0)}, ` +
      `best ${best[0]!.loss.toFixed(0)}, clean ${
        center.stolen.filter((s) => s === 0).length
      }/${BATTLES}`,
  );
  Deno.writeTextFileSync(FILE, JSON.stringify(known, undefined, 2) + "\n");
}
Deno.exit();
