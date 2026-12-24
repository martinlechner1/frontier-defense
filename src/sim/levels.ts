/** What towers can do at each level. */

import type { Content, Effect, TowerType } from "./content.ts";

/** The part of a tower type that counts in a battle. The cooldown stays the same at every level. */
export type Stats = Pick<TowerType, "range" | "cooldown" | "effect">;

export const LEVELS = 3;

export function statsAt(content: Content, type: TowerType, level: number): Stats {
  const { range, cooldown, effect } = type;
  const gain = content.run.levels[level - 2];
  if (!gain) return { range, cooldown, effect };
  return {
    range: rounded(range * gain.range, 1),
    cooldown,
    effect: strengthened(effect, gain.power),
  };
}

function strengthened(effect: Effect, power: number): Effect {
  if (effect.kind === "slow") return { ...effect, duration: rounded(effect.duration * power, 2) };
  const amount = rounded(effect.amount * power, 0);
  if (effect.kind === "damage" || !effect.fire) return { ...effect, amount };
  const fire = { ...effect.fire, amount: rounded(effect.fire.amount * power, 0) };
  return { ...effect, amount, fire };
}

/** Rounds half up. The tiny addition hides errors such as 1.005 being stored as 1.00499… */
const rounded = (value: number, digits: number): number =>
  Math.floor(value * 10 ** digits + 0.5 + 1e-6) / 10 ** digits;
