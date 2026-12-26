import type { TowerType } from "../sim/content.ts";
import type { Stats } from "../sim/levels.ts";
import {
  type Command,
  isOver,
  nextInterest,
  refundFor,
  type Round,
  statsIn,
  type Tower,
  trainingPrice,
} from "../sim/round.ts";

import { dollars } from "./page.ts";

/** Something the player can do at a building spot. */
export interface Option {
  id: string;
  name: string;
  description: string;
  /** Missing for selling. */
  price?: number;
  /** Only for selling: what the player gets back. */
  refund?: number;
  /** What the tower could do then. Missing for selling. */
  stats?: Stats;
  /** The tower is trained, and this would take it back to level 1. */
  losesLevel: boolean;
  /** How much less interest the bank would pay next if this were bought now. */
  interestLost: number;
  /** How much cash is missing. 0 if it is enough. */
  missing: number;
  /** The label of the button that carries it out. */
  confirm: string;
  command: Command;
}

/** The lines on its button. */
export function labelOf({ name, price, refund }: Option): string[] {
  if (price !== undefined) return [name, dollars(price)];
  return refund === undefined ? [name] : [name, `+${dollars(refund)}`];
}

export const towerAt = (round: Round, spot: string | undefined): Tower | undefined =>
  round.towers.find((tower) => tower.spot.id === spot);

/** What is possible at a spot right now: building, or upgrading and selling. */
export function optionsFor(round: Round, spot: string | undefined): Option[] {
  if (spot === undefined || isOver(round)) return [];
  const purchase = (
    { price, ...rest }: Omit<Option, "interestLost" | "missing"> & { price: number },
  ): Option => {
    return {
      ...rest,
      price,
      interestLost: nextInterest(round) - nextInterest(round, Math.max(0, round.cash - price)),
      missing: Math.max(0, price - round.cash),
    };
  };
  const become = (kind: "build" | "upgrade", type: TowerType, losesLevel: boolean): Option =>
    purchase({
      id: `${kind}:${type.id}`,
      name: type.name,
      description: type.description,
      price: type.price,
      stats: statsIn(round, type, 1),
      losesLevel,
      confirm: kind === "build" ? "Build" : "Upgrade",
      command: { kind, spot, tower: type.id },
    });

  const tower = towerAt(round, spot);
  if (!tower) return round.content.towers.map((type) => become("build", type, false));
  const options = (tower.type.upgrades ?? [])
    .filter((type) => round.battle.unlocked.includes(type.id))
    .map((type) => become("upgrade", type, tower.level > 1));
  const canChange = options.length > 0;
  const price = trainingPrice(tower);
  if (price !== undefined) {
    options.unshift(purchase({
      id: "train",
      name: `Level ${tower.level + 1}`,
      description: (tower.stats.effect.kind === "slow"
        ? "Slows for longer and reaches further."
        : "More damage and range.") + (canChange ? " Lost if the type changes." : ""),
      price,
      stats: statsIn(round, tower.type, tower.level + 1),
      losesLevel: false,
      confirm: "Train",
      command: { kind: "train", spot },
    }));
  }
  const refund = refundFor(round, tower);
  options.push({
    id: "sell",
    name: "Sell",
    description: `You get ${dollars(refund)} back.`,
    refund,
    losesLevel: false,
    interestLost: 0,
    missing: 0,
    confirm: "Sell",
    command: { kind: "sell", spot },
  });
  return options;
}
