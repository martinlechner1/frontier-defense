/** Plays battles by weighing up every purchase. How much each fact counts is learned by train.ts. */

import { type Content, linesOf, type Spot, type TowerType } from "../../src/sim/content.ts";
import type { Stats } from "../../src/sim/levels.ts";
import {
  apply,
  type Battle,
  type Command,
  createRound,
  isOver,
  statsIn,
  step,
  type Tally,
} from "../../src/sim/round.ts";
import { reach } from "../../tests/content/play.ts";

/** Numbers that decide how a player plays. All are 0 for a player who has learned nothing. */
export type Habits = Record<string, number>;

/** How far each habit is varied at the beginning of the training. */
export function habitSpreads(content: Content): Habits {
  const tastes = [...new Set(content.towers.flatMap(linesOf).flat())]
    .map(({ id }) => [`likes ${id}`, 0.5]);
  return {
    ...Object.fromEntries(tastes),
    crowd: 0.25,
    radius: 0.5,
    fire: 0.5,
    boss: 0.7,
    cover: 0.4,
    price: 0.3,
    beyond: 0.4,
    sight: 0.7,
    training: 0.6,
    spreading: 0.6,
    slowing: 0.6,
    slowers: 0.6,
    reserve: 1,
    reserveUntil: 0.3,
  };
}

interface Purchase {
  command: Command;
  price: number;
}
interface Owned {
  spot: Spot;
  type: TowerType;
  level: number;
}
export interface Outcome {
  vault: number;
  cash: number;
  /** In the order in which they were bought, to repeat or to explain the battle. */
  bought: string[];
  towers: string[];
  /** What was stolen in each wave. */
  stolenAt: number[];
  /** What was left after buying at the start of each wave. */
  cashAt: number[];
  /** How long the battle was in the simulation. */
  steps: number;
  tally: Tally;
}

const covered = new Map<string, number>();
function coverage(battle: Battle, spot: Spot, range: number): number {
  const key = `${battle.map.id} ${spot.id} ${range}`;
  const known = covered.get(key);
  if (known !== undefined) return known;
  const length = reach(battle.map, spot, range);
  covered.set(key, length);
  return length;
}

