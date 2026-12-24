import { assertEquals } from "@std/assert";
import { apply, type Round, step } from "../../src/sim/round.ts";
import { newRound, run } from "./fixtures.ts";

/** Three bandits stand in range when a tower that shoots once is built. */
function shotAt(targets: number | undefined, count = 3): Round {
  const round = newRound((f) => {
    f.towers[0]!.effect = { kind: "damage", amount: 10, ...(targets && { targets }) };
    f.towers[0]!.cooldown = 100;
    f.waves[0]![0] = { bandit: "bandit", count, interval: 0.5, delay: 0 };
  });
  apply(round, { kind: "startWave" });
  run(round, 5);
  apply(round, { kind: "build", spot: "a", tower: "gunslinger" });
  return round;
}

const health = (round: Round) => round.bandits.map((bandit) => bandit.health);

Deno.test("one shot hits several bandits, each with its full damage (FR-023 of 003)", () => {
  const round = shotAt(2);
  assertEquals(step(round).filter((event) => event.kind === "shotFired").length, 2);
  run(round, 0.3);
  assertEquals(health(round), [20, 20, 30]);
});

Deno.test("fewer bandits than possible targets are hit once each", () => {
  const round = shotAt(5, 2);
  run(round, 0.3);
  assertEquals(health(round), [20, 20]);
});

Deno.test("without targets, a shot hits only the one furthest along the trail", () => {
  const round = shotAt(undefined);
  run(round, 0.3);
  assertEquals(health(round), [20, 30, 30]);
});

/** Three bandits at these places of the trail, which passes just above the tower at x = 5. */
function hitInCone(cone: number | undefined, places: number[]): number[] {
  const round = newRound((f) => {
    f.towers[0]!.effect = { kind: "damage", amount: 10, targets: 3, ...(cone && { cone }) };
    f.towers[0]!.cooldown = 100;
    f.waves[0]![0] = { bandit: "bandit", count: places.length, interval: 0.1, delay: 0 };
  });
  apply(round, { kind: "startWave" });
  run(round, 1);
  round.bandits.forEach((bandit, i) => bandit.distance = places[i]!);
  apply(round, { kind: "build", spot: "a", tower: "gunslinger" });
  run(round, 0.3);
  return health(round);
}

Deno.test("a shotgun only hits bandits in the direction of the first one (FR-023 of 003)", () => {
  // The first is ahead of the tower, the second close behind him, and the third on the other side.
  assertEquals(hitInCone(60, [6, 5.6, 4]), [20, 20, 30]);
  assertEquals(hitInCone(undefined, [6, 5.6, 4]), [20, 20, 20]);
});

Deno.test("half of the cone lies on each side of the first bandit (FR-023 of 003)", () => {
  // Seen from the tower, the other side is about 90 degrees away.
  assertEquals(hitInCone(150, [6, 4]), [20, 30]);
  assertEquals(hitInCone(200, [6, 4]), [20, 20]);
});
