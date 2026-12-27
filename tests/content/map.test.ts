import { assert, assertEquals } from "@std/assert";
import type { GameMap } from "../../src/sim/content.ts";
import { createTrail } from "../../src/sim/trail.ts";
import { familyOf, reach, shippedContent, stretches } from "./play.ts";

const { maps, towers } = shippedContent();
const RANGE = towers.find((tower) => tower.id === "gunslinger")!.range;
const RANGES = towers.flatMap(familyOf).map((tower) => tower.range);

Deno.test("there are thirteen battle maps, each with its own scenery (FR-001 of 012)", () => {
  assertEquals(maps.length, 13);
  assertEquals(new Set(maps.map(({ look }) => look.scenery)).size, maps.length);
});

Deno.test("each new map asks for a different way of building (User Story 1 of 012)", () => {
  const find = (id: string) => maps.find((map) => map.id === id)!;
  const others = (id: string) => maps.filter((map) => map.id !== id);
  const lengthOf = (map: GameMap) => createTrail(map.trail).length;
  const best = (map: GameMap) =>
    map.spots.map((spot) => reach(map, spot, RANGE)).sort((a, b) => b - a);
  const bayou = find("bayou");
  assert(others("bayou").every(({ spots }) => spots.length > bayou.spots.length));
  const street = find("main-street");
  assert(others("main-street").every((map) => lengthOf(map) > lengthOf(street) + 3));
  const [, second] = best(find("cattle-ranch"));
  assert(second! > 12 && others("cattle-ranch").every((map) => best(map)[1]! < 12));
  const pass = find("frozen-pass");
  assertEquals(kindsOf(pass).longPass.length, 0);
  assertEquals(kindsOf(pass).twoPass.length, 4);
});

Deno.test("Twin Forks has spots for one trail, for both, and for the shared end (FR-005 of 013)", () => {
  const forked = maps.filter((map) => map.secondTrail);
  assertEquals(forked.map(({ id }) => id), ["twin-forks"]);
  const [map] = forked;
  const first = map!.trail;
  const second = map!.secondTrail!;
  const meeting = first.findIndex((point) => second.some((other) => `${other}` === `${point}`));
  /** How much of a trail a spot reaches before both meet, and after that. */
  const seen = map!.spots.map((spot) => {
    const along = (points: [number, number][]) =>
      stretches(map!, spot, RANGE, points).reduce((sum, length) => sum + length, 0);
    return {
      upper: along(first.slice(0, meeting + 1)),
      lower: along(second.slice(0, meeting + 1)),
      end: along(first.slice(meeting)),
    };
  });
  assert(seen.filter(({ upper, lower }) => upper > 2 && lower > 2).length >= 3, "both");
  assert(seen.filter(({ upper, lower }) => upper > 5 && lower === 0).length >= 2, "only upper");
  assert(seen.filter(({ upper, lower }) => lower > 5 && upper === 0).length >= 2, "only lower");
  assert(seen.filter(({ upper, lower, end }) => end > 5 && upper + lower === 0).length >= 2, "end");
});

for (const map of maps) if (!map.secondTrail) testMap(map);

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

/** Where two straight pieces of a trail cross. */
function crossingOf(a: number[], b: number[], c: number[], d: number[]) {
  const [ax, ay, bx, by] = [a[0]!, a[1]!, b[0]! - a[0]!, b[1]! - a[1]!];
  const [cx, cy, dx, dy] = [c[0]!, c[1]!, d[0]! - c[0]!, d[1]! - c[1]!];
  const slope = bx * dy - by * dx;
  if (slope === 0) return undefined;
  const along = ((cx - ax) * dy - (cy - ay) * dx) / slope;
  const other = ((cx - ax) * by - (cy - ay) * bx) / slope;
  const isWithin = (part: number) => 0 < part && part < 1;
  return isWithin(along) && isWithin(other)
    ? { x: ax + along * bx, y: ay + along * by }
    : undefined;
}

function kindsOf(map: GameMap) {
  const longPass = map.spots.filter((spot) => Math.max(...stretches(map, spot, RANGE)) >= 6.5);
  const twoPass = map.spots.filter((spot) =>
    stretches(map, spot, RANGE).filter((length) => length >= 2.5).length >= 2
  );
  const ordinary = map.spots.filter((spot) => reach(map, spot, RANGE) <= 4.5);
  return { longPass, twoPass, ordinary };
}

function testMap(map: GameMap) {
  const { longPass, twoPass, ordinary } = kindsOf(map);

  Deno.test(`${map.id}: there are strong and ordinary spots (FR-002 of 012)`, () => {
    const strong = new Set([...longPass, ...twoPass]).size;
    assert(strong >= 4 && ordinary.length >= 3, `${strong} strong, ${ordinary.length} ordinary`);
  });

  Deno.test(`${map.id}: the best spot covers at least twice as much as the worst (FR-002 of 005)`, () => {
    const all = map.spots.map((spot) => reach(map, spot, RANGE));
    assert(Math.max(...all) >= 2 * Math.min(...all), `${all}`);
  });

  Deno.test(`${map.id}: every tower reaches both passes from a two-pass spot (FR-003 of 005)`, () => {
    for (const spot of twoPass) {
      for (const range of RANGES) {
        const found = stretches(map, spot, range);
        const total = found.reduce((sum, length) => sum + length, 0);
        // A long range can join the passes into one stretch.
        const isEnough = total >= 5 &&
          (found.filter((length) => length >= 2).length >= 2 || Math.max(...found) >= 5);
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
