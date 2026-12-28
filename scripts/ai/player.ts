/** What every AI can do. The report only uses this, so that it works with any of them. */

import type { Content } from "../../src/sim/content.ts";
import type { Battle, Tally } from "../../src/sim/round.ts";
import type { Choice, Run } from "../../src/sim/run.ts";
import { fight, type Habits } from "./fighter.ts";
import { bestChoice, bestStop, type Values } from "./runner.ts";

/** A place in the list of choices, and a tower type if the choice needs one. */
export interface Pick {
  index: number;
  tower?: string | undefined;
}

export interface Fought {
  vault: number;
  tally: Tally;
  /** Towers and spots in the order in which they were bought, such as "marksman1@a". */
  bought: string[];
}

/** Which choices may be taken. Without it, all of them. */
export type Allowed = (choice: Choice) => boolean;

export interface Player {
  /** The id of the next stop. */
  travel(content: Content, run: Run): number;
  /** Nothing means riding on, which is only possible in towns. */
  decide(content: Content, run: Run, isAllowed?: Allowed): Pick | undefined;
  fight(content: Content, battle: Battle, run: Run): Fought;
}

export function currentPlayer({ habits, values }: { habits: Habits; values: Values }): Player {
  return {
    travel: (content, run) => bestStop(content, run, values).id,
    decide: (content, run, isAllowed) => bestChoice(content, run, values, isAllowed),
    fight: (content, battle) => fight(content, battle, habits),
  };
}
