/** Copies battles and runs, so that they can go on in several ways. */

import type { Content } from "../../src/sim/content.ts";
import type { Round } from "../../src/sim/round.ts";
import { battleOf, choose, finishBattle, leave, type Run, travel } from "../../src/sim/run.ts";
import type { Fought, Player } from "./player.ts";

/** Everything that changes during a battle is copied. Outlaws and shots only know each other by number. */
export const copyRound = (round: Round): Round => ({
  ...round,
  towers: round.towers.map((tower) => ({ ...tower })),
  bandits: round.bandits.map((bandit) => ({ ...bandit })),
  shots: [...round.shots],
  fires: round.fires.map((fire) => ({ ...fire })),
  arrivals: [...round.arrivals],
  tally: { ...round.tally, damage: { ...round.tally.damage } },
});

/** The stops never change, so both use the same ones. */
export const copyRun = (run: Run): Run => ({
  ...run,
  path: [...run.path],
  unlocked: [...run.unlocked],
  bonuses: [...run.bonuses],
  buffs: [...run.buffs],
  bought: [...run.bought],
  tally: { ...run.tally, damage: { ...run.tally.damage } },
});

export const isEnded = (run: Run) => run.phase === "won" || run.phase === "lost";

interface Watch {
  /** Stops before the next decision as soon as this is true. */
  until?(run: Run): boolean;
  fought?(run: Run, result: Fought): void;
}

/** Plays a run to its end, from wherever it is. */
export function playOn(content: Content, run: Run, player: Player, watch: Watch = {}) {
  while (!isEnded(run) && !watch.until?.(run)) {
    if (run.phase === "travelling") {
      const result = travel(run, player.travel(content, run));
      if (!result.ok) throw new Error(result.reason);
    } else if (run.phase === "battle") {
      const result = player.fight(content, battleOf(content, run), run);
      watch.fought?.(run, result);
      finishBattle(content, run, result.vault, result.tally);
    } else {
      const pick = player.decide(content, run);
      const result = pick ? choose(content, run, pick.index, pick.tower) : leave(run);
      if (!result.ok) throw new Error(result.reason);
    }
  }
}
