import { assertEquals } from "@std/assert";
import type { Effect } from "../../src/sim/content.ts";
import { compare, statsOf } from "../../src/web/stats.ts";

const shown = (effect: Effect, cooldown = 0.8) => statsOf({ range: 2.4, cooldown, effect });

Deno.test("a shooter shows damage, shots per second at 1x speed and range (FR-004 of 007)", () => {
  assertEquals(shown({ kind: "damage", amount: 10 }), [
    ["Damage", "10"],
    ["Shots/s", "2.5"],
    ["Range", "2.4"],
  ]);
});

Deno.test("special abilities are shown as well", () => {
  assertEquals(shown({ kind: "damage", amount: 22, targets: 3, bountyFactor: 2 }), [
    ["Damage", "22"],
    ["Shots/s", "2.5"],
    ["Range", "2.4"],
    ["Targets", "3"],
    ["Bounty", "×2"],
  ]);
});

Deno.test("a blast shows its size, its fire per second and that it ignores armour", () => {
  const fire = { amount: 12, interval: 0.5, duration: 3 };
  const effect: Effect = { kind: "blast", amount: 50, radius: 1.6, ignoresArmour: true, fire };
  assertEquals(shown(effect, 4), [
    ["Damage", "50"],
    ["Shots/s", "0.5"],
    ["Range", "2.4"],
    ["Blast", "1.6"],
    ["Fire/s", "48"],
    ["Armour", "ignored"],
  ]);
});

Deno.test("a lasso shows how much and how long it slows", () => {
  assertEquals(shown({ kind: "slow", factor: 0.35, duration: 2.4, targets: 4 }, 1), [
    ["Slows", "65%"],
    ["For", "1.2 s"],
    ["Shots/s", "2"],
    ["Range", "2.4"],
    ["Targets", "4"],
  ]);
});

Deno.test("only what changes is shown as before and after", () => {
  const before = { range: 2.4, cooldown: 1, effect: { kind: "damage", amount: 10 } } as const;
  const after = { range: 2.6, cooldown: 1, effect: { kind: "damage", amount: 14 } } as const;
  assertEquals(compare(before, after), [
    { name: "Damage", before: "10", now: "14" },
    { name: "Shots/s", now: "2" },
    { name: "Range", before: "2.4", now: "2.6" },
  ]);
  assertEquals(compare(undefined, after)[0], { name: "Damage", now: "14" });
});

Deno.test("a new or lost ability is shown as well", () => {
  const before = { range: 2, cooldown: 1, effect: { kind: "damage", amount: 10 } } as const;
  const slow = { kind: "slow", factor: 0.5, duration: 2 } as const;
  assertEquals(compare(before, { ...before, effect: slow }), [
    { name: "Slows", before: "–", now: "50%" },
    { name: "For", before: "–", now: "1 s" },
    { name: "Shots/s", now: "2" },
    { name: "Range", now: "2" },
    { name: "Damage", before: "10", now: "–" },
  ]);
});
