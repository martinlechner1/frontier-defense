import { assert, assertEquals } from "@std/assert";
import { type Command, type Round, STEPS_PER_SECOND } from "../../src/sim/round.ts";
import { bestSpots, play, shippedContent } from "./play.ts";

const content = shippedContent();
const SPECIALISATIONS = content.towers.flatMap((type) => type.specialisations.map((s) => s.id));

/** Reads "gunslinger saloon, upgrade saloon, marksman saloon" as a list of commands. */
const orders = (text: string): Command[] =>
  text.split(",").map((order) => {
    const [word, spot] = order.trim().split(/\s+/) as [string, string];
    if (word === "upgrade") return { kind: "upgrade", spot };
    if (SPECIALISATIONS.includes(word)) return { kind: "upgrade", spot, specialisation: word };
    return { kind: "build", spot, tower: word };
  });

const WINNING = {
  "4 dynamiters, 3 sharpshooters, 2 gunslingers, 2 lassos": orders(
    `gunslinger saloon, gunslinger west-gate, dynamiter dry-well, upgrade saloon,
    marksman saloon, dynamiter main-street, dynamiter old-mill, upgrade dry-well,
    dynamiter north-ridge, nitro dry-well, lasso cactus-rock, upgrade main-street,
    nitro main-street, upgrade west-gate, marksman west-gate, upgrade old-mill, nitro old-mill,
    upgrade north-ridge, sharpshooter south-ridge, nitro north-ridge, upgrade cactus-rock,
    iron-grip cactus-rock, upgrade south-ridge, bounty-hunter south-ridge,
    sharpshooter first-bend, upgrade first-bend, bounty-hunter first-bend, lasso sheriff,
    sharpshooter stables, upgrade sheriff, iron-grip sheriff, upgrade stables,
    bounty-hunter stables`,
  ),
  "8 gunslingers, 1 dynamiter, 1 lasso, 1 sharpshooter": orders(
    `gunslinger west-gate, gunslinger saloon, gunslinger main-street, gunslinger dry-well,
    upgrade saloon, marksman saloon, upgrade main-street, marksman main-street,
    dynamiter north-ridge, gunslinger south-ridge, lasso sheriff, upgrade west-gate,
    marksman west-gate, gunslinger old-mill, gunslinger cactus-rock, upgrade north-ridge,
    gunslinger stables, sharpshooter first-bend, powder-keg north-ridge, upgrade first-bend,
    buffalo-hunter first-bend, upgrade dry-well, marksman dry-well, upgrade south-ridge,
    marksman south-ridge, upgrade old-mill, fan-shooter old-mill, upgrade cactus-rock,
    marksman cactus-rock, upgrade sheriff, rodeo-star sheriff, upgrade stables,
    marksman stables`,
  ),
  "7 dynamiters, 3 gunslingers, 1 sharpshooter": orders(
    `gunslinger west-gate, gunslinger main-street, dynamiter saloon, upgrade main-street,
    marksman main-street, gunslinger dry-well, upgrade dry-well, dynamiter north-ridge,
    fan-shooter dry-well, upgrade saloon, dynamiter old-mill, nitro saloon,
    upgrade north-ridge, dynamiter stables, nitro north-ridge, dynamiter south-ridge,
    dynamiter first-bend, dynamiter cactus-rock, upgrade old-mill, sharpshooter sheriff,
    nitro old-mill, upgrade sheriff, bounty-hunter sheriff, upgrade cactus-rock,
    nitro cactus-rock, upgrade stables, powder-keg stables, upgrade first-bend,
    nitro first-bend, upgrade west-gate, marksman west-gate, upgrade south-ridge,
    nitro south-ridge`,
  ),
};

Deno.test("SC-002 of 001: a round in which nothing is built is lost before wave 10", () => {
  const round = play([]);
  assertEquals(round.phase, "lost");
  assert(round.wave < 10, `lost in wave ${round.wave}`);
});

for (const [name, order] of Object.entries(WINNING)) {
  Deno.test(`SC-001, SC-004, SC-005: ${name} win, with little cash left and in good time`, () => {
    let share = 1;
    const round = play(order, content, (round: Round) => {
      const spent = round.towers.reduce((sum, tower) => sum + tower.paid, 0);
      share = round.cash / (round.cash + spent);
    });
    assertEquals(round.phase, "won");
    assert(share <= 0.2, `${share} of all cash is unspent before the last wave`);
    // Building and looking around take the rest of the 10 to 15 minutes.
    const minutes = round.step / STEPS_PER_SECOND / 60;
    assert(minutes >= 7.5 && minutes <= 12, `${minutes} minutes`);
  });

  Deno.test(`SC-003: ${name} lose without upgrades`, () => {
    assertEquals(play(order.filter((command) => command.kind === "build")).phase, "lost");
  });
}

Deno.test("SC-002: every specialisation is part of a winning combination", () => {
  const used = Object.values(WINNING).flat().flatMap((command) =>
    command.kind === "upgrade" && command.specialisation ? [command.specialisation] : []
  );
  assertEquals([...new Set(used)].sort(), SPECIALISATIONS.toSorted());
});

// Not a proof, as not every order can be tried. See research.md of 001, section 11.
for (const { id, range, specialisations } of content.towers) {
  Deno.test(`SC-004 of 001: only towers of the type "${id}" lose, even fully upgraded`, () => {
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
          assertEquals(play(order).phase, "lost", `${specialisation}, ${first} first: ${spots}`);
        }
      }
    }
  });
}
