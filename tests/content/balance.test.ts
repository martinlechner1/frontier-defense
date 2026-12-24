import { assert, assertEquals } from "@std/assert";
import { type Command, type Round, STEPS_PER_SECOND } from "../../src/sim/round.ts";
import { income, play, reach, shippedContent } from "./play.ts";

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
  "6 gunslingers, 2 dynamiters, 2 sharpshooters, 1 lasso": orders(
    `gunslinger first-bend, gunslinger stables, dynamiter old-mill, sharpshooter saloon,
    upgrade old-mill, sharpshooter west-gate, powder-keg old-mill, gunslinger cactus-rock,
    gunslinger sheriff, upgrade cactus-rock, marksman cactus-rock, upgrade saloon,
    dynamiter north-ridge, lasso south-ridge, gunslinger main-street, gunslinger dry-well,
    buffalo-hunter saloon, upgrade north-ridge, powder-keg north-ridge, upgrade west-gate`,
  ),
  "6 sharpshooters, 3 gunslingers, 2 dynamiters": orders(
    `gunslinger stables, gunslinger saloon, dynamiter first-bend, upgrade first-bend,
    sharpshooter north-ridge, dynamiter old-mill, nitro first-bend, sharpshooter west-gate,
    upgrade saloon, fan-shooter saloon, sharpshooter sheriff, sharpshooter dry-well,
    sharpshooter cactus-rock, upgrade north-ridge, sharpshooter main-street,
    gunslinger south-ridge, bounty-hunter north-ridge, upgrade south-ridge`,
  ),
  "3 lassos, 3 dynamiters, 2 gunslingers, 1 sharpshooter": orders(
    `gunslinger stables, gunslinger first-bend, sharpshooter saloon, lasso old-mill,
    upgrade first-bend, fan-shooter first-bend, lasso west-gate, upgrade west-gate,
    dynamiter sheriff, iron-grip west-gate, upgrade stables, marksman stables,
    upgrade sheriff, nitro sheriff, upgrade old-mill, rodeo-star old-mill, lasso north-ridge,
    upgrade north-ridge, rodeo-star north-ridge, upgrade saloon, bounty-hunter saloon,
    dynamiter cactus-rock, dynamiter dry-well`,
  ),
};

/** Win both when spending at once and when holding cash back until wave 9 has ended. */
const SAVING = [
  {
    name: "4 gunslingers, 2 dynamiters, 1 sharpshooter",
    amount: 400,
    order: orders(
      `gunslinger first-bend, gunslinger stables, dynamiter sheriff, upgrade stables,
    marksman stables, upgrade first-bend, marksman first-bend, upgrade sheriff,
    powder-keg sheriff, dynamiter old-mill, upgrade old-mill, powder-keg old-mill,
    sharpshooter saloon, gunslinger cactus-rock, upgrade cactus-rock, marksman cactus-rock,
    upgrade saloon, gunslinger west-gate, bounty-hunter saloon, upgrade west-gate,
    marksman west-gate`,
    ),
  },
  {
    name: "3 sharpshooters, 3 dynamiters, 2 gunslingers",
    amount: 400,
    order: orders(
      `gunslinger first-bend, gunslinger stables, sharpshooter saloon, upgrade stables,
    marksman stables, upgrade saloon, bounty-hunter saloon, dynamiter old-mill,
    upgrade first-bend, marksman first-bend, dynamiter north-ridge, upgrade north-ridge,
    nitro north-ridge, upgrade old-mill, sharpshooter sheriff, dynamiter cactus-rock,
    sharpshooter main-street, powder-keg old-mill, upgrade main-street`,
    ),
  },
];

/** Savers hold cash back until this wave has ended, and spend it before the last one. */
const UNTIL = 9;

Deno.test("SC-002 of 001: a round in which nothing is built is lost before wave 10", () => {
  const round = play([]);
  assertEquals(round.phase, "lost");
  assert(round.wave < 10, `lost in wave ${round.wave}`);
});

for (const [name, order] of Object.entries(WINNING)) {
  Deno.test(`SC-001, SC-004, SC-005: ${name} win, with little cash left and in good time`, () => {
    let share = 1;
    const round = play(order, {
      beforeWave: (round) => share = round.cash / income(round),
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

  Deno.test(`SC-001 of 005: ${name} lose on the weakest spots`, () => {
    const { map, towers } = content;
    const range = towers.find((tower) => tower.id === "gunslinger")!.range;
    const weakest = map.spots.toSorted((a, b) => reach(map, a, range) - reach(map, b, range));
    const used = order.flatMap((command) => command.kind === "build" ? [command.spot] : []);
    const moved = order.map((command) =>
      command.kind === "startWave"
        ? command
        : { ...command, spot: weakest[used.indexOf(command.spot)]!.id }
    );
    assertEquals(play(moved).phase, "lost");
  });
}

for (const { name, amount, order } of SAVING) {
  Deno.test(`SC-001 to SC-003 of 004: ${name} win, and saving earns at least 10 percent more`, () => {
    const spender = play(order);
    const saver = play(order, { save: { amount, until: UNTIL } });
    assertEquals([spender.phase, saver.phase], ["won", "won"]);
    const towers = (round: Round) =>
      round.towers.map((t) => `${t.spot.id} ${t.type.id} ${t.specialisation?.id ?? t.level}`)
        .sort();
    assertEquals(towers(saver), towers(spender));
    const factor = income(saver) / income(spender);
    assert(factor >= 1.1, `the saver received ${factor} times as much`);
  });

  Deno.test(`SC-004 of 004: ${name} lose with only two towers until wave 6`, () => {
    const two = order.filter((command) => command.kind === "build").slice(0, 2);
    const round = play(two);
    assertEquals(round.phase, "lost");
    assert(round.wave < 6, `lost in wave ${round.wave}`);
  });
}

Deno.test("SC-002: every specialisation is part of a winning combination", () => {
  const used = Object.values(WINNING).flat().flatMap((command) =>
    command.kind === "upgrade" && command.specialisation ? [command.specialisation] : []
  );
  assertEquals([...new Set(used)].sort(), SPECIALISATIONS.toSorted());
});
