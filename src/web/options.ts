import type { TowerType } from "../sim/content.ts";
import {
  type Command,
  isOver,
  nextInterest,
  refundFor,
  type Round,
  type Tower,
} from "../sim/round.ts";

import { dollars } from "./page.ts";

/** Something the player can do at a building spot. */
export interface Option {
  id: string;
  name: string;
  description: string;
  /** Missing for selling. */
  price?: number;
  /** The range the tower would have. */
  range?: number;
  /** How much less interest the bank would pay next if this were bought now. */
  interestLost: number;
  /** How much cash is missing. 0 if it is enough. */
  missing: number;
  /** The label of the button that carries it out. */
  confirm: string;
  command: Command;
}

export const towerAt = (round: Round, spot: string | undefined): Tower | undefined =>
  round.towers.find((tower) => tower.spot.id === spot);

/** What is possible at a spot right now: building, or upgrading and selling. */
export function optionsFor(round: Round, spot: string | undefined): Option[] {
  if (spot === undefined || isOver(round)) return [];
  const purchase = (kind: "build" | "upgrade", type: TowerType): Option => {
    const { id, name, description, price, range } = type;
    return {
      id: `${kind}:${id}`,
      name,
      description,
      price,
      range,
      interestLost: nextInterest(round) - nextInterest(round, Math.max(0, round.cash - price)),
      missing: Math.max(0, price - round.cash),
      confirm: kind === "build" ? "Build" : "Upgrade",
      command: { kind, spot, tower: id },
    };
  };

  const tower = towerAt(round, spot);
  if (!tower) return round.content.towers.map((type) => purchase("build", type));
  const options = (tower.type.upgrades ?? [])
    .filter((type) => round.battle.unlocked.includes(type.id))
    .map((type) => purchase("upgrade", type));
  options.push({
    id: "sell",
    name: "Sell",
    description: `You get ${dollars(refundFor(round, tower))} back.`,
    interestLost: 0,
    missing: 0,
    confirm: "Sell",
    command: { kind: "sell", spot },
  });
  return options;
}
