import { assertEquals } from "@std/assert";
import { linesOf, STOPS, type TowerType } from "../../../src/sim/content.ts";
import { type Stop, wavesOf } from "../../../src/sim/overworld.ts";
import type { Battle, Command } from "../../../src/sim/round.ts";
import { bestSpots, playBattle, shippedContent } from "../play.ts";

const content = shippedContent();
const { run, gangs, maps } = content;

/** The last battle with a full vault and everything unlocked, which is better than in any run. */
function hideout(map: string): Battle {
  const column = STOPS - 1;
  const gang = gangs.find((gang) => gang.from === STOPS)!;
  const battle = { gang: gang.id, map, waves: run.waves.hideout };
  const stop: Stop = {
    id: 0,
    column,
    row: 0,
    kind: "hideout",
    next: [],
    offers: [],
    luck: 0,
    battle,
  };
  return {
    map: maps.find((m) => m.id === map)!,
    waves: wavesOf(content, stop),
    cash: run.stops[column]!.cash,
    vault: run.vault,
    refundShare: run.refundShare,
    bountyLoss: run.stops[column]!.bountyLoss,
    interest: run.interest,
    unlocked: content.towers.flatMap(linesOf).flat().map((type) => type.id),
    buffs: [],
  };
}

/**
 * Tests every line of the tree that goes through the given tower. Each file of this folder covers one
 * part of the tree, so that they run at the same time. Not a proof, as not every order can be tried. See
 * research.md of 001, section 11.
 */
export function testLinesThrough(id: string) {
  const lines = content.towers.flatMap(linesOf).filter((line) => line.some((t) => t.id === id));
  if (lines.length === 0) throw new Error(`there is no tower "${id}"`);
  lines.forEach(testLine);
}

/** Tests both base towers without any change of type, only trained. */
export const testBaseTowers = () => content.towers.forEach((base) => testLine([base]));

function testLine(line: TowerType[]) {
  const [base, ...upgrades] = line;
  const last = line.at(-1)!;
  Deno.test(`only towers on the way to "${last.id}" lose at the hideout (SC-004 of 001)`, () => {
    for (const map of maps) {
      const battle = hideout(map.id);
      const alongTheTrail = map.spots.map((spot) => spot.id);
      for (const spots of [bestSpots(map, last.range), alongTheTrail]) {
        const build = (spot: string): Command => ({ kind: "build", spot, tower: base!.id });
        const improve = (spot: string): Command[] =>
          upgrades.map((type) => ({ kind: "upgrade", spot, tower: type.id }));
        const train = (
          spot: string,
        ): Command[] => [{ kind: "train", spot }, { kind: "train", spot }];
        // Builds some towers first, improves them, and then goes on one by one. Trains each tower at
        // once or all of them in the end.
        for (const first of [0, 3, 5, spots.length]) {
          for (const trainsAtOnce of [true, false]) {
            const finish = (spot: string) => [...improve(spot), ...trainsAtOnce ? train(spot) : []];
            const order = [
              ...spots.slice(0, first).map(build),
              ...spots.slice(0, first).flatMap(finish),
              ...spots.slice(first).flatMap((spot) => [build(spot), ...finish(spot)]),
              ...trainsAtOnce ? [] : spots.flatMap(train),
            ];
            const { phase } = playBattle(content, battle, order);
            assertEquals(phase, "lost", `${map.id}, ${first} first, ${trainsAtOnce}: ${spots}`);
          }
        }
      }
    }
  });
}
