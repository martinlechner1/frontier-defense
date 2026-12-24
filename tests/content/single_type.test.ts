import { assertEquals } from "@std/assert";
import type { Command } from "../../src/sim/round.ts";
import { bestSpots, play, shippedContent } from "./play.ts";

const content = shippedContent();
/** Savers hold cash back until this wave has ended, and spend it before the last one. */
const UNTIL = 9;

// Not a proof, as not every order can be tried. See research.md of 001, section 11.
for (const { id, range, specialisations } of content.towers) {
  Deno.test(`SC-004 of 001, SC-005 of 004: only towers of the type "${id}" lose, saving or not`, () => {
    const alongTheTrail = content.map.spots.map((spot) => spot.id);
    for (const spots of [bestSpots(range), alongTheTrail, alongTheTrail.toReversed()]) {
      for (const { id: specialisation } of specialisations) {
        const build = (spot: string): Command => ({ kind: "build", spot, tower: id });
        const improve = (spot: string): Command[] => [
          { kind: "upgrade", spot },
          { kind: "upgrade", spot, specialisation },
        ];
        // Builds some towers first, improves them, and then goes on one by one.
        for (const first of [0, 2, 3, 4, 5, spots.length]) {
          const order = [
            ...spots.slice(0, first).map(build),
            ...spots.slice(0, first).flatMap(improve),
            ...spots.slice(first).flatMap((spot) => [build(spot), ...improve(spot)]),
          ];
          for (const amount of [0, 300, 400]) {
            const { phase } = play(order, { save: { amount, until: UNTIL } });
            const plan = `${specialisation}, ${first} first, saving ${amount}: ${spots}`;
            assertEquals(phase, "lost", plan);
          }
        }
      }
    }
  });
}
