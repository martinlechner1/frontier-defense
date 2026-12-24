/** Replays single battles of a run under other conditions, to compare maps and gangs fairly. */

import type { Content } from "../../src/sim/content.ts";
import type { Stop } from "../../src/sim/overworld.ts";
import { battleOf, type Run } from "../../src/sim/run.ts";
import { fight, type Habits } from "./fighter.ts";

export interface Variation {
  /** Which part was changed. Everything else is the same within such a group. */
  changed: "map" | "gang";
  kind: Stop["kind"];
  column: number;
  /** The same for all variations of one battle. */
  battle: string;
  map: string;
  gang: string;
  stolen: number;
  stolenAt: number[];
}

/** The battle at this stop on every map, and for wanted gangs also against every gang possible there. */
export function variationsOf(
  content: Content,
  run: Run,
  stop: Stop,
  habits: Habits,
  only?: Variation["changed"],
): Variation[] {
  if (!stop.battle) return [];
  const { kind, column, battle } = stop;
  const play = (changed: Variation["changed"], change: { map?: string; gang?: string }) => {
    const other = { ...battle, ...change };
    const stops = run.stops.map((s) => s.id === stop.id ? { ...s, battle: other } : s);
    // Always a full vault, so that earlier losses do not limit what can be stolen.
    const vault = content.run.vault;
    const setup = { ...battleOf(content, { ...run, stops }), vault };
    const { vault: left, stolenAt } = fight(content, setup, habits);
    const stolen = vault - left;
    const { map, gang } = other;
    const id = `${run.stops[0]!.luck} ${stop.id}`;
    return { changed, kind, column, battle: id, map, gang, stolen, stolenAt };
  };
  // Skirmishes hardly ever cost anything, so a third of them is enough.
  if (kind !== "wanted" && kind !== "hideout" && stop.luck > 1 / 3) return [];
  const maps = only === "gang" ? [] : content.maps.map(({ id }) => play("map", { map: id }));
  if (kind !== "wanted" || only === "map") return maps;
  const gangs = content.gangs.filter((gang) =>
    gang.wanted && gang.from <= column + 1 && column + 1 <= gang.to
  );
  return [...maps, ...gangs.map(({ id }) => play("gang", { gang: id }))];
}
