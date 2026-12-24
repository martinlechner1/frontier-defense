import { assertEquals } from "@std/assert";
import { apply } from "../../src/sim/round.ts";
import { newRound, run } from "./fixtures.ts";

const build = { kind: "build", spot: "a", tower: "gunslinger" } as const;
const sell = { kind: "sell", spot: "a" } as const;

Deno.test("selling refunds the share of the price and frees the spot", () => {
  const round = newRound();
  apply(round, build);
  assertEquals(apply(round, sell), { ok: true });
  assertEquals([round.cash, round.towers.length], [50 + 35, 0]);
  assertEquals(apply(round, build), { ok: true });
});

Deno.test("the refund includes upgrades and is rounded down", () => {
  const round = newRound((f) => {
    f.round.cash = 1000;
    f.towers[0]!.upgrades![0]!.price = 41;
  });
  apply(round, build);
  apply(round, { kind: "upgrade", spot: "a", tower: "pete" });
  apply(round, sell);
  assertEquals(round.cash, 1000 - 91 + 63);
});

Deno.test("an empty or unknown spot cannot be sold", () => {
  const round = newRound();
  assertEquals(apply(round, sell), { ok: false, reason: "no tower here" });
  assertEquals(apply(round, { kind: "sell", spot: "x" }), { ok: false, reason: "no tower here" });
  assertEquals(round.cash, 100);
});

Deno.test("a shot in the air still takes effect after its tower was sold", () => {
  const round = newRound((f) => f.towers[0]!.flightTime = 0.5);
  apply(round, build);
  apply(round, { kind: "startWave" });
  while (round.shots.length === 0) run(round, 1 / 60);
  apply(round, sell);
  run(round, 0.6);
  assertEquals(round.bandits[0]!.health, 20);
});
