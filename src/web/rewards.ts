import {
  type BanditType,
  type Buff,
  type Content,
  linesOf,
  type TowerType,
} from "../sim/content.ts";
import { wavesOf } from "../sim/overworld.ts";
import type { TowerBuff } from "../sim/round.ts";
import type { Choice, Reward, Run } from "../sim/run.ts";
import type { BuffLook } from "./figures.ts";
import { dollars, nuggets } from "./page.ts";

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
  if (reward.kind === "nuggets") return nuggets(reward.amount);
  if (reward.kind === "upgrade") return towerOf(content, reward.tower).name;
  if (reward.kind === "buff") return buffOf(content, reward.buff).name;
  return content.run.bonuses.find((bonus) => bonus.id === reward.bonus)!.name;
}

export function rewardDescription(content: Content, reward: Reward): string {
  if (reward.kind === "gold") return "The vault never holds more than at the start.";
  if (reward.kind === "nuggets") return "For towns and events.";
  if (reward.kind === "buff") {
    return `The gunsmith improves a tower of your choice: ${gainOf(content, reward.buff)}.`;
  }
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
  return cost > 0 ? `${gained}: ${nuggets(cost)}` : gained;
}

/** Everything a choice costs and gives, so that nothing comes as a surprise. */
export function choiceDescription(content: Content, choice: Choice): string {
  const { name, gains, cost, fromVault = 0, bet } = choice;
  if (name === undefined) return gains.map((gain) => rewardDescription(content, gain)).join(" ");
  const parts = [
    ...(cost > 0 ? [`Costs ${nuggets(cost)}.`] : []),
    ...(fromVault > 0 ? [`Costs ${dollars(fromVault)} from the vault.`] : []),
    ...gains.map((gain) =>
      gain.kind === "gold" || gain.kind === "nuggets"
        ? `${rewardName(content, gain)}.`
        : `${rewardName(content, gain)}: ${rewardDescription(content, gain)}`
    ),
    ...(bet ? [`${Math.round(bet.chance * 100)}% chance to win ${nuggets(bet.nuggets)}.`] : []),
  ];
  return parts.join(" ") || "Nothing happens.";
}

const buffOf = (content: Content, id: string): Buff =>
  content.run.buffs.find((buff) => buff.id === id)!;

/** What a buff does, for one tower type or for any. */
function gainOf(content: Content, id: string, type?: TowerType): string {
  const { power, range, cooldown } = buffOf(content, id);
  const more = (factor: number) => `${Math.round((factor - 1) * 100)}%`;
  if (range) return `${more(range)} more range`;
  if (cooldown) return `shoots ${more(1 / cooldown)} faster`;
  const damage = `${more(power!)} more damage`;
  const slowing = `slows ${more(power!)} longer`;
  return type ? type.effect.kind === "slow" ? slowing : damage : `${damage}, or ${slowing}`;
}

/** For example: Heavy calibre for Marksman: 30% more damage */
export function buffDescription(content: Content, { tower, buff }: TowerBuff): string {
  const type = towerOf(content, tower);
  return `${buffOf(content, buff).name} for ${type.name}: ${gainOf(content, buff, type)}`;
}

export interface ReportLine {
  label: string;
  value: string;
  mood?: "good" | "bad";
}

/** What a battle cost and earned, one line for each number. */
export function battleReport(
  { stolen, vault, pay }: {
    stolen: number;
    vault: number;
    pay: { nuggets: number; extra: number };
  },
): ReportLine[] {
  return [
    stolen > 0
      ? { label: "Stolen", value: `−${dollars(stolen)}`, mood: "bad" }
      : { label: "Stolen", value: "Nothing", mood: "good" },
    { label: "Left in the vault", value: dollars(vault) },
    ...(pay.nuggets > 0 ? [{ label: "Nuggets earned", value: nuggets(pay.nuggets) }] : []),
    ...(pay.extra > 0
      ? [{ label: "Clean battle", value: nuggets(pay.extra), mood: "good" } as const]
      : []),
  ];
}

