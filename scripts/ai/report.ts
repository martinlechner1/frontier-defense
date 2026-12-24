/**
 * Shows how the trained player wins: which towers it ends battles with, and what each kind of stop costs.
 * Usage: deno run --allow-read scripts/ai/report.ts seconds
 */

import { createPool } from "./pool.ts";
import type { Report, Style } from "./runner.ts";

const CORES = 10;
const [seconds = "40"] = Deno.args;
const read = (name: string) =>
  JSON.parse(Deno.readTextFileSync(new URL(`./${name}.json`, import.meta.url)));
const style: Style = {
  habits: read("habits").habits,
  values: read("values"),
  curiosity: 0,
};
const pool = createPool(CORES);
const until = Date.now() + Number(seconds) * 1000;
const reports = (await Promise.all(Array.from({ length: CORES }, (_, i) =>
  pool.run<Report[]>({
    kind: "runs",
    style,
    first: 950_000_000 + i,
    every: CORES,
    count: 1e6,
    until,
  })))).flat();

const percent = (part: number, all: number) => `${(100 * part / (all || 1)).toFixed(0)}%`;
const count = <T>(list: T[], keyOf: (item: T) => string) => {
  const groups = new Map<string, T[]>();
  for (const item of list) groups.set(keyOf(item), [...groups.get(keyOf(item)) ?? [], item]);
  return [...groups].sort((a, b) => b[1].length - a[1].length);
};
const won = (list: Report[]) => percent(list.filter((report) => report.won).length, list.length);

console.log(`${reports.length} runs, won ${won(reports)}`);
const battles = reports.flatMap((report) => report.battles);
const part = (column: number) => column < 5 ? "early" : column < 10 ? "middle" : "late";
for (const [kind, list] of count(battles, ({ kind, column }) => `${kind} ${part(column)}`)) {
  const stolen = list.reduce((sum, battle) => sum + battle.stolen, 0) / list.length;
  const clean = list.filter((battle) => battle.stolen === 0).length;
  console.log(
    `  ${kind}: ${list.length}, stolen ${stolen.toFixed(0)}, clean ${percent(clean, list.length)}`,
  );
}

console.log("In each wave on average: what was stolen, and the cash left after buying before it:");
for (const [kind, list] of count(battles, ({ kind, column }) => `${kind} ${part(column)}`)) {
  const waves = Math.max(...list.map(({ stolenAt }) => stolenAt.length));
  const row = (of: (battle: typeof list[number]) => number[]) =>
    Array.from({ length: waves }, (_, i) => {
      const reached = list.map((battle) => of(battle)[i]).filter((value) => value !== undefined);
      return (reached.reduce((sum, value) => sum + value, 0) / (reached.length || 1)).toFixed(0);
    }).join(" ");
  console.log(`  ${kind}: stolen ${row(({ stolenAt }) => stolenAt)}`);
  console.log(`  ${" ".repeat(kind.length)}  cash ${row(({ cashAt }) => cashAt)}`);
}

console.log("Towers at the end of a battle, when their type was unlocked:");
const towers = reports.flatMap((report) => report.battles.flatMap(({ towers }) => towers));
for (const [type, list] of count(towers, (tower) => tower.slice(0, -1))) {
  const top = list.filter((tower) => tower.endsWith("3")).length;
  const usable = reports.filter((report) => report.unlocked.includes(type));
  const users = usable.filter((report) =>
    report.battles.some(({ towers }) => towers.some((tower) => tower.slice(0, -1) === type))
  );
  console.log(
    `  ${type}: ${percent(list.length, towers.length)} of all towers, ${
      percent(top, list.length)
    } ` +
      `on level 3` + (usable.length > 0
        ? `, unlocked in ${usable.length} runs (won ${won(usable)}), used in ${
          percent(users.length, usable.length)
        }`
        : ""),
  );
}

const towns = reports.flatMap((report) => report.towns);
const average = (of: (town: typeof towns[number]) => number) =>
  (towns.reduce((sum, town) => sum + of(town), 0) / (towns.length || 1)).toFixed(0);
console.log(
  `In town: ${average(({ nuggets }) => nuggets)} nuggets, everything costs ` +
    `${average(({ prices }) => prices)}. Bought in this share of visits:`,
);
for (const kind of ["line", "bonus", "buff", "gold"]) {
  const count = towns.filter(({ bought }) => bought.includes(kind)).length;
  console.log(`  ${kind}: ${percent(count, towns.length)}`);
}

console.log("Stops per run:");
for (const [kind, list] of count(reports.flatMap(({ visited }) => visited), (kind) => kind)) {
  console.log(`  ${kind}: ${(list.length / reports.length).toFixed(1)}`);
}
Deno.exit();
