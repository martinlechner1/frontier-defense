import { assertEquals } from "@std/assert";
import { apply, type Battle, createRound } from "../../src/sim/round.ts";
import { newRound, run } from "./fixtures.ts";

/** A gunslinger with range 2, 10 damage and one shot per second, who becomes a pete with 20 damage. */
function withBuffs(...buffs: Battle["buffs"]) {
  const { content, battle } = newRound((f) => {
    f.round.cash = 1000;
    f.bandits[0]!.health = 1000;
  });
  const round = createRound(content, { ...battle, buffs });
  apply(round, { kind: "build", spot: "a", tower: "gunslinger" });
  return round;
}
const buff = (id: string, tower = "gunslinger") => ({ tower, buff: id });

Deno.test("a buff changes damage, range or speed of its tower type (FR-017 of 008)", () => {
  const { stats } = withBuffs(buff("power"), buff("sights"), buff("hands")).towers[0]!;
  assertEquals(stats, { range: 2.4, cooldown: 0.5, effect: { kind: "damage", amount: 15 } });
});

Deno.test("several buffs of a type add up, also with training", () => {
  const round = withBuffs(buff("power"), buff("power"));
  assertEquals(round.towers[0]!.stats.effect, { kind: "damage", amount: 23 });
  apply(round, { kind: "train", spot: "a" });
  assertEquals(round.towers[0]!.stats.effect, { kind: "damage", amount: 34 });
});

Deno.test("a buff counts only for its own type", () => {
  const round = withBuffs(buff("power", "pete"));
  assertEquals(round.towers[0]!.stats.effect, { kind: "damage", amount: 10 });
  apply(round, { kind: "upgrade", spot: "a", tower: "pete" });
  assertEquals(round.towers[0]!.stats.effect, { kind: "damage", amount: 30 });
});

Deno.test("faster hands really shoot more often", () => {
  const shots = (...buffs: Battle["buffs"]) => {
    const round = withBuffs(...buffs);
    apply(round, { kind: "startWave" });
    return run(round, 7).filter((event) => event.kind === "shotFired").length;
  };
  const [slow, fast] = [shots(), shots(buff("hands"))];
  assertEquals(slow > 1 && fast >= 2 * slow - 1, true, `${slow} and ${fast} shots`);
});

Deno.test("a tower that slows holds bandits for longer", () => {
  const { content, battle } = newRound((f) => {
    f.towers[0]!.effect = { kind: "slow", factor: 0.5, duration: 2 };
  });
  const round = createRound(content, { ...battle, buffs: [buff("power")] });
  apply(round, { kind: "build", spot: "a", tower: "gunslinger" });
  assertEquals(round.towers[0]!.stats.effect, { kind: "slow", factor: 0.5, duration: 3 });
});
