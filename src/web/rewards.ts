import { type Content, linesOf, type TowerType } from "../sim/content.ts";
import type { TowerBuff } from "../sim/round.ts";
import type { Choice, Reward } from "../sim/run.ts";
import { dollars } from "./page.ts";

const towerOf = (content: Content, id: string): TowerType =>
  content.towers.flatMap(linesOf).flat().find((type) => type.id === id)!;

/** The tower that a reward unlocks, together with the one it grows out of. */
export function unlockedTower(content: Content, reward: Reward) {
  if (reward.kind !== "upgrade") return undefined;
  const line = content.towers.flatMap(linesOf)
    .find((line) => line.some((type) => type.id === reward.tower))!;
  const index = line.findIndex((type) => type.id === reward.tower);
  return { type: line[index]!, from: line[index - 1]! };
}

export function rewardName(content: Content, reward: Reward): string {
  if (reward.kind === "gold") return `${dollars(reward.amount)} for the vault`;
  if (reward.kind === "upgrade") return towerOf(content, reward.tower).name;
  return content.run.bonuses.find((bonus) => bonus.id === reward.bonus)!.name;
}

export function rewardDescription(content: Content, reward: Reward): string {
  if (reward.kind === "gold") return "The vault never holds more than at the start.";
  if (reward.kind === "bonus") {
    return content.run.bonuses.find((bonus) => bonus.id === reward.bonus)!.description;
  }
  const { type, from } = unlockedTower(content, reward)!;
  return `${from.name} can become this. ${type.description}`;
}

/** Events name their choices. Elsewhere it is what the player gets. */
export function choiceName(content: Content, { name, gains, cost }: Choice): string {
  if (name !== undefined) return name;
  const gained = gains.map((gain) => rewardName(content, gain)).join(" and ");
  return cost > 0 ? `${gained}: ${dollars(cost)}` : gained;
}

/** Everything a choice costs and gives, so that nothing comes as a surprise. */
export function choiceDescription(content: Content, { name, gains, cost, bet }: Choice): string {
  if (name === undefined) return gains.map((gain) => rewardDescription(content, gain)).join(" ");
  const parts = [
    ...(cost > 0 ? [`Costs ${dollars(cost)} from the vault.`] : []),
    ...gains.map((gain) =>
      gain.kind === "gold"
        ? `${rewardName(content, gain)}.`
        : `${rewardName(content, gain)}: ${rewardDescription(content, gain)}`
    ),
    ...(bet ? [`${Math.round(bet.chance * 100)}% chance to win ${dollars(bet.gold)}.`] : []),
  ];
  return parts.join(" ") || "Nothing happens.";
}

/** For example: Heavy calibre for Marksman: 30% more damage */
export function buffDescription(content: Content, { tower, buff }: TowerBuff): string {
  const { name, power, range, cooldown } = content.run.buffs.find(({ id }) => id === buff)!;
  const type = towerOf(content, tower);
  const more = (factor: number) => `${Math.round((factor - 1) * 100)}%`;
  const gain = power
    ? type.effect.kind === "slow" ? `slows ${more(power)} longer` : `${more(power)} more damage`
    : range
    ? `${more(range)} more range`
    : `shoots ${more(1 / cooldown!)} faster`;
  return `${name} for ${type.name}: ${gain}`;
}
