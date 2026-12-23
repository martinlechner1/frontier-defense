import { assert, assertAlmostEquals, assertEquals } from "@std/assert";
import { apply, type GameEvent, type Round, step } from "../../src/sim/round.ts";
import { newRound, type rawFiles, run } from "./fixtures.ts";

/** One dynamite thrower on spot "a" at (5, 3). The trail runs along y = 2. */
function blastRound(change: (files: ReturnType<typeof rawFiles>) => void = () => {}): Round {
  const round = newRound((f) => {
    f.towers[0]!.effect = { kind: "blast", amount: 10, radius: 1 };
    f.towers[0]!.flightTime = 0.5;
    f.towers[0]!.cooldown = 100;
    f.waves[0]![0] = { bandit: "bandit", count: 3, interval: 0.8, delay: 0 };
    change(f);
  });
  apply(round, { kind: "build", spot: "a", tower: "gunslinger" });
  apply(round, { kind: "startWave" });
  return round;
}

function runUntil(round: Round, kind: GameEvent["kind"]) {
  for (let i = 0; i < 10_000; i++) {
    const event = step(round).find((e) => e.kind === kind);
    if (event) return event;
  }
  throw new Error(`"${kind}" did not happen`);
}

Deno.test("dynamite damages every bandit within its radius and nobody else", () => {
  const round = blastRound();
  runUntil(round, "exploded");
  // The bandits walk 0.8 apart, so the third is 1.6 from the first.
  assertEquals(round.bandits.map((b) => b.health), [20, 20, 30]);
});

Deno.test("dynamite is aimed at where the target will be", () => {
  const round = blastRound((f) => {
    f.bandits[0]!.speed = 3;
    f.towers[0]!.effect.radius = 0.2;
  });
  const event = runUntil(round, "exploded");
  assert(event.kind === "exploded");
  assertAlmostEquals(event.position.x, round.bandits[0]!.distance, 0.06);
  assertEquals(event.radius, 0.2);
  assertEquals(round.bandits[0]!.health, 20);
});

Deno.test("dynamite still explodes when its target is gone", () => {
  const round = blastRound();
  runUntil(round, "shotFired");
  round.bandits.shift();
  runUntil(round, "exploded");
  assertEquals(round.bandits.map((b) => b.health), [20, 30]);
});

Deno.test("one blast can defeat several bandits, each with its bounty", () => {
  const round = blastRound((f) => f.bandits[0]!.health = 10);
  const events: GameEvent[] = [];
  while (!events.some((e) => e.kind === "exploded")) events.push(...step(round));
  assertEquals(events.filter((e) => e.kind === "banditDefeated").length, 2);
  assertEquals(round.cash, 50 + 16);
  run(round, 1);
  assertEquals(round.bandits.length, 1);
});
