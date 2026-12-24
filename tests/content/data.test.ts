import { assert, assertEquals } from "@std/assert";
import { files } from "../../src/data.ts";
import { linesOf, type TowerType, validateContent } from "../../src/sim/content.ts";
import { type Stats, statsAt } from "../../src/sim/levels.ts";
import { familyOf, shippedContent } from "./play.ts";

Deno.test("the shipped game data is valid", () => {
  const result = validateContent(files);
  assertEquals("errors" in result ? result.errors : [], []);
});

Deno.test("a trail has 15 stops with battles of 8 waves, or 15 with a boss (008)", () => {
  const { stops, waves } = shippedContent().run;
  assertEquals(stops.length, 15);
  assertEquals(waves, { skirmish: [8, 8], wanted: [15, 15], hideout: 15 });
});

const { towers, bandits } = shippedContent();
const all = towers.flatMap(familyOf);
const tower = (id: string) => all.find((t) => t.id === id)!;
const bandit = (id: string) => bandits.find((b) => b.id === id)!;
/** The damage of one shot at a single bandit. */
const hit = ({ effect }: TowerType) => effect.kind === "slow" ? 0 : effect.amount;
const targets = ({ effect }: TowerType) => effect.kind === "blast" ? 1 : effect.targets ?? 1;

Deno.test("two towers can be built: one shoots, one has a small blast (FR-007 of 003)", () => {
  assertEquals(towers.map((t) => [t.id, t.effect.kind]), [
    ["gunslinger", "damage"],
    ["dynamiter", "blast"],
  ]);
  const radii = all.flatMap((t) => t.effect.kind === "blast" ? [t.effect.radius] : []);
  assert(radii.some((radius) => radius > 1.4 * radii[0]!));
  assertEquals(bandits.filter((b) => !b.boss).length, 6);
});

Deno.test("the towers grow as specified (US2 of 003)", () => {
  const lines = towers.flatMap(linesOf).map((line) => line.map((t) => t.id).join(" > "));
  assertEquals(lines, [
    "gunslinger > marksman > buffalo-hunter",
    "gunslinger > marksman > bounty-hunter",
    "gunslinger > shotgun-pete > double-barrel",
    "gunslinger > shotgun-pete > fan-shooter",
    "gunslinger > lasso > rodeo-star",
    "gunslinger > lasso > iron-grip",
    "dynamiter > powder-keg > fire-wagon",
    "dynamiter > nitro > tunnel-blaster",
  ]);
});

Deno.test("the gunslinger is the cheaper of the two base towers (FR-013 of 001)", () => {
  assert(tower("gunslinger").price < tower("dynamiter").price);
  assert(tower("gunslinger").cooldown < tower("dynamiter").cooldown);
});

Deno.test("the marksman and his followers reach furthest and hit hard (FR-015 of 001)", () => {
  const snipers = familyOf(tower("marksman"));
  const others = all.filter((t) => !snipers.includes(t));
  const range = Math.min(...snipers.map((t) => t.range));
  assert(others.every((t) => t.range < range));
  assert(hit(tower("marksman")) > hit(tower("gunslinger")));
  assert(tower("marksman").cooldown > tower("gunslinger").cooldown);
  assertEquals(hit(tower("buffalo-hunter")), Math.max(...all.map(hit)));
});

Deno.test("Shotgun Pete hits several bandits at short range (FR-023 of 003)", () => {
  for (const type of familyOf(tower("shotgun-pete"))) {
    assert(targets(type) > 1, type.id);
    assert(type.range < tower("gunslinger").range, type.id);
  }
  assert(targets(tower("double-barrel")) > targets(tower("shotgun-pete")));
  for (const id of ["shotgun-pete", "double-barrel"]) {
    const { effect } = tower(id);
    assert(effect.kind === "damage" && effect.cone !== undefined && effect.cone <= 90, id);
  }
  assert(tower("fan-shooter").cooldown < tower("shotgun-pete").cooldown);
});

Deno.test("the lasso cowboy only slows (FR-016 of 001)", () => {
  for (const type of familyOf(tower("lasso"))) assertEquals(type.effect.kind, "slow");
});

Deno.test("riders are fast and weak, brutes slow and tough (FR-007)", () => {
  assert(bandit("rider").speed > bandit("bandit").speed);
  assert(bandit("rider").health < bandit("bandit").health);
  assert(bandit("brute").speed < bandit("bandit").speed);
  assert(bandit("brute").health > bandit("bandit").health);
});

Deno.test("every bandit type belongs to a gang", () => {
  const groups = shippedContent().gangs.flatMap((gang) => [
    ...gang.waves.flat(),
    ...gang.wanted ?? [],
  ]);
  const all = [...groups, ...shippedContent().run.minibosses];
  assertEquals(new Set(all.map((entry) => entry.bandit)).size, bandits.length);
});

Deno.test("training makes every tower better, and level 3 costs more than level 2 (007)", () => {
  const content = shippedContent();
  for (const type of all) {
    const [first, second, third] = [1, 2, 3].map((level) => statsAt(content, type, level));
    const power = ({ effect }: Stats) => effect.kind === "slow" ? effect.duration : effect.amount;
    assert(power(first!) < power(second!) && power(second!) < power(third!), type.name);
    assert(first!.range < second!.range && second!.range < third!.range, type.name);
    assert(type.training[0] < type.training[1], type.name);
  }
});

Deno.test("there are at least six events, each with a real choice (FR-010 of 008)", () => {
  const { events } = shippedContent();
  assert(events.length >= 6);
  for (const { name, choices } of events) {
    const isNothing = (choice: typeof choices[number]) =>
      !choice.gold && !choice.nuggets && !choice.gains && !choice.bet;
    assert(choices.filter((choice) => !isNothing(choice)).length >= 2, name);
  }
});
