import { assert, assertEquals } from "@std/assert";
import { linesOf, STOPS } from "../../src/sim/content.ts";
import { shippedContent } from "./play.ts";

const { bandits, gangs, run } = shippedContent();
const bandit = (id: string) => bandits.find((b) => b.id === id)!;
/** The first stop at which an outlaw can appear. */
const firstStopOf = (id: string) =>
  Math.min(
    ...gangs.filter((gang) => gang.waves.flat().some((group) => group.bandit === id))
      .map((gang) => gang.from),
  );

Deno.test("new outlaws appear gradually (FR-006 of 003)", () => {
  assertEquals(bandits.map((b) => [b.id, firstStopOf(b.id)]), [
    ["bandit", 1],
    ["rider", 1],
    ["brute", 1],
    ["armoured", 4],
    ["doctor", 4],
    ["stagecoach", 4],
    ["leader", 6],
  ]);
});

Deno.test("battles become harder with every stop (FR-006 of 003)", () => {
  // What a gang can take in total, on average over all gangs that can wait at a stop.
  const toughness = run.stops.map(({ strength }, i) => {
    const waiting = gangs.filter((gang) => gang.from <= i + 1 && i + 1 <= gang.to);
    const totals = waiting.map((gang) =>
      gang.waves.slice(0, run.waves.skirmish[1]).flat().reduce((sum, { bandit: id, count }) => {
        const { health, passengers } = bandit(id);
        const inside = passengers ? passengers.count * bandit(passengers.bandit).health : 0;
        return sum + count * strength * (health + inside);
      }, 0)
    );
    return totals.reduce((sum, total) => sum + total, 0) / totals.length;
  });
  assert(toughness.every((value, i) => i === 0 || value > toughness[i - 1]!), `${toughness}`);
});

Deno.test("only the gang at the hideout has the gang leader (US1 of 003)", () => {
  const led = gangs.filter((gang) => gang.waves.flat().some((group) => group.bandit === "leader"));
  assertEquals(led.map((gang) => [gang.from, gang.to]), [[STOPS, STOPS]]);
  assertEquals(gangs.filter((gang) => gang.to === STOPS), led);
});

Deno.test("the gang leader alone does not empty a full vault", () => {
  assert(bandit("leader").theft < run.vault);
  assert(bandit("leader").theft >= run.vault / 2);
});

Deno.test("a stagecoach steals at least as much as its passengers would", () => {
  const { passengers, theft } = bandit("stagecoach");
  assert(theft >= passengers!.count * bandit(passengers!.bandit).theft);
});

Deno.test("both base towers can be bought at the first stop, or several gunslingers", () => {
  const prices = shippedContent().towers.map((tower) => linesOf(tower)[0]![0]!.price);
  assert(run.stops[0]!.cash >= prices.reduce((sum, price) => sum + price, 0));
});

Deno.test("armour takes at most half of a gunslinger's shot, so that every path has an answer", () => {
  const { effect } = shippedContent().towers[0]!;
  assert(effect.kind === "damage");
  for (const { name, armour = 0, boss } of shippedContent().bandits) {
    if (!boss) assert(armour <= effect.amount / 2, name);
  }
});
