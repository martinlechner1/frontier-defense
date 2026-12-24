import { assert, assertEquals } from "@std/assert";
import type { GameMap } from "../../src/sim/content.ts";
import { familyOf, reach, shippedContent, stretches } from "./play.ts";

const { maps, towers } = shippedContent();
const RANGE = towers.find((tower) => tower.id === "gunslinger")!.range;
const RANGES = towers.flatMap(familyOf).map((tower) => tower.range);

Deno.test("there are at least eight battle maps, each with its own scenery (FR-015 of 003)", () => {
  assert(maps.length >= 8);
  assertEquals(new Set(maps.map(({ look }) => look.scenery)).size, maps.length);
});

for (const map of maps) testMap(map);

Deno.test("on one map the trail crosses itself, with spots that reach both ways (FR-028 of 003)", () => {
  const crossings = maps.flatMap((map) => {
    const { trail } = map;
    return trail.slice(1).flatMap((to, i) =>
      trail.slice(i + 3).flatMap((end, j) => {
        const at = crossingOf(trail[i]!, to, trail[i + j + 2]!, end);
        return at ? [{ map, at }] : [];
      })
    );
  });
  assert(crossings.length > 0);
  for (const { map, at } of crossings) {
    const near = map.spots.filter((spot) => Math.hypot(spot.x - at.x, spot.y - at.y) <= 2.2);
    assert(near.length >= 3, `${map.id}: ${near.length} spots at the crossing`);
  }
});

/** Where two straight pieces of a trail cross. All pieces run along the axes. */
function crossingOf(a: number[], b: number[], c: number[], d: number[]) {
  const isBetween = (value: number, from: number, to: number) =>
    Math.min(from, to) < value && value < Math.max(from, to);
  if ((a[1] === b[1]) === (c[1] === d[1])) return undefined;
  const [level, upright] = a[1] === b[1] ? [[a, b], [c, d]] : [[c, d], [a, b]];
  const [x, y] = [upright![0]![0]!, level![0]![1]!];
  return isBetween(x, level![0]![0]!, level![1]![0]!) &&
      isBetween(y, upright![0]![1]!, upright![1]![1]!)
    ? { x, y }
    : undefined;
}

function testMap(map: GameMap) {
  const longPass = map.spots.filter((spot) => Math.max(...stretches(map, spot, RANGE)) >= 6.5);
  const twoPass = map.spots.filter((spot) =>
    stretches(map, spot, RANGE).filter((length) => length >= 2.5).length === 2
  );
  const ordinary = map.spots.filter((spot) => reach(map, spot, RANGE) <= 4.5);

  Deno.test(`${map.id}: there are long-pass, two-pass and ordinary spots (FR-001 of 005)`, () => {
    const counts = `${longPass.length} long, ${twoPass.length} two, ${ordinary.length} ordinary`;
    assert(longPass.length >= 2 && twoPass.length >= 3 && ordinary.length >= 4, counts);
  });

  Deno.test(`${map.id}: the best spot covers at least twice as much as the worst (FR-002 of 005)`, () => {
    const all = map.spots.map((spot) => reach(map, spot, RANGE));
    assert(Math.max(...all) >= 2 * Math.min(...all), `${all}`);
  });

  Deno.test(`${map.id}: every tower reaches both passes from a two-pass spot (FR-003 of 005)`, () => {
    for (const spot of twoPass) {
      for (const range of RANGES) {
        // A long range can join the two passes into one stretch.
        const found = stretches(map, spot, range);
        const isEnough = found.filter((length) => length >= 2.5).length === 2 ||
          Math.max(...found) >= 5;
        assert(isEnough, `${spot.id} with range ${range}: ${found}`);
      }
    }
  });

  Deno.test(`${map.id}: a long pass is better than every ordinary spot (FR-003 of 005)`, () => {
    for (const range of RANGES) {
      const worst = Math.min(...longPass.map((spot) => reach(map, spot, range)));
      const best = Math.max(...ordinary.map((spot) => reach(map, spot, range)));
      assert(worst > best, `with range ${range}: ${worst} against ${best}`);
    }
  });
}
