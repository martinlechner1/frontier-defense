/** What towers can do at each level and with buffs. */

import type { Buff, Content, Effect, TowerType } from "./content.ts";

/** The part of a tower type that counts in a battle. */
export type Stats = Pick<TowerType, "range" | "cooldown" | "effect">;

export const LEVELS = 3;

export function statsAt(
  content: Content,
  type: TowerType,
  level: number,
  buffs: readonly Buff[] = [],
): Stats {
  const { range, cooldown, effect } = type;
  const gain = content.run.levels[level - 2];
  if (!gain && buffs.length === 0) return { range, cooldown, effect };
  const product = (field: "power" | "range" | "cooldown") =>
    buffs.reduce((factor, buff) => factor * (buff[field] ?? 1), 1);
  return {
    range: rounded(range * (gain?.range ?? 1) * product("range"), 1),
    cooldown: rounded(cooldown * product("cooldown"), 3),
    effect: strengthened(effect, (gain?.power ?? 1) * product("power")),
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
