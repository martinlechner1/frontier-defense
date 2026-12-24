/**
 * Shows which part of the luck decides most about runs, and in which battles they are lost.
 * Usage: deno run --allow-read scripts/ai/variance.ts seconds
 */

import { LUCK } from "./luck.ts";
import { createPool } from "./pool.ts";
import type { Report } from "./runner.ts";

const CORES = 10;
const seconds = Number(Deno.args[0] ?? 60);
const read = (name: string) =>
  JSON.parse(Deno.readTextFileSync(new URL(`./${name}.json`, import.meta.url)));
const pool = createPool(CORES);
const until = Date.now() + seconds * 1000;
const style = { habits: read("habits").habits, values: read("values"), curiosity: 0 };
const runs = (await Promise.all(Array.from({ length: CORES }, (_, i) =>
  pool.run<Report[][]>({
    kind: "runs",
    style,
    first: 970_000_000 + i,
    every: CORES,
    count: 1e6,
    until,
    redraw: [...LUCK],
  })))).flat();

/** All gold lost in battles. It says more than winning, which happens nearly always or never. */
const lost = (report: Report) => report.battles.reduce((sum, { stolen }) => sum + stolen, 0);
const mean = (list: number[]) => list.reduce((sum, value) => sum + value, 0) / (list.length || 1);
const percent = (share: number) => `${(100 * share).toFixed(0)}%`;
const originals = runs.map(([original]) => original!);
console.log(
  `${runs.length} runs, won ${percent(mean(originals.map(({ won }) => Number(won))))}, ` +
    `${mean(originals.map(lost)).toFixed(0)} stolen`,
);
const difference = (i: number) => mean(runs.map((run) => (lost(run[0]!) - lost(run[i + 1]!)) ** 2));
const everything = difference(LUCK.indexOf("all"));
console.log("If only this is drawn anew, the result changes by (share of a completely new run):");
LUCK.forEach((luck, i) => {
  const flips = mean(runs.map((run) => Number(run[0]!.won !== run[i + 1]!.won)));
  console.log(
    `  ${luck}: ${percent(difference(i) / everything)}, winner changes ${percent(flips)}`,
  );
});

const reports = runs.flat();
const battles = reports.flatMap(({ battles }) => battles);
const all = battles.reduce((sum, { stolen }) => sum + stolen, 0);
type Battle = typeof battles[number];
function show(title: string, keyOf: (battle: Battle) => string, most = 12) {
  const groups = new Map<string, Battle[]>();
  for (const battle of battles) {
    groups.set(keyOf(battle), [...groups.get(keyOf(battle)) ?? [], battle]);
  }
  console.log(title);
  const sorted = [...groups].map(([key, list]) => ({
    key,
    list,
    stolen: list.reduce((sum, { stolen }) => sum + stolen, 0),
  })).sort((a, b) => b.stolen - a.stolen);
  for (const { key, list, stolen } of sorted.slice(0, most)) {
    console.log(
      `  ${key}: ${percent(stolen / all)} of all losses, ${list.length} battles, ` +
        `${(stolen / list.length).toFixed(0)} each`,
    );
  }
}
show("By kind and gang:", ({ kind, gang }) => `${kind} ${gang}`);
show("By map:", ({ map }) => map);
show("By stop:", ({ column }) => `stop ${column + 1}`, 15);
show(
  "By upgrades before stop 7:",
  ({ column, unlocks }) => column < 6 ? `${unlocks} upgrades` : "later",
);
Deno.exit();
