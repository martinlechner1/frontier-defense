import { assert, assertEquals } from "@std/assert";
import { files } from "../../src/data.ts";
import { validateContent } from "../../src/sim/content.ts";
import { shippedContent } from "./play.ts";

Deno.test("the shipped game data is valid", () => {
  const result = validateContent(files);
  assertEquals("errors" in result ? result.errors : [], []);
});

Deno.test("a round has 10 waves (FR-002)", () => {
  assertEquals((files.waves as unknown[]).length, 10);
});

const { towers, bandits } = shippedContent();
const tower = (id: string) => towers.find((t) => t.id === id)!;
const bandit = (id: string) => bandits.find((b) => b.id === id)!;
const hit = (id: string) => {
  const { effect } = tower(id);
  return effect.kind === "damage" ? effect.amount : 0;
};

Deno.test("there are four towers and three bandits (FR-007)", () => {
  assertEquals(towers.map((t) => t.id), ["gunslinger", "dynamiter", "sharpshooter", "lasso"]);
  assertEquals(bandits.map((b) => b.id), ["bandit", "rider", "brute"]);
});

Deno.test("the gunslinger is the cheapest tower (FR-013)", () => {
  assertEquals(Math.min(...towers.map((t) => t.price)), tower("gunslinger").price);
  assertEquals(towers.filter((t) => t.price === tower("gunslinger").price).length, 1);
});

Deno.test("the dynamite thrower hits groups and is slower than the gunslinger (FR-014)", () => {
  assertEquals(tower("dynamiter").effect.kind, "blast");
  assert(tower("dynamiter").cooldown > tower("gunslinger").cooldown);
});

Deno.test("the sharpshooter reaches furthest, hits hardest and is slow (FR-015)", () => {
  const others = towers.filter((t) => t.id !== "sharpshooter");
  assert(others.every((t) => t.range < tower("sharpshooter").range));
  assert(hit("sharpshooter") > hit("gunslinger"));
  assert(tower("sharpshooter").cooldown > tower("gunslinger").cooldown);
});

Deno.test("the lasso cowboy only slows (FR-016)", () => {
  assertEquals(tower("lasso").effect.kind, "slow");
});

Deno.test("riders are fast and weak, brutes slow and tough (FR-007)", () => {
  assert(bandit("rider").speed > bandit("bandit").speed);
  assert(bandit("rider").health < bandit("bandit").health);
  assert(bandit("brute").speed < bandit("bandit").speed);
  assert(bandit("brute").health > bandit("bandit").health);
});

Deno.test("every bandit type appears in the waves", () => {
  const used = new Set(shippedContent().waves.flat().map((group) => group.bandit));
  assertEquals([...used].sort(), ["bandit", "brute", "rider"]);
});
