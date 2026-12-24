import { assertEquals, assertNotEquals } from "@std/assert";
import { files } from "../../src/data.ts";
import { apply, createRound, step } from "../../src/sim/round.ts";
import { battleOf, createRun, reachable, travel } from "../../src/sim/run.ts";
import { createClock, type Speed } from "../../src/web/clock.ts";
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
  // The later tower is built at the very end, when it cannot hit anyone any more.
  assertNotEquals(play(600), play(1990));
});

Deno.test("2x speed, 4x speed and pauses do not change the outcome (US3)", () => {
  function playInRealTime(speed: Speed, pauseAt?: number) {
    const content = contentFrom(files);
    const run = createRun(content, 1);
    travel(run, reachable(run)[0]!.id);
    const round = createRound(content, battleOf(content, run));
    const spot = round.battle.map.spots[2]!.id;
    const clock = createClock();
    clock.speed = speed;
    apply(round, { kind: "startWave" });
    for (let frame = 0; round.step < 2000; frame++) {
      if (frame === pauseAt) clock.pause();
      if (pauseAt !== undefined && frame === pauseAt + 50) clock.resume();
      for (let due = clock.advance(frame * 1000 / 60); due > 0 && round.step < 2000; due--) {
        if (round.step === 300) apply(round, { kind: "build", spot, tower: "gunslinger" });
        step(round);
      }
    }
    return round;
  }
  const normal = playInRealTime(1);
  assertEquals(normal, play(300));
  assertEquals(playInRealTime(2), normal);
  assertEquals(playInRealTime(4), normal);
  assertEquals(playInRealTime(4, 100), normal);
});

Deno.test("building while paused takes no time", () => {
  const content = contentFrom(files);
  const run = createRun(content, 1);
  travel(run, reachable(run)[0]!.id);
  const round = createRound(content, battleOf(content, run));
  apply(round, { kind: "startWave" });
  for (let i = 0; i < 200; i++) step(round);
  const { step: before, bandits } = structuredClone({ step: round.step, bandits: round.bandits });
  const spot = round.battle.map.spots[0]!.id;
  assertEquals(apply(round, { kind: "build", spot, tower: "gunslinger" }), { ok: true });
  assertEquals([round.step, round.bandits], [before, bandits]);
});
