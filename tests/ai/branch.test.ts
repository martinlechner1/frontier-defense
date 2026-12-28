import { assertEquals, assertNotEquals } from "@std/assert";
import { practiceBattle } from "../../scripts/ai/battles.ts";
import { copyRound, copyRun, playOn } from "../../scripts/ai/branch.ts";
import { currentPlayer, type Player } from "../../scripts/ai/player.ts";
import { playRun } from "../../scripts/ai/runner.ts";
import { apply, createRound, isOver, type Round, step } from "../../src/sim/round.ts";
import { createRun } from "../../src/sim/run.ts";
import { shippedContent } from "../content/play.ts";

const content = shippedContent();
const values = { vault: 1, unlocks: 1, "to wanted": -0.1 };
const player = currentPlayer({ habits: {}, values });

/** A battle in the middle of its third wave, with towers, outlaws and shots on the map. */
function running(): Round {
  const round = createRound(content, practiceBattle(content, 5));
  round.cash = 2000;
  for (const [i, spot] of round.battle.map.spots.slice(0, 5).entries()) {
    apply(round, { kind: "build", spot: spot.id, tower: i % 2 ? "dynamiter" : "gunslinger" });
  }
  for (let wave = 0; wave < 3; wave++) {
    apply(round, { kind: "startWave" });
    while (round.phase === "wave" && !(wave === 2 && round.bandits.length > 3)) step(round);
  }
  return round;
}

function finish(round: Round) {
  while (!isOver(round)) {
    if (round.phase === "building") apply(round, { kind: "startWave" });
    step(round);
  }
  const { vault, cash, step: steps, tally } = round;
  return { vault, cash, steps, tally };
}

Deno.test("the copy of a battle ends like the original", () => {
  const round = running();
  const copy = copyRound(round);
  assertEquals(finish(copy), finish(round));
});

Deno.test("playing on in the copy of a battle changes nothing in the original", () => {
  const round = running();
  const before = structuredClone({ ...round, content: undefined });
  const copy = copyRound(round);
  apply(copy, { kind: "train", spot: copy.towers[0]!.spot.id });
  finish(copy);
  assertEquals(structuredClone({ ...round, content: undefined }), before);
});

Deno.test("a run that is copied on the way ends like the original, and leaves it alone", () => {
  const run = createRun(content, 21);
  playOn(content, run, player, { until: (run) => run.path.length === 4 });
  assertEquals(run.path.length, 4);
  const before = structuredClone(run);
  const [one, two] = [copyRun(run), copyRun(run)];
  playOn(content, one, player);
  assertEquals(run, before);
  playOn(content, two, player);
  assertEquals(one, two);
  assertNotEquals(one.phase, "travelling");
});

Deno.test("the current AI plays runs exactly as it did before", () => {
  for (const seed of [11, 12, 13]) {
    const { won, vault, visited, unlocked, bonuses } = playRun(content, seed, {
      habits: {},
      values,
      curiosity: 0,
    });
    const run = createRun(content, seed);
    playOn(content, run, player);
    assertEquals(run.phase === "won", won);
    assertEquals([run.vault, run.unlocked, run.bonuses], [vault, unlocked, bonuses]);
    assertEquals(run.path.map((id) => run.stops[id]!.kind), visited);
  }
});

Deno.test("a player can be asked at every decision of a run", () => {
  const asked: string[] = [];
  const watched: Player = {
    travel: (...args) => (asked.push("travel"), player.travel(...args)),
    decide: (...args) => (asked.push("decide"), player.decide(...args)),
    fight: (...args) => (asked.push("fight"), player.fight(...args)),
  };
  const run = createRun(content, 11);
  playOn(content, run, watched);
  assertEquals(asked.filter((what) => what === "travel").length, run.path.length);
  assertEquals(asked.filter((what) => what === "fight").length, run.tally.battles);
});
