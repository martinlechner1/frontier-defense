/** The numbers of a tower, as the player sees them. */

import type { Stats } from "../sim/levels.ts";
import { PACE } from "./clock.ts";

export interface Change {
  name: string;
  /** Only if it differs from now. */
  before?: string;
  now: string;
}

const text = (value: number): string => String(Math.round(value * 100) / 100);

/** Names and values, the most important ones first. Everything per second is at 1x speed. */
export function statsOf({ range, cooldown, effect }: Stats): [string, string][] {
  const all: [string, string][] = effect.kind === "slow"
    ? [["Slows", `${Math.round((1 - effect.factor) * 100)}%`], [
      "For",
      `${text(effect.duration / PACE)} s`,
    ]]
    : [["Damage", text(effect.amount)]];
  all.push(["Shots/s", text(PACE / cooldown)], ["Range", text(range)]);
  if (effect.kind === "blast") {
    all.push(["Blast", text(effect.radius)]);
    if (effect.fire) all.push(["Fire/s", text(effect.fire.amount / effect.fire.interval * PACE)]);
    if (effect.ignoresArmour) all.push(["Armour", "ignored"]);
  } else if (effect.targets) all.push(["Targets", text(effect.targets)]);
  if (effect.kind === "damage" && effect.bountyFactor) {
    all.push(["Bounty", `×${effect.bountyFactor}`]);
  }
  return all;
}

/** What a tower can do afterwards, and before wherever that differs. */
export function compare(before: Stats | undefined, after: Stats): Change[] {
  const old = new Map(before ? statsOf(before) : []);
  const changes = statsOf(after).map(([name, now]): Change => {
    const was = old.get(name) ?? "–";
    old.delete(name);
    return !before || was === now ? { name, now } : { name, before: was, now };
  });
  return changes.concat([...old].map(([name, was]) => ({ name, before: was, now: "–" })));
}
