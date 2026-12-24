import { assertEquals } from "@std/assert";
import { apply, refundFor, type Round } from "../../src/sim/round.ts";
import { newRound, run } from "./fixtures.ts";

const train = (round: Round) => apply(round, { kind: "train", spot: "a" });
const upgrade = (round: Round, tower: string) =>
  apply(round, { kind: "upgrade", spot: "a", tower });

/** Has a gunslinger with range 2 and 10 damage. Training costs 30 and 60. */
function withTower(cash = 1000, change: Parameters<typeof newRound>[0] = () => {}): Round {
  const round = newRound((f) => {
    f.round.cash = cash;
    change!(f);
  });
  apply(round, { kind: "build", spot: "a", tower: "gunslinger" });
  return round;
}

Deno.test("training costs cash and raises level, damage and range (FR-001, FR-002 of 007)", () => {
  const round = withTower();
  const tower = round.towers[0]!;
  const now = () => [tower.level, round.cash, tower.stats.range, tower.stats.effect];
  assertEquals(now(), [1, 950, 2, { kind: "damage", amount: 10 }]);
  assertEquals(train(round), { ok: true });
  assertEquals(now(), [2, 920, 2.2, { kind: "damage", amount: 15 }]);
  assertEquals(train(round), { ok: true });
  assertEquals(now(), [3, 860, 2.5, { kind: "damage", amount: 20 }]);
});

Deno.test("training that is not possible changes nothing", () => {
  const round = withTower(100);
  const empty = apply(round, { kind: "train", spot: "b" });
  assertEquals(empty, { ok: false, reason: "no tower here" });
  train(round);
  assertEquals(train(round), { ok: false, reason: "not enough cash" });
  assertEquals([round.towers[0]!.level, round.cash], [2, 20]);
  round.cash = 1000;
  train(round);
  assertEquals(train(round), { ok: false, reason: "the tower is fully trained" });
  assertEquals([round.towers[0]!.level, round.cash], [3, 940]);
});

Deno.test("a trained tower hits harder", () => {
  const round = withTower(1000, (f) => f.bandits[0]!.health = 100);
  train(round);
  apply(round, { kind: "startWave" });
  while (round.bandits[0]?.health !== 85) run(round, 1 / 60);
  assertEquals(round.bandits[0]!.health, 85);
});

Deno.test("a trained tower reaches further", () => {
  const firstShotAt = (levels: number) => {
    const round = withTower();
    for (let i = 0; i < levels; i++) train(round);
    apply(round, { kind: "startWave" });
    while (round.shots.length === 0) run(round, 1 / 60);
    return round.step;
  };
  assertEquals(firstShotAt(2) < firstShotAt(1) && firstShotAt(1) < firstShotAt(0), true);
});

Deno.test("another type starts at level 1 again (FR-001 of 007)", () => {
  const round = withTower();
  train(round);
  train(round);
  assertEquals(upgrade(round, "pete"), { ok: true });
  const tower = round.towers[0]!;
  assertEquals([tower.level, tower.stats.range], [1, 2]);
  assertEquals(tower.stats.effect, { kind: "damage", amount: 20 });
  train(round);
  assertEquals(tower.stats.effect, { kind: "damage", amount: 30 });
});

Deno.test("the refund includes the training, also after a change of type", () => {
  const round = withTower();
  train(round);
  assertEquals(refundFor(round, round.towers[0]!), 56);
  upgrade(round, "pete");
  assertEquals(refundFor(round, round.towers[0]!), 84);
});

Deno.test("training a lasso makes the slowing last longer, not stronger", () => {
  const effect = { kind: "slow", factor: 0.5, duration: 2 };
  const round = withTower(1000, (f) => f.towers[0]!.effect = effect);
  train(round);
  assertEquals(round.towers[0]!.stats.effect, { kind: "slow", factor: 0.5, duration: 3 });
});

Deno.test("training a fire wagon makes the blast and the fire stronger", () => {
  const fire = { amount: 5, interval: 0.5, duration: 3 };
  const effect = { kind: "blast", amount: 11, radius: 1, fire };
  const round = withTower(1000, (f) => f.towers[0]!.effect = effect);
  train(round);
  // Damage is always a whole number.
  assertEquals(round.towers[0]!.stats.effect, {
    kind: "blast",
    amount: 17,
    radius: 1,
    fire: { amount: 8, interval: 0.5, duration: 3 },
  });
  assertEquals(round.content.towers[0]!.effect as unknown, effect);
});

Deno.test("training is possible during a wave, and the reload time goes on", () => {
  const round = withTower(1000, (f) => f.bandits[0]!.health = 100);
  apply(round, { kind: "startWave" });
  while (round.shots.length === 0) run(round, 1 / 60);
  const { readyAt } = round.towers[0]!;
  assertEquals(train(round), { ok: true });
  assertEquals(round.towers[0]!.readyAt, readyAt);
});
