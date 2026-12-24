/** A journey through the overworld: the path, the vault and everything that is unlocked. */

import type { Content } from "./content.ts";
import { createOverworld, type Stop, wavesOf } from "./overworld.ts";
import type { Battle, Result } from "./round.ts";

export interface Run {
  readonly seed: number;
  stops: Stop[];
  /** The stops chosen so far. The last one is where the player is. */
  path: number[];
  vault: number;
  unlocked: string[];
  bonuses: string[];
  phase: "travelling" | "battle" | "reward" | "won" | "lost";
}

export type Reward =
  | { kind: "upgrade"; tower: string }
  | { kind: "bonus"; bonus: string }
  | { kind: "gold"; amount: number };

const rejected = (reason: string): Result => ({ ok: false, reason });

export function createRun(content: Content, seed: number): Run {
  return {
    seed,
    stops: createOverworld(content, seed),
    path: [],
    vault: content.run.vault,
    unlocked: [],
    bonuses: [],
    phase: "travelling",
  };
}

export const currentStop = (run: Run): Stop | undefined => run.stops[run.path.at(-1) ?? -1];

/** Where the player can go now. */
export function reachable(run: Run): Stop[] {
  if (run.phase !== "travelling") return [];
  const stop = currentStop(run);
  return stop
    ? stop.next.map((id) => run.stops[id]!)
    : run.stops.filter((stop) => stop.column === 0);
}

export function travel(run: Run, id: number): Result {
  if (run.phase !== "travelling") return rejected("you cannot travel now");
  const stop = reachable(run).find((stop) => stop.id === id);
  if (!stop) return rejected("no trail leads there");
  run.path.push(id);
  run.phase = stop.battle ? "battle" : "reward";
  return { ok: true };
}

/** The battle at the current stop. */
export function battleOf(content: Content, run: Run): Battle {
  const stop = currentStop(run)!;
  const { refundShare, interest, stops, bonuses } = content.run;
  const owned = bonuses.filter((bonus) => run.bonuses.includes(bonus.id));
  const sum = (field: "cash" | "interest") =>
    owned.reduce((total, bonus) => total + (bonus[field] ?? 0), 0);
  return {
    map: content.maps.find((map) => map.id === stop.battle!.map)!,
    waves: wavesOf(content, stop),
    cash: stops[stop.column]!.cash + sum("cash"),
    vault: run.vault,
    refundShare,
    interest: { ...interest, share: interest.share + sum("interest") },
    unlocked: [...run.unlocked],
  };
}

/** Ends the battle at the current stop with what is left in the vault. */
export function finishBattle(content: Content, run: Run, vault: number) {
  if (run.phase !== "battle") return;
  const stop = currentStop(run)!;
  run.vault = vault;
  if (vault <= 0) run.phase = "lost";
  else if (stop.kind === "hideout") run.phase = "won";
  else {
    addGold(content, run, stop.gold);
    run.phase = "reward";
  }
}

/** What the player could take at a stop, with everything that is unlocked now. */
export function rewardsAt(content: Content, run: Run, stop: Stop): Reward[] {
  const rewards: Reward[] = [];
  const offered = new Set<string>();
  for (const offer of stop.offers) {
    if (offer.kind === "gold") rewards.push(offer);
    else if (offer.kind === "bonus") {
      if (!run.bonuses.includes(offer.bonus)) rewards.push(offer);
    } else {
      const tower = offer.towers.find((id) => !run.unlocked.includes(id));
      if (tower === undefined || offered.has(tower)) continue;
      offered.add(tower);
      rewards.push({ kind: "upgrade", tower });
    }
  }
  if (rewards.length > 0 || stop.kind === "hideout") return rewards;
  return [{ kind: "gold", amount: content.run.gold.instead }];
}

export function takeReward(content: Content, run: Run, index: number): Result {
  if (run.phase !== "reward") return rejected("there is no reward now");
  const reward = rewardsAt(content, run, currentStop(run)!)[index];
  if (!reward) return rejected("unknown reward");
  if (reward.kind === "upgrade") run.unlocked.push(reward.tower);
  else if (reward.kind === "bonus") run.bonuses.push(reward.bonus);
  else addGold(content, run, reward.amount);
  run.phase = "travelling";
  return { ok: true };
}

export function giveUp(run: Run) {
  if (run.phase !== "won") run.phase = "lost";
}

function addGold(content: Content, run: Run, amount: number) {
  run.vault = Math.min(content.run.vault, run.vault + amount);
}
