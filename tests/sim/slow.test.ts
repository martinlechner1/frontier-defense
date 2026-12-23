import { assertAlmostEquals, assertEquals } from "@std/assert";
import { apply, type Round, step } from "../../src/sim/round.ts";
import { newRound, run } from "./fixtures.ts";

/** One lasso cowboy on spot "a", who catches once and then rests. */
function slowRound(cooldown = 100): Round {
  const round = newRound((f) => {
    f.towers[0]!.effect = { kind: "slow", factor: 0.5, duration: 1 };
    f.towers[0]!.cooldown = cooldown;
    f.waves[0]![0]!.count = 1;
  });
  apply(round, { kind: "build", spot: "a", tower: "gunslinger" });
  apply(round, { kind: "startWave" });
  return round;
}

function runUntilSlowed(round: Round) {
  for (let i = 0; i < 1000; i++) {
    const before = round.bandits[0]?.distance ?? 0;
    step(round);
    if (before > 0 && round.bandits[0]!.distance - before < 0.6 / 60) return;
  }
  throw new Error("the bandit was not slowed");
}

function walked(round: Round, seconds: number): number {
  const before = round.bandits[0]!.distance;
  run(round, seconds);
  return round.bandits[0]!.distance - before;
}

Deno.test("a caught bandit is slower for a limited time and then normal again", () => {
  const round = slowRound();
  runUntilSlowed(round);
  assertAlmostEquals(walked(round, 0.9), 0.45, 0.01);
  run(round, 0.2);
  assertAlmostEquals(walked(round, 1), 1, 0.01);
});

Deno.test("a lasso causes no damage", () => {
  const round = slowRound();
  runUntilSlowed(round);
  run(round, 1);
  assertEquals(round.bandits[0]!.health, 30);
});

Deno.test("a second lasso starts the slowdown over but does not add up", () => {
  const round = slowRound(0.8);
  runUntilSlowed(round);
  // Caught again after 0.8 s: still half speed after 1.5 s, not a quarter.
  assertAlmostEquals(walked(round, 1.5), 0.75, 0.01);
});
