/**
 * Creates the strategy report. See plan.md of 010-strategy-ai.
 * Usage: deno task ai:report [minutes] [change...]
 * A change such as towers.nitro.price=150 is only used for this report.
 */

import { linesOf } from "../../src/sim/content.ts";
import type { Run } from "../../src/sim/run.ts";
import { changedContent } from "./changes.ts";
import { type Experiment, type Found, type Played, type Turn, upgradesOf } from "./experiments.ts";
import { type Estimate, measure, tenthsOf } from "./measure.ts";
import { type Example, type Numbers, writePage } from "./page.ts";
import { createPool } from "./pool.ts";
import { fits, loadBrain } from "./state.ts";
import { gameVersion } from "./version.ts";

const CORES = 10;
/** Which part of the time each experiment gets. What is left is for the example runs. */
const SHARES: Record<Experiment, number> = {
  gains: 0.35,
  rules: 0.2,
  forks: 0.08,
  towns: 0.08,
  pairs: 0.08,
  second: 0.06,
};
/** Runs that no training uses. Every report has its own. */
const FIRST_SEED = 1_200_000_000 + Date.now() % 8e8;

const minutes = Number(Deno.args[0] ?? 60);
const changes = Deno.args.slice(1);
const content = changedContent(changes);
const brain = loadBrain();
const isNew = brain !== undefined && fits(content, brain.mind);
const pool = createPool(CORES);
const started = Date.now();
const found = {} as Record<Experiment, Found[]>;
for (const [i, [name, share]] of (Object.entries(SHARES) as [Experiment, number][]).entries()) {
  const until = Date.now() + minutes * 60_000 * share;
  const parts = await Promise.all(Array.from({ length: CORES }, (_, core) =>
    pool.run<Found[]>({
      kind: "experiment",
      name,
      changes,
      first: FIRST_SEED + i * 1e7 + core,
      every: CORES,
      until,
    })));
  found[name] = parts.flat();
  console.log(`${name}: ${found[name].length} moments`);
}

const played = found.rules.map(({ base }) => base!);

/** Runs for the comparison with the current AI and for the trust in the estimates, in the game as it is. */
async function checkNewAi(): Promise<Numbers["check"]> {
  if (!isNew || changes.length > 0) return undefined;
  const { mind, game, trained } = brain!;
  const count = Math.round(Math.min(1000, minutes * 17) / 10);
  const parts = Array.from(
    { length: count },
    (_, i) => Array.from({ length: 10 }, (_, j) => FIRST_SEED + 9e7 + i * 10 + j),
  );
  const winsOf = async (mind?: typeof brain.mind) => {
    const all = await Promise.all(
      parts.map((seeds) => pool.run<Played[]>({ kind: "test", mind, seeds })),
    );
    return all.flat().filter(({ won }) => won).length / (count * 10);
  };
  const said = Promise.all(
    parts.map((seeds) => pool.run<Estimate[]>({ kind: "estimates", mind, seeds })),
  );
  const [ours, current] = await Promise.all([winsOf(mind), winsOf()]);
  const tenths = tenthsOf((await said).flat());
  return { runs: count * 10, ours, current, tenths, game, hours: trained.hours };
}
const check = await checkNewAi();

const effects = (name: Experiment, when?: Found["when"], similar: string[][] = []) =>
  Object.fromEntries(measure(
    found[name].filter((one) => !when || one.when === when).map(({ group }) => group),
    { extra: similar },
  ));
const { first, second } = upgradesOf(content);
const similar = [
  first.map(({ id }) => `upgrade ${id}`),
  second.map(({ type }) => `upgrade ${type.id}`),
  content.run.bonuses.map(({ id }) => `bonus ${id}`),
  content.towers.flatMap(linesOf).flat().map(({ id }) => `buff for ${id}`)
    .filter((name, i, all) => all.indexOf(name) === i),
  content.run.buffs.map(({ id }) => `kind ${id}`),
];

const numbers: Numbers = {
  date: new Date().toISOString(),
  game: await gameVersion(),
  changes,
  player: isNew ? "the new AI" : "the current AI",
  check,
  runs: Object.values(found).flat().reduce((sum, { group }) => sum + group.length, 0),
  minutes,
  gains: {
    all: effects("gains", undefined, similar),
    early: effects("gains", "early", similar),
    late: effects("gains", "late", similar),
  },
  rules: effects("rules"),
  second: isNew ? effects("second") : undefined,
  forks: effects("forks"),
  towns: { early: effects("towns", "early"), late: effects("towns", "late") },
  pairs: effects("pairs"),
  played,
  examples: await exampleRuns(),
};

/** A few wins with different towers, a narrow one, and a late loss. */
function chooseExamples(): { title: string; run: Played }[] {
  const best = ({ damage }: Played) => Object.entries(damage).sort((a, b) => b[1] - a[1])[0]?.[0];
  const chosen: { title: string; run: Played }[] = [];
  const add = (title: string, run: Played | undefined) => run && chosen.push({ title, run });
  const won = played.filter((run) => run.won);
  const seen = new Set<string | undefined>();
  for (const run of won) {
    if (seen.size === (minutes >= 60 ? 3 : 1) || seen.has(best(run))) continue;
    seen.add(best(run));
    add("A win", run);
  }
  if (minutes < 10) return chosen;
  add("A narrow win", won.toSorted((a, b) => a.vault - b.vault)[0]);
  add(
    "A late loss",
    played.filter((run) => !run.won).toSorted((a, b) => b.end.column - a.end.column)[0],
  );
  return chosen;
}

async function exampleRuns(): Promise<Example[]> {
  const chosen = chooseExamples();
  const traced = await Promise.all(
    chosen.map(({ run }) => pool.run<Turn[]>({ kind: "trace", seed: run.seed, changes })),
  );
  // Forced moves say nothing.
  const open = traced.map((turns) => turns.filter(({ options }) => options.length !== 1));
  const options = open.flat().reduce((sum, turn) => sum + turn.options.length, 0);
  // From the time that is left. A part of a run takes about a second.
  const left = Math.max(30, minutes * 60 - (Date.now() - started) / 1000);
  const draws = Math.max(10, Math.min(100, Math.floor(left * CORES / options)));
  const chance = (run: Run) =>
    pool.run<number>({
      kind: "chance",
      run,
      seeds: Array.from({ length: draws }, (_, i) => 7_000 + i * 13),
      changes,
    });
  return await Promise.all(chosen.map(async ({ title, run }, i) => ({
    title,
    run,
    draws,
    turns: await Promise.all(open[i]!.map(async ({ options, ...turn }) => ({
      ...turn,
      options: await Promise.all(
        options.map(async ({ name, run }) => ({ name, chance: await chance(run) })),
      ),
    }))),
  })));
}

const name = `reports/${numbers.date.slice(0, 16).replace(/[:T]/g, "-")}`;
Deno.mkdirSync("reports", { recursive: true });
Deno.writeTextFileSync(`${name}.json`, JSON.stringify(numbers));
Deno.writeTextFileSync(`${name}.html`, writePage(content, numbers));
console.log(
  `${numbers.runs} runs in ${((Date.now() - started) / 60_000).toFixed(0)} minutes: ${name}.html`,
);
Deno.exit();
