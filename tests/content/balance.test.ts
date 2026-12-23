import { assert, assertEquals } from "@std/assert";
import { STEPS_PER_SECOND } from "../../src/sim/round.ts";
import { bestSpots, type Order, play, shippedContent } from "./play.ts";

/** Reads "gunslinger west-gate, dynamiter stables" as a list of orders. */
const orders = (text: string): Order[] =>
  text.split(",").map((order) => {
    const [tower, spot] = order.trim().split(" ");
    return { tower: tower!, spot: spot! };
  });

const WINNING = {
  "gunslingers, dynamite and a lasso": orders(
    `gunslinger west-gate, gunslinger saloon, gunslinger old-mill, dynamiter dry-well,
    dynamiter south-ridge, gunslinger main-street, dynamiter north-ridge, lasso cactus-rock,
    gunslinger sheriff, dynamiter first-bend, dynamiter stables`,
  ),
  "mostly gunslingers with a sharpshooter": orders(
    `gunslinger west-gate, gunslinger saloon, gunslinger main-street, gunslinger dry-well,
    gunslinger north-ridge, gunslinger old-mill, dynamiter south-ridge, sharpshooter first-bend,
    gunslinger cactus-rock, gunslinger sheriff, dynamiter stables`,
  ),
};

Deno.test("SC-002: a round in which nothing is built is lost before wave 10", () => {
  const round = play([]);
  assertEquals(round.phase, "lost");
  assert(round.wave < 10, `lost in wave ${round.wave}`);
});

for (const [name, order] of Object.entries(WINNING)) {
  Deno.test(`SC-003: ${name} win`, () => {
    assertEquals(play(order).phase, "won");
  });

  // Building and looking around take the rest of the 10 to 15 minutes.
  Deno.test(`SC-001: with ${name}, the waves take 7.5 to 12 minutes`, () => {
    const minutes = play(order).step / STEPS_PER_SECOND / 60;
    assert(minutes >= 7.5 && minutes <= 12, `${minutes} minutes`);
  });
}

// Not a proof, as not every order can be tried. See research.md, section 11.
for (const { id, range } of shippedContent().towers) {
  Deno.test(`SC-004: only towers of the type "${id}" lose`, () => {
    const best = bestSpots(range);
    const alongTheTrail = shippedContent().map.spots.map((spot) => spot.id);
    for (const spots of [best, alongTheTrail, alongTheTrail.toReversed()]) {
      assertEquals(play(spots.map((spot) => ({ spot, tower: id }))).phase, "lost");
    }
  });
}
