import { type Content, linesOf, type TowerType } from "../sim/content.ts";
import type { Reward } from "../sim/run.ts";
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
