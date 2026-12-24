import { assert, assertEquals } from "@std/assert";
import { apply, type GameEvent, type Round, step } from "../../src/sim/round.ts";
import { finishWave, newRound, run } from "./fixtures.ts";

// Spot "a" is at (5, 3), the trail at y = 2. With range 2, the tower reaches 5 ± 1.73.

const start = (round: Round) => apply(round, { kind: "startWave" });
const build = (round: Round, spot = "a") =>
  apply(round, { kind: "build", spot, tower: "gunslinger" });
const count = (events: GameEvent[], kind: GameEvent["kind"]) =>
  events.filter((e) => e.kind === kind).length;

function runUntil(round: Round, kind: GameEvent["kind"]): GameEvent {
  for (let i = 0; i < 10_000; i++) {
    const event = step(round).find((e) => e.kind === kind);
    if (event) return event;
  }
  throw new Error(`"${kind}" did not happen`);
}

Deno.test("a tower shoots only at bandits in range", () => {
  const round = newRound();
  build(round);
  start(round);
  assertEquals(count(run(round, 3.2), "shotFired"), 0);
  assertEquals(count(run(round, 0.2), "shotFired"), 1);
});

Deno.test("a tower waits for its cooldown between shots", () => {
  const round = newRound((f) => {
    f.waves[0]![0]!.count = 1;
    f.bandits[0]!.health = 1000;
  });
  build(round);
  start(round);
  runUntil(round, "shotFired");
  assertEquals(count(run(round, 0.95), "shotFired"), 0);
  assertEquals(count(run(round, 0.1), "shotFired"), 1);
});

Deno.test("a shot takes effect when it lands, not before", () => {
  const round = newRound();
  build(round);
  start(round);
  runUntil(round, "shotFired");
  run(round, 0.08);
  assertEquals(round.bandits[0]!.health, 30);
  run(round, 0.04);
  assertEquals(round.bandits[0]!.health, 20);
});

Deno.test("a tower aims at the bandit furthest along the trail", () => {
  const round = newRound((f) => f.bandits[0]!.health = 1000);
  start(round);
  run(round, 5.5); // Both bandits are in range now.
  build(round);
  run(round, 0.5);
  const [first, second] = round.bandits;
  assert(first!.distance > second!.distance);
  assertEquals([first!.health, second!.health], [990, 1000]);
});

Deno.test("a defeated bandit disappears and pays its bounty", () => {
  const round = newRound((f) => f.bandits[0]!.health = 10);
  build(round);
  start(round);
  const event = runUntil(round, "banditDefeated");
  assert(event.kind === "banditDefeated" && event.bounty === 8);
  assertEquals([round.cash, round.bandits.length], [58, 1]);
});

Deno.test("bounties shrink with every wave, but never to nothing (FR-021 of 008)", () => {
  const bounties = (bountyLoss: number) => {
    const round = newRound((f) => {
      f.bandits[0]!.health = 10;
      f.round.bountyLoss = bountyLoss;
      f.waves = [1, 2, 3].map(() => [{ bandit: "bandit", count: 1, interval: 1, delay: 0 }]);
    });
    build(round);
    return round.battle.waves.map(() => {
      start(round);
      const event = finishWave(round).find((event) => event.kind === "banditDefeated");
      return event?.kind === "banditDefeated" ? event.bounty : undefined;
    });
  };
  // In whole dollars: 8, then 6 and 4.
  assertEquals(bounties(0.25), [8, 6, 4]);
  assertEquals(bounties(0.9), [8, 1, 1]);
});

Deno.test("two shots landing together pay the bounty only once", () => {
  const round = newRound((f) => {
    f.bandits[0]!.health = 10;
    f.waves[0]![0]!.count = 1;
    f.map.spots[1] = { id: "b", x: 5, y: 1 };
  });
  build(round, "a");
  build(round, "b");
  start(round);
  const events = finishWave(round);
  assertEquals([count(events, "shotFired"), count(events, "banditDefeated")], [2, 1]);
  assertEquals(round.cash, 8);
});

Deno.test("a shot whose target is gone has no effect on others", () => {
  const round = newRound((f) => {
    f.bandits[0]!.health = 10;
    f.waves[0]![0]!.interval = 0.2;
    f.towers[0]!.flightTime = 0.5;
    f.map.spots[1] = { id: "b", x: 5, y: 1 };
  });
  build(round, "a");
  build(round, "b");
  start(round);
  runUntil(round, "banditDefeated");
  assertEquals(round.shots.length, 0);
  assertEquals(round.bandits.map((b) => b.health), [10]);
});
