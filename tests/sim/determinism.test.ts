import { assertEquals, assertNotEquals } from "@std/assert";
import { files } from "../../src/data.ts";
import { apply, createRound, step } from "../../src/sim/round.ts";
import { battleOf, createRun, reachable, travel } from "../../src/sim/run.ts";
import { contentFrom } from "./fixtures.ts";

function play(buildAt: number) {
  const content = contentFrom(files);
  const run = createRun(content, 1);
  travel(run, reachable(run)[0]!.id);
  const round = createRound(content, battleOf(content, run));
  const spot = round.battle.map.spots[2]!.id;
  apply(round, { kind: "startWave" });
  for (let i = 0; i < 2000; i++) {
    if (i === buildAt) apply(round, { kind: "build", spot, tower: "gunslinger" });
    step(round);
  }
  return round;
}

Deno.test("the same commands at the same steps give the same state", () => {
  assertEquals(play(300), play(300));
});

Deno.test("a different moment gives a different state", () => {
  // Early enough and too late for the first bandits to come past.
  assertNotEquals(play(600), play(1500));
});
