import { assertAlmostEquals, assertEquals } from "@std/assert";
import { createTrail, positionAt } from "../../src/sim/trail.ts";

const trail = createTrail([[0, 2], [6, 2], [6, 6], [15, 6]]);

Deno.test("the trail length is the sum of its sections", () => {
  assertEquals(trail.length, 6 + 4 + 9);
});

Deno.test("distance 0 is the first point", () => {
  assertEquals(positionAt(trail, 0), { x: 0, y: 2 });
});

Deno.test("positions within a section lie between its points", () => {
  assertEquals(positionAt(trail, 2.5), { x: 2.5, y: 2 });
  assertEquals(positionAt(trail, 7), { x: 6, y: 3 });
});

Deno.test("a corner is reached exactly", () => {
  assertEquals(positionAt(trail, 6), { x: 6, y: 2 });
  assertEquals(positionAt(trail, 10), { x: 6, y: 6 });
});

Deno.test("distances beyond the end stay at the bank", () => {
  assertEquals(positionAt(trail, 19), { x: 15, y: 6 });
  assertEquals(positionAt(trail, 100), { x: 15, y: 6 });
});

Deno.test("diagonal sections use the real distance", () => {
  const diagonal = createTrail([[0, 0], [3, 4]]);
  assertEquals(diagonal.length, 5);
  const middle = positionAt(diagonal, 2.5);
  assertAlmostEquals(middle.x, 1.5);
  assertAlmostEquals(middle.y, 2);
});
