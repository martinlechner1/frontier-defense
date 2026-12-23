import { assertAlmostEquals, assertEquals } from "@std/assert";
import { apply } from "../../src/sim/round.ts";
import { finishWave, newRound, run } from "./fixtures.ts";

Deno.test("a new round starts with the values from the data and without bandits", () => {
  const round = newRound();
  assertEquals(
    [round.phase, round.wave, round.cash, round.vault],
    ["building", 0, 100, 200],
  );
  assertEquals([round.towers, round.bandits], [[], []]);
});

Deno.test("no bandits appear before the player starts a wave", () => {
  const round = newRound();
  run(round, 60);
  assertEquals([round.phase, round.bandits.length], ["building", 0]);
});

Deno.test("starting a wave makes its bandits appear one after the other", () => {
  const round = newRound();
  assertEquals(apply(round, { kind: "startWave" }), { ok: true });
  assertEquals([round.phase, round.wave], ["wave", 1]);
  run(round, 0.5);
  assertEquals(round.bandits.length, 1);
  run(round, 1);
  assertEquals(round.bandits.length, 2);
});

Deno.test("groups may overlap and wait for their delay", () => {
  const round = newRound((f) =>
    f.waves[0]!.push({ bandit: "bandit", count: 2, interval: 1, delay: 0.5 })
  );
  apply(round, { kind: "startWave" });
  run(round, 0.25);
  assertEquals(round.bandits.length, 1);
  run(round, 0.5);
  assertEquals(round.bandits.length, 2);
  run(round, 1);
  assertEquals(round.bandits.length, 4);
});

Deno.test("bandits move along the trail at their speed", () => {
  const round = newRound((f) => f.bandits[0]!.speed = 1.5);
  apply(round, { kind: "startWave" });
  run(round, 2);
  assertAlmostEquals(round.bandits[0]!.distance, 3, 0.05);
});

Deno.test("a wave cannot be started while one is running", () => {
  const round = newRound();
  apply(round, { kind: "startWave" });
  assertEquals(apply(round, { kind: "startWave" }), { ok: false, reason: "a wave is running" });
  assertEquals(round.wave, 1);
});

Deno.test("a wave ends when no bandits are left, and the next one waits", () => {
  const round = newRound();
  apply(round, { kind: "startWave" });
  const events = finishWave(round);
  assertEquals(round.phase, "building");
  assertEquals(events.at(-1), { kind: "phaseChanged", phase: "building" });
  run(round, 60);
  assertEquals([round.phase, round.wave], ["building", 1]);
});

Deno.test("a gap between bandits does not end the wave", () => {
  const round = newRound((f) => f.waves[0]![0]!.interval = 15);
  apply(round, { kind: "startWave" });
  run(round, 12);
  assertEquals([round.phase, round.bandits.length], ["wave", 0]);
});
