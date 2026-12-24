/**
 * Balances the late game: lets the trained player play many runs, compares the results with the targets,
 * changes data/run.json, trains the player again, and repeats this until nothing has to change.
 * Usage: deno run --allow-read --allow-write=data,scripts/ai --allow-run=deno scripts/ai/balance.ts runs loops
 */

import { createPool } from "./pool.ts";
import type { Report } from "./runner.ts";

const CORES = 10;
const [runs = 1000, loops = 8] = Deno.args.map(Number);
const DATA = new URL("../../data/run.json", import.meta.url);
const read = (name: string) =>
  JSON.parse(Deno.readTextFileSync(new URL(`./${name}.json`, import.meta.url)));

/**
 * What the trained player should reach, and how far away from it is still fine. There is one setting for each
 * target, as they could contradict each other otherwise.
 */
const TARGETS = {
  won: [0.75, 0.03],
  /** Wanted gangs at stops 11 to 13 that steal nothing. */
  wanted: [0.75, 0.05],
  /** The same for the hideout. */
  hideout: [0.8, 0.05],
  /** Unspent dollars before the last wave of the hideout. */
  cash: [350, 100],
} as const;
type Result = Record<keyof typeof TARGETS, number>;

interface Settings {
  /** The health at the last stop before the hideout. It grows evenly from the fourth stop on. */
  health: number;
  bossHealth: number;
  hideoutHealth: number;
  hideoutLoss: number;
}

const FIRST = 3;
const LAST = 13;

function load(): Settings {
  const { stops } = JSON.parse(Deno.readTextFileSync(DATA));
  const [last, hideout] = [stops[LAST], stops[LAST + 1]];
  return {
    health: last.health,
    bossHealth: last.bossHealth,
    hideoutHealth: hideout.health,
    hideoutLoss: hideout.bountyLoss,
  };
}

/** Changes only these numbers, so that the file keeps its form. */
function save({ health, bossHealth, hideoutHealth, hideoutLoss }: Settings) {
  const { stops } = JSON.parse(Deno.readTextFileSync(DATA));
  let column = -1;
  const text = Deno.readTextFileSync(DATA).replace(
    /"health": [\d.]+, "bossHealth": [\d.]+, "bountyLoss": [\d.]+/g,
    (row) => {
      column++;
      if (column < FIRST) return row;
      const isHideout = column > LAST;
      const progress = (column - FIRST) / (LAST - FIRST);
      const firstBoss = stops[FIRST].bossHealth;
      const values = {
        health: isHideout ? hideoutHealth : 1 + (health - 1) * progress,
        bossHealth: isHideout ? 1 : firstBoss + (bossHealth - firstBoss) * progress,
        bountyLoss: isHideout ? hideoutLoss : stops[column].bountyLoss,
      };
      return Object.entries(values)
        .map(([name, value]) =>
          `"${name}": ${Number(value.toFixed(name === "bountyLoss" ? 3 : 2))}`
        )
        .join(", ");
    },
  );
  if (column !== LAST + 1) throw new Error(`${column + 1} stops found`);
  Deno.writeTextFileSync(DATA, text);
}

async function measure(firstSeed: number): Promise<Result> {
  // New workers, as they read the data when they start.
  const pool = createPool(CORES);
  const style = { habits: read("habits").habits, values: read("values"), curiosity: 0 };
  const jobs = Array.from({ length: Math.ceil(runs / 10) }, (_, i) =>
    pool.run<Report[]>({
      kind: "runs",
      style,
      first: firstSeed + i * 10,
      every: 1,
      count: 10,
      until: Infinity,
    }));
  const reports = (await Promise.all(jobs)).flat();
  pool.close();
  const battles = reports.flatMap((report) => report.battles);
  const share = <T>(list: T[], is: (item: T) => boolean) =>
    list.filter(is).length / (list.length || 1);
  const clean = (kind: string) =>
    share(
      battles.filter((battle) => battle.kind === kind && battle.column >= 10),
      (battle) => battle.stolen === 0,
    );
  const cash = battles.filter(({ kind }) => kind === "hideout").map(({ cashAt }) => cashAt[14])
    .filter((left) => left !== undefined);
  const result = {
    won: share(reports, (report) => report.won),
    wanted: clean("wanted"),
    hideout: clean("hideout"),
    cash: cash.reduce((sum, left) => sum + left, 0) / (cash.length || 1),
  };
  const early = share(reports, ({ won, reached }) => !won && reached <= 5);
  console.log(
    `${reports.length} runs: won ${percent(result.won)}, clean late: skirmish ` +
      `${percent(clean("skirmish"))}, wanted ${percent(result.wanted)}, hideout ` +
      `${percent(result.hideout)}, cash left ` +
      `${result.cash.toFixed(0)}, over by stop 5: ${percent(early)}`,
  );
  return result;
}

const percent = (part: number) => `${(100 * part).toFixed(1)}%`;
const between = (value: number, least: number, most: number) =>
  Math.min(most, Math.max(least, value));

const isDone = (result: Result) =>
  (Object.keys(TARGETS) as (keyof Result)[]).every((name) => {
    const [target, distance] = TARGETS[name];
    return Math.abs(result[name] - target) <= distance;
  });

/** Small steps, as every number also changes the results of the others. */
function adjust(now: Settings, result: Result): Settings {
  const off = (name: keyof Result) => {
    const [target, distance] = TARGETS[name];
    const error = result[name] - target;
    return Math.abs(error) <= distance / 2 ? 0 : error;
  };
  const health = between(now.health + between(1.2 * off("won"), -0.15, 0.15), 1.05, 2.5);
  return {
    health,
    bossHealth: between(now.bossHealth + between(2 * off("wanted"), -0.35, 0.35), 1.2, 4),
    // Never weaker than at the stop before.
    hideoutHealth: between(
      now.hideoutHealth + between(1.5 * off("hideout"), -0.15, 0.2),
      health,
      3,
    ),
    hideoutLoss: between(now.hideoutLoss + between(off("cash") / 4e4, -0.005, 0.01), 0.03, 0.06),
  };
}

async function train(script: string, ...args: string[]) {
  const path = new URL(`./${script}`, import.meta.url).pathname;
  const { success, stdout } = await new Deno.Command("deno", {
    args: ["run", "--no-check", "--allow-read", "--allow-write", path, ...args],
    stderr: "inherit",
  }).output();
  if (!success) throw new Error(`${script} failed`);
  console.log("  " + new TextDecoder().decode(stdout).trim().split("\n").at(-1));
}

let settings = load();
let isBalanced = false;
for (let loop = 1; loop <= loops && !isBalanced; loop++) {
  console.log(`loop ${loop}: ${JSON.stringify(settings)}`);
  const result = await measure(1_000_000_000);
  // Other runs must confirm it, as the first ones were used for every change.
  isBalanced = isDone(result) && isDone(await measure(1_100_000_000));
  if (isBalanced) break;
  settings = adjust(settings, result);
  save(settings);
  settings = load();
  await train("train.ts", "45");
  await train("train-runs.ts", "3", "35");
}
console.log(isBalanced ? "balanced" : "not balanced yet");
Deno.exit(isBalanced ? 0 : 1);
