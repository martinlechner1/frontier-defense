import { assertEquals } from "@std/assert";
import { apply, type Round } from "../../src/sim/round.ts";
import { finishWave, newRound, run } from "./fixtures.ts";

const upgrade = (round: Round, specialisation?: string) =>
  apply(round, { kind: "upgrade", spot: "a", specialisation });

function withTower(cash = 1000, change: Parameters<typeof newRound>[0] = () => {}): Round {
  const round = newRound((f) => {
    f.round.cash = cash;
    change!(f);
  });
  apply(round, { kind: "build", spot: "a", tower: "gunslinger" });
  return round;
}

Deno.test("a new tower has level 1", () => {
  assertEquals(withTower().towers[0]!.level, 1);
});

Deno.test("an upgrade costs its price and brings the values of level 2", () => {
  const round = withTower();
  assertEquals(upgrade(round), { ok: true });
  const tower = round.towers[0]!;
  assertEquals([tower.level, round.cash], [2, 1000 - 50 - 40]);
  assertEquals(tower.stats.effect, { kind: "damage", amount: 20 });
});

Deno.test("level 3 is the chosen specialisation", () => {
  const round = withTower();
  upgrade(round);
  assertEquals(upgrade(round, "marksman"), { ok: true });
  const tower = round.towers[0]!;
  assertEquals([tower.level, tower.specialisation?.id, round.cash], [3, "marksman", 840]);
  assertEquals(tower.stats.effect, { kind: "damage", amount: 60 });
});

Deno.test("upgrades that are not possible change nothing", () => {
  const round = withTower(100);
  assertEquals(apply(round, { kind: "upgrade", spot: "b" }), {
    ok: false,
    reason: "no tower here",
  });
  assertEquals(upgrade(round, "fan"), { ok: false, reason: "a specialisation needs level 2" });
  upgrade(round);
  assertEquals(upgrade(round), { ok: false, reason: "unknown specialisation" });
  assertEquals(upgrade(round, "wizard"), { ok: false, reason: "unknown specialisation" });
  assertEquals(upgrade(round, "fan"), { ok: false, reason: "not enough cash" });
  assertEquals([round.towers[0]!.level, round.cash], [2, 10]);
});

Deno.test("there is nothing beyond level 3", () => {
  const round = withTower();
  upgrade(round);
  upgrade(round, "fan");
  assertEquals(upgrade(round, "marksman"), { ok: false, reason: "the tower is fully upgraded" });
  assertEquals(round.towers[0]!.specialisation?.id, "fan");
});

Deno.test("a shot in the air keeps its old effect, and the reload time goes on", () => {
  const round = withTower(1000, (f) => {
    f.bandits[0]!.health = 100;
    f.waves[0]![0]!.count = 1;
    f.towers[0]!.flightTime = 0.5;
  });
  apply(round, { kind: "startWave" });
  while (round.shots.length === 0) run(round, 1 / 60);
  const readyAt = round.towers[0]!.readyAt;
  upgrade(round);
  assertEquals(round.towers[0]!.readyAt, readyAt);
  run(round, 0.6);
  assertEquals(round.bandits[0]!.health, 90);
  run(round, 0.8);
  assertEquals(round.bandits[0]!.health, 70);
});

Deno.test("a bounty factor multiplies the bounty of defeated bandits", () => {
  const round = withTower(100, (f) => {
    f.bandits[0]!.health = 10;
    f.waves[0]![0]!.count = 1;
    f.towers[0]!.effect.bountyFactor = 2;
  });
  apply(round, { kind: "startWave" });
  finishWave(round);
  assertEquals(round.cash, 50 + 16);
});

Deno.test("a lasso with several targets catches the ones furthest along the trail", () => {
  const round = newRound((f) => {
    f.towers[0]!.effect = { kind: "slow", factor: 0.5, duration: 9, targets: 2 };
    f.towers[0]!.cooldown = 100;
    f.waves[0]![0] = { bandit: "bandit", count: 3, interval: 0.5, delay: 0 };
  });
  apply(round, { kind: "startWave" });
  run(round, 5);
  apply(round, { kind: "build", spot: "a", tower: "gunslinger" });
  run(round, 0.3);
  assertEquals(round.bandits.map((b) => b.slowFactor), [0.5, 0.5, 1]);
});
