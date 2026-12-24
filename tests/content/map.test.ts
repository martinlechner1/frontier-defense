import { assert, assertEquals } from "@std/assert";
import type { GameMap } from "../../src/sim/content.ts";
import { familyOf, reach, shippedContent, stretches } from "./play.ts";

const { maps, towers } = shippedContent();
const RANGE = towers.find((tower) => tower.id === "gunslinger")!.range;
const RANGES = towers.flatMap(familyOf).map((tower) => tower.range);

Deno.test("there are at least seven battle maps, each with its own scenery (FR-015 of 003)", () => {
  assert(maps.length >= 7);
  assertEquals(new Set(maps.map(({ look }) => look.scenery)).size, maps.length);
});

for (const map of maps) testMap(map);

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
