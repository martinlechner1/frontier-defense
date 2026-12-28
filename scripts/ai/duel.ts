/**
 * Compares the new AI with the current one on the same runs, which neither of them knows (SC-001).
 * Usage: deno task ai:duel [runs]
 */

import { shippedContent } from "../../tests/content/play.ts";
import type { Played } from "./experiments.ts";
import { createPool } from "./pool.ts";
import { fits, loadBrain } from "./state.ts";
import { gameVersion } from "./version.ts";

const runs = Number(Deno.args[0] ?? 1000);
/** Known to no other part, see data-model.md. */
const FIRST_SEED = 950_000_000;
const CHUNK = 10;

const brain = loadBrain();
if (!brain) throw new Error("There is no new AI yet. Train one with: deno task ai:night");
if (!fits(shippedContent(), brain.mind)) {
  throw new Error(
    "The game has other towers or gangs than the AI knows. It has to be trained again.",
  );
}
if (brain.game !== await gameVersion()) {
  console.log("The AI was trained for an older version of the game.");
}

const pool = createPool(10);
const parts = Array.from(
  { length: Math.ceil(runs / CHUNK) },
  (_, i) => Array.from({ length: CHUNK }, (_, j) => FIRST_SEED + i * CHUNK + j),
);
const playAll = async (mind?: typeof brain.mind) =>
  (await Promise.all(parts.map((seeds) => pool.run<Played[]>({ kind: "test", mind, seeds }))))
    .flat();
const [ours, current] = await Promise.all([playAll(brain.mind), playAll()]);

const count = ours.length;
const share = (list: Played[]) => list.filter(({ won }) => won).length / count;
const tell = (name: string, list: Played[]) => {
  const won = share(list);
  const error = 1.96 * Math.sqrt(won * (1 - won) / count);
  console.log(
    `${name}: ${(100 * won).toFixed(1)}% of ${count} runs won (±${(100 * error).toFixed(1)})`,
  );
};
tell("New AI", ours);
tell("Current AI", current);
const gaps = ours.map(({ won }, i) => Number(won) - Number(current[i]!.won));
const gap = gaps.reduce((sum, one) => sum + one, 0) / count;
const spread = Math.sqrt(gaps.reduce((sum, one) => sum + (one - gap) ** 2, 0) / count / count);
console.log(`Difference: ${(100 * gap).toFixed(1)} points (±${(196 * spread).toFixed(1)})`);
Deno.exit();
