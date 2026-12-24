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