const RANKS = ["Deputy", "Sheriff", "Marshal"];

/** What a won run was worth: a star for winning, one for gold and one for wanted gangs. */
export function victoryReport(content: Content, { path, stops, vault }: Run) {
  const { gold, wanted } = content.run.stars;
  const bosses = path.map((id) => stops[id]!)
    .filter(({ kind }) => kind === "wanted" || kind === "hideout")
    .map((stop): BanditType => {
      const riding = wavesOf(content, stop).at(-1)!.map(({ bandit }) => bandit);
      return content.bandits.find((type) => type.boss && riding.includes(type.id))!;
    });
  const beaten = path.filter((id) => stops[id]!.kind === "wanted").length;
  const stars = [
    { label: "The gang leader is behind bars", isEarned: true },
    vault >= gold
      ? { label: `${dollars(vault)} of the gold is safe`, isEarned: true }
      : { label: `Save ${dollars(gold)} (you saved ${dollars(vault)})`, isEarned: false },
    beaten >= wanted
      ? { label: `${beaten} wanted gangs beaten`, isEarned: true }
      : { label: `Beat ${wanted} wanted gangs (you beat ${beaten})`, isEarned: false },
  ];
  const earned = stars.filter((star) => star.isEarned).length;
  return { rank: RANKS[earned - 1]!, stars, bosses };
}

/** The numbers of a whole run. Nothing if there was no battle. */
export function runReport(content: Content, { tally }: Run) {
  const { battles, clean, stolen, stopped, earned, damage } = tally;
  if (battles === 0) return undefined;
  const lines: ReportLine[] = [
    { label: "Outlaws stopped", value: stopped.toLocaleString("en-US") },
    { label: "Cash earned", value: dollars(earned) },
    stolen > 0
      ? { label: "Gold stolen", value: dollars(stolen), mood: "bad" }
      : { label: "Gold stolen", value: "None", mood: "good" },
    { label: "Battles without a loss", value: `${clean} of ${battles}` },
  ];
  const all = Object.values(damage).reduce((sum, amount) => sum + amount, 0);
  const [best] = Object.entries(damage).sort(([, a], [, b]) => b - a);
  if (!best) return { lines };
  const [tower, most] = best;
  return { lines, best: { type: towerOf(content, tower), share: Math.round(100 * most / all) } };
}

/** The part of a tower that a buff improves. */
export function lookOf(content: Content, id: string): BuffLook {
  const { power, range } = buffOf(content, id);
  return power ? "power" : range ? "range" : "cooldown";
}

/** All buffs of a run. The same one for the same tower is counted instead of listed again. */
export function buffList(content: Content, buffs: readonly TowerBuff[]) {
  const counts = new Map<string, { first: TowerBuff; count: number }>();
  for (const first of buffs) {
    const key = `${first.tower} ${first.buff}`;
    counts.set(key, { first, count: (counts.get(key)?.count ?? 0) + 1 });
  }
  return [...counts.values()].map(({ first, count }) => {
    const { tower, buff } = first;
    return {
      type: towerOf(content, tower),
      look: lookOf(content, buff),
      count,
      description: buffDescription(content, first) + (count > 1 ? `, ${count} times` : ""),
    };
  });
}

/** The reward for a wanted gang, to show it with its tower. */
export function buffReport(content: Content, { tower, buff }: TowerBuff) {
  const type = towerOf(content, tower);
  return {
    type,
    look: lookOf(content, buff),
    title: buffOf(content, buff).name,
    text: `${type.name}: ${gainOf(content, buff, type)}`,
  };
}

/** One entry for each tower type that a buff can go to. */
export const buffTargets = (content: Content, buff: string, towers: string[]) =>
  towers.map((id) => {
    const type = towerOf(content, id);
    const gain = gainOf(content, buff, type);
    return { type, name: type.name, description: `${gain[0]!.toUpperCase()}${gain.slice(1)}.` };
  });
