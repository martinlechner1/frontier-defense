import { assertEquals } from "@std/assert";
import { apply, type Round } from "../../src/sim/round.ts";
import { finishWave, newRound, run } from "./fixtures.ts";

const upgrade = (round: Round, tower: string) =>
  apply(round, { kind: "upgrade", spot: "a", tower });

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

Deno.test("an upgrade costs its price and turns the tower into the new type on its spot", () => {
  const round = withTower();
  assertEquals(upgrade(round, "marksman"), { ok: true });
  const [tower] = round.towers;
  assertEquals([round.towers.length, tower!.spot.id, tower!.type.id], [1, "a", "marksman"]);
  assertEquals([tower!.level, round.cash, tower!.paid], [1, 1000 - 50 - 45, 95]);
});

Deno.test("each type offers its own upgrades", () => {
  const round = withTower();
  assertEquals(upgrade(round, "pete"), { ok: true });
  assertEquals(upgrade(round, "double"), { ok: true });
  const tower = round.towers[0]!;
  assertEquals([tower.type.id, tower.level, round.cash], ["double", 1, 1000 - 50 - 40 - 70]);
});

Deno.test("upgrades that are not possible change nothing", () => {
  const round = withTower(100);
  const missing = apply(round, { kind: "upgrade", spot: "b", tower: "pete" });
  assertEquals(missing, { ok: false, reason: "no tower here" });
  const unknown = { ok: false, reason: "the tower cannot become this" } as const;
  // Not the type itself, no step skipped and nothing unknown.
  for (const id of ["gunslinger", "fan", "wizard"]) assertEquals(upgrade(round, id), unknown);
  upgrade(round, "pete");
  assertEquals(upgrade(round, "marksman"), unknown);
  assertEquals(upgrade(round, "fan"), { ok: false, reason: "not enough cash" });
  assertEquals([round.towers[0]!.type.id, round.cash], ["pete", 10]);
});

Deno.test("only the base towers can be built", () => {
  const round = newRound((f) => f.round.cash = 1000);
  const result = apply(round, { kind: "build", spot: "a", tower: "marksman" });
  assertEquals([result, round.cash], [{ ok: false, reason: "unknown tower" }, 1000]);
});

Deno.test("a locked upgrade is rejected and costs nothing (US2 of 003)", () => {
  const round = newRound((f) => f.round.cash = 1000, ["gunslinger", "pete"]);
  apply(round, { kind: "build", spot: "a", tower: "gunslinger" });
  assertEquals(upgrade(round, "marksman"), { ok: false, reason: "the upgrade is locked" });
  assertEquals([round.towers[0]!.type.id, round.cash], ["gunslinger", 950]);
  assertEquals(upgrade(round, "pete"), { ok: true });
});

Deno.test("a type without upgrades is final", () => {
  const round = withTower();
  upgrade(round, "marksman");
  assertEquals(upgrade(round, "marksman").ok, false);
  assertEquals(round.towers[0]!.type.id, "marksman");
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
  upgrade(round, "pete");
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
