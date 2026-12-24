/** Plays a battle out in advance in several ways and takes the best one. */

import type { Content } from "../../src/sim/content.ts";
import type { Battle } from "../../src/sim/round.ts";
import { normal, type Random } from "./battles.ts";
import { fight, type Habits, habitSpreads, type Outcome } from "./fighter.ts";

/**
 * Starts with the learned habits and then varies the best try so far, until nothing is stolen or no try
 * is left. As a battle always goes the same way after the same moves, the best try is what happens.
 */
export function outplay(
  content: Content,
  battle: Battle,
  habits: Habits,
  tries: number,
  random: Random,
): Outcome & { tries: number } {
  let best = { habits, outcome: fight(content, battle, habits) };
  let used = 1;
  const spreads = Object.entries(habitSpreads(content));
  while (used < tries && best.outcome.vault < battle.vault) {
    // Every third try starts from the learned habits again, so as not to get stuck.
    const from = used % 3 === 0 ? habits : best.habits;
    const size = [0.3, 0.7, 1.2][used % 3]!;
    const varied = Object.fromEntries(
      spreads.map(([name, spread]) => [name, (from[name] ?? 0) + normal(random) * spread * size]),
    );
    const outcome = fight(content, battle, varied);
    used++;
    if (outcome.vault > best.outcome.vault) best = { habits: varied, outcome };
  }
  return { ...best.outcome, tries: used };
}
