import type { TowerStats } from "../sim/content.ts";
import {
  type Command,
  isOver,
  nextInterest,
  refundFor,
  type Round,
  type Tower,
} from "../sim/round.ts";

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

export const dollars = (amount: number) => `$${amount.toLocaleString("en-US")}`;

export const towerAt = (round: Round, spot: string | undefined): Tower | undefined =>
  round.towers.find((tower) => tower.spot.id === spot);

/** What is possible at a spot right now: building, or upgrading and selling. */
export function optionsFor(round: Round, spot: string | undefined): Option[] {
  if (spot === undefined || isOver(round)) return [];
  const purchase = (
    id: string,
    name: string,
    { description, price, range }: TowerStats,
    confirm: string,
    command: Command,
  ): Option => {
    const missing = Math.max(0, price - round.cash);
    const interestLost = nextInterest(round) - nextInterest(round, Math.max(0, round.cash - price));
    return { id, name, description, price, range, interestLost, missing, confirm, command };
  };

  const tower = towerAt(round, spot);
  if (!tower) {
    return round.content.towers.map((type) =>
      purchase(`build:${type.id}`, type.name, type, "Build", {
        kind: "build",
        spot,
        tower: type.id,
      })
    );
  }
  const options: Option[] = [];
  if (tower.level === 1) {
    const command: Command = { kind: "upgrade", spot };
    options.push(purchase("upgrade", "Level 2", tower.type.upgrade, "Upgrade", command));
  } else if (tower.level === 2) {
    for (const path of tower.type.specialisations) {
      const command: Command = { kind: "upgrade", spot, specialisation: path.id };
      options.push(purchase(`upgrade:${path.id}`, path.name, path, "Upgrade", command));
    }
  }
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
