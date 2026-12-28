/** Everything in the report has the name that it has in the game. */

import { type Content, linesOf, type TowerType } from "../../src/sim/content.ts";
import type { Stop } from "../../src/sim/overworld.ts";
import type { Choice, Reward } from "../../src/sim/run.ts";

const STOPS: Record<Stop["kind"], string> = {
  skirmish: "Skirmish",
  wanted: "Wanted gang",
  town: "Town",
  camp: "Camp",
  mystery: "Mystery",
  hideout: "Hideout",
};

export function namesOf(content: Content) {
  const types = new Map(content.towers.flatMap(linesOf).flat().map((type) => [type.id, type]));
  const named = (list: { id: string; name: string }[], id: string) =>
    list.find((entry) => entry.id === id)!.name;
  const tower = (id: string) => types.get(id)!.name;
  const gain = (gain: Reward, of?: string): string =>
    gain.kind === "upgrade"
      ? tower(gain.tower)
      : gain.kind === "bonus"
      ? named(content.run.bonuses, gain.bonus)
      : gain.kind === "buff"
      ? named(content.run.buffs, gain.buff) + (of ? ` for ${tower(of)}` : "")
      : gain.kind === "gold"
      ? `$${gain.amount} for the vault`
      : `${gain.amount} nuggets`;
  return {
    type: (id: string): TowerType => types.get(id)!,
    tower,
    bonus: (id: string) => named(content.run.bonuses, id),
    buff: (id: string) => named(content.run.buffs, id),
    kind: (kind: Stop["kind"]) => STOPS[kind],
    stop: (stop: Stop) =>
      stop.battle && stop.kind !== "mystery" && stop.kind !== "hideout"
        ? `${STOPS[stop.kind]}: ${named(content.gangs, stop.battle.gang)}, ${
          named(content.maps, stop.battle.map)
        }`
        : STOPS[stop.kind],
    choice: ({ name, gains }: Choice, of: string | undefined) =>
      name ?? gains.map((one) => gain(one, of)).join(" and "),
  };
}
