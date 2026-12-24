/** Draws one part of a run's luck anew and leaves everything else as it was. */

import { type Content, linesOf, STOPS } from "../../src/sim/content.ts";
import { createOverworld, type Offer, type Stop } from "../../src/sim/overworld.ts";
import { createRandom } from "./battles.ts";

/** "all" is a different overworld, to compare the parts with. */
export const LUCK = ["maps", "gangs", "offers", "dice", "all"] as const;
export type Luck = typeof LUCK[number];

export function redraw(content: Content, stops: Stop[], seed: number, luck?: Luck): Stop[] {
  if (!luck) return stops;
  const random = createRandom(seed + 77_777_777);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)]!;
  const shuffled = <T>(list: readonly T[]): T[] =>
    list.map((entry) => ({ entry, order: random() })).sort((a, b) => a.order - b.order)
      .map(({ entry }) => entry);
  if (luck === "all") return createOverworld(content, seed + 77_777_777);
  if (luck === "maps") {
    // The maps swap places, so that a row still has one map and the next row another one.
    const names = content.maps.map(({ id }) => id);
    const others = shuffled(names);
    return stops.map((stop) =>
      stop.battle
        ? { ...stop, battle: { ...stop.battle, map: others[names.indexOf(stop.battle.map)]! } }
        : stop
    );
  }
  if (luck === "gangs") {
    return stops.map((stop) => {
      if (!stop.battle || stop.column === STOPS - 1) return stop;
      const place = stop.column + 1;
      const { id } = pick(content.gangs.filter(({ from, to }) => from <= place && place <= to));
      return { ...stop, battle: { ...stop.battle, gang: id } };
    });
  }
  if (luck === "dice") {
    const events = content.events.map(({ id }) => id);
    const others = shuffled(events);
    return stops.map((stop) => ({
      ...stop,
      luck: random(),
      ...(stop.event && { event: others[events.indexOf(stop.event)]! }),
    }));
  }
  const lines = content.towers.flatMap(linesOf).map((line) => line.slice(1).map(({ id }) => id));
  return stops.map((stop) => {
    const drawn = shuffled(lines);
    const offers = stop.offers.map((offer): Offer => {
      if (offer.kind === "buff") return { ...offer, buff: pick(content.run.buffs).id };
      if (offer.kind === "bonus") return { ...offer, bonus: pick(content.run.bonuses).id };
      if (offer.kind !== "line") return offer;
      const first = drawn.shift()!;
      // Two options never start with the same upgrade.
      drawn.splice(0, drawn.length, ...drawn.filter(([start]) => start !== first[0]));
      return { kind: "line", towers: first };
    });
    return { ...stop, offers };
  });
}
