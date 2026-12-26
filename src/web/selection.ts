import type { Command } from "../sim/round.ts";
import type { Option } from "./options.ts";

/**
 * What the player has selected. Whatever costs or sells something always needs a separate
 * confirmation, so that a single tap never does it.
 */
export interface Selection {
  readonly spot: string | undefined;
  /** The id of the chosen option. The last tower stays chosen for the next spot. */
  readonly choice: string | undefined;
  /** Selects a spot, or closes the panel if the tap hit none. */
  tapSpot(spot: string | undefined): void;
  choose(option: string): void;
  /**
   * Returns the command of the choice, or nothing if it is not possible. The panel stays open after training and
   * upgrading, but nothing is chosen any more, so that a double tap does not buy twice.
   */
  confirm(options: Option[]): Command | undefined;
}

export function createSelection(): Selection {
  let spot: string | undefined;
  let choice: string | undefined;
  let lastTower: string | undefined;
  return {
    get spot() {
      return spot;
    },
    get choice() {
      return choice;
    },
    tapSpot(tapped) {
      if (tapped !== spot) choice = lastTower;
      spot = tapped;
    },
    choose(option) {
      choice = option;
      if (option.startsWith("build:")) lastTower = option;
    },
    confirm(options) {
      const option = options.find((o) => o.id === choice);
      if (spot === undefined || !option || option.missing > 0) return undefined;
      const isImproved = option.command.kind === "train" || option.command.kind === "upgrade";
      if (!isImproved) spot = undefined;
      choice = lastTower;
      return option.command;
    },
  };
}
