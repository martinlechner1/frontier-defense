import type { BanditType, Content } from "./content.ts";

/** The types a wave brings and how many of each. Waves are counted from 1. */
export function previewWave(content: Content, wave: number): { type: BanditType; count: number }[] {
  const counts = new Map<string, number>();
  for (const { bandit, count } of content.waves[wave - 1] ?? []) {
    counts.set(bandit, (counts.get(bandit) ?? 0) + count);
  }
  return [...counts].map(([id, count]) => ({
    type: content.bandits.find((bandit) => bandit.id === id)!,
    count,
  }));
}

/** The first wave that brings a type, or 0 if none does. */
export function firstWaveOf(content: Content, bandit: string): number {
  return content.waves.findIndex((wave) => wave.some((group) => group.bandit === bandit)) + 1;
}
