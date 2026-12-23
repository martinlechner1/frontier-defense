import type { Command } from "../sim/round.ts";

/** What the player has selected. Building always needs a separate confirmation (FR-028). */
export interface Selection {
  readonly spot: string | undefined;
  /** The chosen tower type. It stays chosen for the next spot. */
  readonly tower: string | undefined;
  /** Selects a spot, or closes the choices if the tap hit none. */
  tapSpot(spot: string | undefined): void;
  chooseTower(tower: string): void;
  /** Returns the command to build and closes the choices, or nothing if a choice is missing. */
  confirmBuild(): Command | undefined;
}

export function createSelection(): Selection {
  let spot: string | undefined;
  let tower: string | undefined;
  return {
    get spot() {
      return spot;
    },
    get tower() {
      return tower;
    },
    tapSpot(tapped) {
      spot = tapped;
    },
    chooseTower(chosen) {
      tower = chosen;
    },
    confirmBuild() {
      if (spot === undefined || tower === undefined) return undefined;
      const command: Command = { kind: "build", spot, tower };
      spot = undefined;
      return command;
    },
  };
}
