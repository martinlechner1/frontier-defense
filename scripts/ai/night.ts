/**
 * Trains the AI from nothing but its own games. It can be interrupted at any time and goes on where it was.
 * Usage: deno task ai:night [hours] [minutes between tests]
 */

import { shippedContent } from "../../tests/content/play.ts";
import { createRandom } from "./battles.ts";
import type { Played } from "./experiments.ts";
import type { Lessons } from "./lessons.ts";
import { type Batch, createTrainer, type Net, type Pack } from "./net.ts";
import { createPool } from "./pool.ts";
import { type Learned, loadState, saveBrain, saveState } from "./state.ts";
import type { Mind } from "./thinker.ts";
import { gameVersion } from "./version.ts";

/** One more thread does the learning, but it mostly waits for examples. */
const PLAYERS = 10;
const LESSON_SECONDS = 6;
const TESTS = 300;
/** Known to no other part, see data-model.md. */
const FIRST_TEST = 900_000_000;
/** How many examples are kept, and how often each may be used. */
const KEPT = { run: 250_000, battle: 220_000 };
const USES = 10;
/** Until the AI wins some runs, it is tested more often, as the tests decide how much help it gets. */
const EARLY_TEST = 300_000;

const hours = Number(Deno.args[0] ?? 7);
const testEvery = Number(Deno.args[1] ?? 30) * 60_000;
const content = shippedContent();
const game = await gameVersion();
const random = createRandom(Date.now() % 1e9);
const learned: Learned = loadState(content, game, random);
const isNew = learned.hours === 0;
/** There is something new to learn, such as other maps. */
const isOtherGame = learned.best === 0;
const pool = createPool(PLAYERS);
const started = Date.now();
const end = started + hours * 3_600_000;
const hoursNow = () => (Date.now() - started) / 3_600_000;
const before = learned.hours;

interface Part {
  packs: Pack[];
  samples: number;
  /** How many were ever added and used. */
  added: number;
  used: number;
  loss: number;
  trainer: ReturnType<typeof createTrainer>;
  net: Net;
  smooth: Net;
}
const partOf = (name: "run" | "battle"): Part => ({
  packs: [],
  samples: 0,
  added: 0,
  used: 0,
  loss: 0,
  trainer: createTrainer(learned.mind[name], learned.trainers[name]),
  net: learned.mind[name],
  smooth: learned.smooth[name],
});
const parts = { run: partOf("run"), battle: partOf("battle") };
learned.trainers = { run: parts.run.trainer.state, battle: parts.battle.trainer.state };
const log = (text: string) => {
  const line = `${(before + hoursNow()).toFixed(2)} h  ${text}`;
  console.log(line);
  Deno.writeTextFileSync("training/log.txt", `${line}\n`, { append: true });
};

function keep(part: Part, pack: Pack, most: number) {
  if (pack.targets.length === 0) return;
  part.packs.push(pack);
  part.samples += pack.targets.length;
  part.added += pack.targets.length;
  while (part.samples > most) part.samples -= part.packs.shift()!.targets.length;
}

/** Groups from several packs, so that a step does not only know a few battles. */
function draw(part: Part): Batch[] {
  return Array.from({ length: 4 }, () => {
    const pack = part.packs[Math.floor(random() * part.packs.length)]!;
    const count = pack.groups.length - 1;
    const groups = Array.from({ length: 24 }, () => Math.floor(random() * count));
    for (const group of groups) part.used += pack.groups[group + 1]! - pack.groups[group]!;
    return { pack, groups };
  });
}

function learnOnce(part: Part, rate: number) {
  const loss = part.trainer.learn(draw(part), rate);
  part.loss += 0.002 * (loss - part.loss);
  // The players use an average over the last steps, which is steadier.
  const share = Math.max(0.001, 1 / (1 + part.trainer.state.steps));
  const [from, to] = [part.net.weights, part.smooth.weights];
  for (let i = 0; i < to.length; i++) to[i]! += share * (from[i]! - to[i]!);
}

let [runs, battles] = [0, 0];
let isPlaying = true;
async function playAlong() {
  while (isPlaying) {
    const { help } = learned;
    const first = 10_000_000 + (learned.lessons++ % 700_000) * 1000;
    const until = Math.min(end, Date.now()) + LESSON_SECONDS * 1000;
    const mind: Mind = learned.smooth;
    const lessons = await pool.run<Lessons>({ kind: "lessons", mind, first, until, help });
    keep(parts.run, lessons.run, KEPT.run);
    keep(parts.battle, lessons.battle, KEPT.battle);
    runs += lessons.runs;
    battles += lessons.battles;
  }
}

async function test() {
  const mind = structuredClone(learned.smooth);
  const at = before + hoursNow();
  const seeds = Array.from({ length: TESTS }, (_, i) => FIRST_TEST + i);
  const parts = Array.from({ length: 30 }, (_, i) => seeds.filter((_, j) => j % 30 === i));
  const played = (await Promise.all(
    parts.map((seeds) => pool.run<Played[]>({ kind: "test", mind, seeds })),
  )).flat();
  const won = played.filter((run) => run.won).length / TESTS;
  const far = played.reduce((sum, { end }) => sum + end.column + 1, 0) / TESTS;
  log(
    `TEST after ${at.toFixed(2)} h: ${(100 * won).toFixed(0)}% won, ends at stop ${far.toFixed(1)}`,
  );
  learned.tests.push({ hours: at, won, far });
  learned.help = { battle: Math.max(0, 1 - far / 8), run: Math.max(0, 1 - won / 0.3) };
  if (won >= learned.best) {
    learned.best = won;
    saveBrain({ game, trained: { hours: at, won }, mind });
  }
}

const pause = () => new Promise((done) => setTimeout(done, 0));
const players = Array.from({ length: PLAYERS }, playAlong);
let testing: Promise<void> | undefined;
let [nextTest, nextSave, nextLog] = [started + 60_000, started + 600_000, started + 60_000];
log(`${isNew ? "starts from nothing" : "goes on"}, game ${game}`);
while (Date.now() < end) {
  // Later, big steps destroy more than they teach: at 1e-3 a mind that won 24% of its runs fell to 5%.
  const rate = (before < 2 ? 1e-3 : before < 8 || isOtherGame ? 2e-4 : 1e-4) *
    0.15 ** (hoursNow() / hours);
  let isBusy = false;
  for (const part of Object.values(parts)) {
    if (part.samples < 3_000 || part.used > USES * part.added) continue;
    for (let i = 0; i < 5; i++) learnOnce(part, rate);
    isBusy = true;
  }
  await (isBusy ? pause() : new Promise((done) => setTimeout(done, 50)));
  const now = Date.now();
  if (now > nextLog) {
    nextLog = now + 300_000;
    const tell = ({ added, used, loss }: Part) =>
      `${Math.round(added / 1000)}k examples, used ${(used / added).toFixed(1)}x, loss ${
        loss.toFixed(4)
      }`;
    log(`${runs} runs, ${battles} battles. Run: ${tell(parts.run)}. Battle: ${tell(parts.battle)}`);
  }
  if (now > nextSave) {
    nextSave = now + 600_000;
    learned.hours = before + hoursNow();
    saveState(learned);
  }
  if (now > nextTest) {
    nextTest = now + (learned.help.run > 0 ? Math.min(EARLY_TEST, testEvery) : testEvery);
    testing = test();
  }
}
isPlaying = false;
await Promise.all([...players, testing]);
learned.hours = before + hoursNow();
await test();
saveState(learned);
Deno.exit();
