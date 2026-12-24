import type { BanditType, Content, WaveGroup } from "./content.ts";

/** The types a wave brings and how many of each. */
export function previewWave(
  content: Content,
  wave: WaveGroup[] = [],
): { type: BanditType; count: number }[] {
  const counts = new Map<string, number>();
  for (const { bandit, count } of wave) counts.set(bandit, (counts.get(bandit) ?? 0) + count);
  return [...counts].map(([id, count]) => ({
    type: content.bandits.find((bandit) => bandit.id === id)!,
    count,
  }));
}

/** The first wave that brings a type, counted from 1, or 0 if none does. */
export function firstWaveOf(waves: WaveGroup[][], bandit: string): number {
  return waves.findIndex((wave) => wave.some((group) => group.bandit === bandit)) + 1;
}
