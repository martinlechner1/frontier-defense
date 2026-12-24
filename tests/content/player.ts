/** A player who chooses paths, rewards and towers at random, but sensibly. Always the same per seed. */

import type { Content } from "../../src/sim/content.ts";
import type { Stop } from "../../src/sim/overworld.ts";
import {
  apply,
  type Command,
  createRound,
  isOver,
  type Round,
  step,
  trainingPrice,
} from "../../src/sim/round.ts";
import {
  battleOf,
  createRun,
  currentStop,
  finishBattle,
  reachable,
  rewardsAt,
  type Run,
  takeReward,
  travel,
} from "../../src/sim/run.ts";
import { reach } from "./play.ts";

type Random = () => number;
export type Taste = (stop: Stop) => boolean;

export interface PlayedRun {
  run: Run;
  /** How long all waves took together. */
  steps: number;
}

/** Prefers the stops that match its taste. */
export function playRun(content: Content, seed: number, taste: Taste): PlayedRun {
  let value = seed;
  const random: Random = () => (value = value * 48271 % 2147483647) / 2147483647;
  const run = createRun(content, seed);
  let steps = 0;
  while (run.phase !== "won" && run.phase !== "lost") {
    const next = reachable(run);
    const liked = next.filter(taste);
    travel(run, pick(liked.length > 0 ? liked : next, random).id);
    if (run.phase === "battle") {
      const round = createRound(content, battleOf(content, run));
      fight(round, random);
      steps += round.step;
      finishBattle(content, run, round.vault);
    }
    if (run.phase === "reward") {
      const rewards = rewardsAt(content, run, currentStop(run)!);
      const isTown = currentStop(run)!.kind === "town";
      // In a town, gold comes first. It is worth more the emptier the vault is.
      const index = isTown
        ? run.vault < content.run.vault / 2 ? 0 : rewards.length - 1
        : Math.floor(random() * rewards.length);
      takeReward(content, run, index);
    }
  }
  return { run, steps };
}

const pick = <T>(list: readonly T[], random: Random): T =>
  list[Math.floor(random() * list.length)]!;

/** Buys as soon as the cash allows and starts each wave at once. */
function fight(round: Round, random: Random) {
  const { content, battle } = round;
  // Good spots first, but not strictly.
  const spots = battle.map.spots
    .map((spot) => ({ id: spot.id, order: (random() - 0.5) * 4 - reach(battle.map, spot, 2.4) }))
    .sort((a, b) => a.order - b.order).map((spot) => spot.id);
  const upgradeShare = 0.4 + random() * 0.4;
  const blastShare = 0.2 + random() * 0.4;

  function nextOrder(): { command: Command; price: number } | undefined {
    const upgrades = round.towers.flatMap(({ spot, type }) =>
      (type.upgrades ?? []).filter((next) => battle.unlocked.includes(next.id))
        .map((next) => ({
          command: { kind: "upgrade", spot: spot.id, tower: next.id } as const,
          price: next.price,
        }))
    );
    // Training is lost with a change of type, so only towers that cannot change are trained.
    const trainings = round.towers.flatMap((tower) => {
      const price = trainingPrice(tower);
      const canChange = tower.type.upgrades?.some((next) => battle.unlocked.includes(next.id));
      if (price === undefined || canChange) return [];
      return [{ command: { kind: "train", spot: tower.spot.id } as const, price }];
    });
    const better = [...upgrades, ...trainings];
    const spot = spots.find((id) => !round.towers.some((tower) => tower.spot.id === id));
    const mayBuild = round.towers.length < 2 || better.length === 0 || random() > upgradeShare;
    if (spot && mayBuild) {
      const isBlast = round.towers.length > 0 && random() < blastShare;
      const { id, price } = content.towers[isBlast ? 1 : 0]!;
      return { command: { kind: "build", spot, tower: id }, price };
    }
    return better.length > 0 ? pick(better, random) : undefined;
  }

  let order = nextOrder();
  while (!isOver(round)) {
    while (order && round.cash >= order.price) {
      apply(round, order.command);
      order = nextOrder();
    }
    if (round.phase === "building") apply(round, { kind: "startWave" });
    step(round);
  }
}
