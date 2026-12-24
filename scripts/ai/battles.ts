/** Battles as they happen in runs, to practise on. */

import type { Content } from "../../src/sim/content.ts";
import type { Battle } from "../../src/sim/round.ts";
import { battleOf, createRun, finishBattle, reachable, travel } from "../../src/sim/run.ts";
import { chooseAtStop } from "../../tests/content/player.ts";

export type Random = () => number;

export function createRandom(seed: number): Random {
  let value = Math.abs(Math.trunc(seed)) % 2147483646 + 1;
  const next = () => (value = value * 48271 % 2147483647) / 2147483647;
  for (let i = 0; i < 5; i++) next();
  return next;
}

/** From -infinity to infinity, mostly near 0. */
export const normal = (random: Random): number =>
  Math.sqrt(-2 * Math.log(random() + 1e-12)) * Math.cos(2 * Math.PI * random());

/** One battle of a run in which everything else is chosen at random. The vault is always full. */
export function practiceBattle(content: Content, seed: number): Battle {
  const random = createRandom(seed);
  const run = createRun(content, seed);
  const battles: Battle[] = [];
  while (run.phase !== "won" && run.phase !== "lost") {
    const next = reachable(run);
    travel(run, next[Math.floor(random() * next.length)]!.id);
    if (run.phase === "battle") {
      battles.push({ ...battleOf(content, run), vault: content.run.vault });
      finishBattle(content, run, content.run.vault * (0.6 + 0.4 * random()));
    }
    while (run.phase === "reward") chooseAtStop(content, run, random);
  }
  // Every run is decided at the hideout, so it is worth more practice than any other stop.
  return random() < 0.25 ? battles.at(-1)! : battles[Math.floor(random() * (battles.length - 1))]!;
}
