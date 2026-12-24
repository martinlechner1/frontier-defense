/**
 * Shows which maps and which wanted gangs are harder than others. Every battle of the trained player is
 * replayed from the same position on every map and against every gang.
 * Usage: deno run --allow-read scripts/ai/compare-battles.ts runs [map|gang]
 */

import { shippedContent } from "../../tests/content/play.ts";
import { createPool } from "./pool.ts";
import type { Variation } from "./variations.ts";

const CORES = 10;
const PER_JOB = 5;
const runs = Number(Deno.args[0] ?? 200);
const only = Deno.args[1] as Variation["changed"] | undefined;
const { maps, gangs, bandits } = shippedContent();
const read = (name: string) =>
  JSON.parse(Deno.readTextFileSync(new URL(`./${name}.json`, import.meta.url)));
const style = { habits: read("habits").habits, values: read("values"), curiosity: 0 };
const pool = createPool(CORES);
const all = (await Promise.all(
  Array.from({ length: Math.ceil(runs / PER_JOB) }, (_, job) =>
    pool.run<Variation[]>({
      kind: "variations",
      style,
      ...(only && { only }),
      seeds: Array.from({ length: PER_JOB }, (_, i) => 1_200_000_000 + job * PER_JOB + i),
    })),
)).flat();

const mean = (list: number[]) => list.reduce((sum, value) => sum + value, 0) / (list.length || 1);
const percent = (share: number) => `${(100 * share).toFixed(0)}%`;

/** Compares each battle with the average of its own variations, as later battles are harder anyway. */
function show(title: string, list: Variation[], keyOf: (variation: Variation) => string) {
  const averages = new Map<string, number>();
  for (const [battle, same] of Map.groupBy(list, ({ battle }) => battle)) {
    averages.set(battle, mean(same.map(({ stolen }) => stolen)));
  }
  console.log(title);
  const rows = [...Map.groupBy(list, keyOf)].map(([key, same]) => {
    const differences = same.map(({ stolen, battle }) => stolen - averages.get(battle)!);
    const difference = mean(differences);
    const spread = Math.sqrt(mean(differences.map((d) => (d - difference) ** 2)));
    return { key, same, difference, error: 1.96 * spread / Math.sqrt(same.length) };
  });
  for (const { key, same, difference, error } of rows.sort((a, b) => b.difference - a.difference)) {
    console.log(
      `  ${key}: ${same.length} battles, stolen ${mean(same.map((v) => v.stolen)).toFixed(0)}, ` +
        `compared with the others ${difference > 0 ? "+" : ""}${difference.toFixed(0)} ` +
        `(±${error.toFixed(0)}), clean ${
          percent(mean(same.map((v) => Number(v.stolen === 0))))
        }, ` +
        `vault empty ${percent(mean(same.map((v) => Number(v.stolen >= 1000))))}`,
    );
  }
}

const mapName = ({ map }: Variation) => maps.find(({ id }) => id === map)!.name;
const bossName = ({ gang }: Variation) => {
  const ids = gangs.find(({ id }) => id === gang)!.wanted!.map((group) => group.bandit);
  return bandits.find(({ id, boss }) => boss && ids.includes(id))!.name;
};
const changed = (what: Variation["changed"], ...kinds: Variation["kind"][]) =>
  all.filter((v) => v.changed === what && kinds.includes(v.kind));
console.log(`${runs} runs, ${all.length} battles`);
show("Maps, skirmishes:", changed("map", "skirmish", "mystery"), mapName);
show("Maps, wanted gangs:", changed("map", "wanted"), mapName);
show("Maps, hideout:", changed("map", "hideout"), mapName);
for (const [name, from, to] of [["4 to 7", 3, 6], ["8 to 13", 7, 12]] as const) {
  const here = changed("gang", "wanted").filter(({ column }) => from <= column && column <= to);
  show(`Bosses at stops ${name}:`, here, bossName);
  for (const [boss, same] of Map.groupBy(here, bossName)) {
    const waves = same[0]!.stolenAt.map((_, i) => mean(same.map((v) => v.stolenAt[i]!)).toFixed(0));
    console.log(`    in each wave, ${boss}: ${waves.join(" ")}`);
  }
}
show(
  "Bosses and maps:",
  changed("map", "wanted"),
  (variation) => `${bossName(variation)} at ${mapName(variation)}`,
);
Deno.exit();
