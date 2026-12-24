/**
 * Compares players on the same runs.
 * Usage: deno run --allow-read scripts/ai/compare.ts seconds player...
 * Players: random, fast, fast+paths, or a number of tries for each battle, with or without +paths.
 */

import { createPool } from "./pool.ts";
import type { Report, Style } from "./runner.ts";

const CORES = 10;
const [seconds = "20", ...players] = Deno.args;
const pool = createPool(CORES);
const read = (name: string) =>
  JSON.parse(Deno.readTextFileSync(new URL(`./${name}.json`, import.meta.url)));

const { habits } = read("habits");
for (const player of players) {
  const [how, paths] = player.split("+");
  const until = Date.now() + Number(seconds) * 1000;
  const reports = (await Promise.all(Array.from({ length: CORES }, (_, i) => {
    // Seeds that no training ever uses.
    const range = { first: 900_000_000 + i, every: CORES, count: 1e6, until };
    if (how === "random") return pool.run<Report[]>({ kind: "random", ...range });
    const style: Style = {
      habits,
      ...(paths && { values: read("values") }),
      tries: how === "fast" ? 1 : Number(how),
      curiosity: 0,
    };
    return pool.run<Report[]>({ kind: "runs", style, ...range });
  }))).flat();
  const won = reports.filter((report) => report.won);
  const share = won.length / reports.length;
  // 95 percent sure to be within this distance.
  const error = 1.96 * Math.sqrt(share * (1 - share) / reports.length);
  const vault = won.reduce((sum, report) => sum + report.vault, 0) / (won.length || 1);
  console.log(
    `${player}: ${reports.length} runs, won ${(share * 100).toFixed(0)}% ` +
      `(±${(error * 100).toFixed(0)}), ${vault.toFixed(0)} left in the vault when won`,
  );
}
Deno.exit();