/** Plays a whole battle. The same habits always lead to the same result. */
export function fight(content: Content, battle: Battle, habits: Habits): Outcome {
  const round = createRound(content, battle);
  const bought: string[] = [];
  const stolenAt = battle.waves.map(() => 0);
  const cashAt: number[] = [];
  const h = (name: string) => habits[name] ?? 0;
  const free = [...battle.map.spots];
  const owned: Owned[] = [];
  const statsOf = new Map<string, Stats>();
  const stats = (type: TowerType, level: number) => {
    const key = type.id + level;
    let found = statsOf.get(key);
    if (!found) statsOf.set(key, found = statsIn(round, type, level));
    return found;
  };
  let threat = threatOf(content, battle, 0);

  /** Damage per second against what is still to come. */
  function power(type: TowerType, level: number): number {
    const { effect, cooldown } = stats(type, level);
    if (effect.kind === "slow") return 0;
    const pierces = effect.kind === "blast" && effect.ignoresArmour;
    const hit = threat.armour.reduce(
      (sum, { share, armour }) => sum + share * Math.max(1, effect.amount - (pierces ? 0 : armour)),
      0,
    );
    const bossShare = Math.min(1, threat.boss * Math.exp(h("boss")));
    const crowd = effect.kind === "blast"
      ? 1 + 1.6 * effect.radius * Math.exp(h("radius"))
      : (effect.targets ?? 1) ** Math.max(0, 0.75 + h("crowd"));
    const fire = effect.kind === "blast" && effect.fire
      ? effect.fire.amount * effect.fire.duration / effect.fire.interval * Math.exp(h("fire"))
      : 0;
    return (hit * (crowd * (1 - bossShare) + bossShare) + fire) / cooldown;
  }

  function worth({ spot, type, level }: Owned): number {
    const { effect, range } = stats(type, level);
    const taste = Math.exp(h(`likes ${type.id}`));
    const cover = coverage(battle, spot, range);
    if (effect.kind !== "slow") {
      return power(type, level) * cover ** Math.max(0, 1 + h("cover")) * taste;
    }
    // Slowing is worth as much as the damage of the towers around it.
    let nearby = 0;
    let slowers = 0;
    for (const other of owned) {
      if (other.spot === spot) continue;
      if (other.type.effect.kind === "slow") slowers++;
      else {
        const distance = Math.hypot(other.spot.x - spot.x, other.spot.y - spot.y);
        nearby += worth(other) * Math.max(0, 1 - distance / 6);
      }
    }
    const strength = (1 - effect.factor) * Math.min(1, 0.3 + effect.duration / 4) *
      (effect.targets ?? 1) ** 0.4;
    return nearby * strength * 0.55 * Math.exp(h("slowing")) * taste /
      (1 + slowers * Math.exp(h("slowers")));
  }

  /** The purchases that gain most for their price: building, changing and training, also in a row. */
  function plan(): Purchase[] {
    const sight = (Math.max(round.cash, 60) + 60 + 25 * round.wave) * Math.exp(h("sight"));
    let best: Purchase[] = [];
    let bestValue = 0;
    const consider = (purchases: Purchase[], price: number, gain: number) => {
      const exponent = Math.max(0.2, 1 + h("price"));
      const late = price > sight ? (price / sight) ** Math.max(0, 1 + h("beyond")) : 1;
      const value = gain / price ** exponent / late;
      if (value > bestValue) [best, bestValue] = [purchases, value];
    };
    const training = Math.exp(h("training") - 0.3);
    const grow = (now: Owned, purchases: Purchase[], paid: number, before: number, factor = 1) => {
      const { spot, type } = now;
      const start = worth(now);
      let price = paid;
      let row = purchases;
      for (let level = now.level; level < 3; level++) {
        price += type.training[level - 1]!;
        row = [...row, {
          command: { kind: "train", spot: spot.id },
          price: type.training[level - 1]!,
        }];
        const gain = (worth({ spot, type, level: level + 1 }) - start) * training;
        consider(row, price, (start - before + gain) * factor);
      }
      for (const next of type.upgrades ?? []) {
        if (!battle.unlocked.includes(next.id)) continue;
        const later = { spot, type: next, level: 1 };
        const steps: Purchase[] = [...purchases, {
          command: { kind: "upgrade", spot: spot.id, tower: next.id },
          price: next.price,
        }];
        consider(steps, paid + next.price, (worth(later) - before) * factor);
        grow(later, steps, paid + next.price, before, factor);
      }
    };
    const spreading = Math.exp(h("spreading"));
    // The best free spots are enough, as the others only become interesting later.
    const spots = free.toSorted((a, b) => coverage(battle, b, 2.4) - coverage(battle, a, 2.4));
    for (const spot of spots.slice(0, 4)) {
      for (const type of content.towers) {
        const tower = { spot, type, level: 1 };
        const row: Purchase[] = [{
          command: { kind: "build", spot: spot.id, tower: type.id },
          price: type.price,
        }];
        consider(row, type.price, worth(tower) * spreading);
        grow(tower, row, type.price, 0, spreading);
      }
    }
    for (const tower of owned) grow(tower, [], 0, worth(tower));
    return best;
  }

  function carryOut({ command }: Purchase) {
    if (!apply(round, command).ok) throw new Error(`cannot ${JSON.stringify(command)}`);
    if (command.kind === "build") {
      const index = free.findIndex((spot) => spot.id === command.spot);
      const type = content.towers.find((type) => type.id === command.tower)!;
      owned.push({ spot: free.splice(index, 1)[0]!, type, level: 1 });
      bought.push(`${command.tower}@${command.spot}`);
    } else if (command.kind === "upgrade" || command.kind === "train") {
      const tower = owned.find((tower) => tower.spot.id === command.spot)!;
      if (command.kind === "train") tower.level++;
      else {
        tower.type = tower.type.upgrades!.find((type) => type.id === command.tower)!;
        tower.level = 1;
      }
      bought.push(`${tower.type.id}${tower.level}@${command.spot}`);
    }
  }

  let open: Purchase[] = plan();
  /** Money kept for the interest, only in the first part of a battle. */
  const reserve = () => {
    const isEarly = round.wave < battle.waves.length * (0.4 + h("reserveUntil"));
    return isEarly && owned.length > 1 ? Math.max(0, 100 * h("reserve")) : 0;
  };
  while (!isOver(round)) {
    while (open[0] && round.cash >= open[0].price + reserve()) {
      carryOut(open.shift()!);
      if (open.length === 0) open = plan();
    }
    if (round.phase === "building") {
      apply(round, { kind: "startWave" });
      cashAt.push(round.cash);
      threat = threatOf(content, battle, round.wave - 1);
      open = plan();
    }
    const before = round.vault;
    step(round);
    if (round.vault < before) stolenAt[round.wave - 1]! += before - round.vault;
  }
  return {
    vault: round.vault,
    cash: round.cash,
    bought,
    stolenAt,
    cashAt,
    steps: round.step,
    tally: round.tally,
    towers: round.towers.map((tower) => `${tower.type.id}${tower.level}`),
  };
}

/** How the health of all waves from this one on is spread over armour and bosses. */
function threatOf(content: Content, battle: Battle, wave: number) {
  const byArmour = new Map<number, number>();
  let total = 0;
  let boss = 0;
  for (const { bandit, count, toughness = 1 } of battle.waves.slice(wave).flat()) {
    const type = content.bandits.find((type) => type.id === bandit)!;
    const health = type.health * toughness * count;
    const armour = type.armour ?? 0;
    byArmour.set(armour, (byArmour.get(armour) ?? 0) + health);
    total += health;
    if (type.boss) boss += health;
  }
  return {
    armour: [...byArmour].map(([armour, health]) => ({ armour, share: health / total })),
    boss: boss / total,
  };
}
