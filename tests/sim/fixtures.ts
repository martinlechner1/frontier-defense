import { type Content, type RawFiles, validateContent } from "../../src/sim/content.ts";
import {
  createRound,
  type GameEvent,
  type Round,
  step,
  STEPS_PER_SECOND,
} from "../../src/sim/round.ts";

/** Valid raw files with round numbers. Tests change single values. */
export function rawFiles() {
  return {
    towers: [
      {
        id: "gunslinger",
        name: "Gunslinger",
        description: "Hits one bandit at a time.",
        price: 50,
        range: 2,
        cooldown: 1,
        flightTime: 0.1,
        effect: { kind: "damage", amount: 10 } as Record<string, unknown>,
        look: { sprite: "gunslinger", color: "#b5522b" },
      },
    ],
    bandits: [
      {
        id: "bandit",
        name: "Bandit",
        health: 30,
        speed: 1,
        bounty: 8,
        theft: 50,
        look: { sprite: "bandit", color: "#3b3b3b" },
      },
    ],
    waves: [
      [{ bandit: "bandit", count: 2, interval: 1, delay: 0 }],
      [{ bandit: "bandit", count: 1, interval: 1, delay: 0.5 }],
    ],
    map: {
      width: 16,
      height: 9,
      trail: [[0, 2], [10, 2]],
      spots: [{ id: "a", x: 5, y: 3 }, { id: "b", x: 8, y: 3 }],
    },
    round: { cash: 100, vault: 200, refundShare: 0.7 },
  };
}

export function contentFrom(files: RawFiles): Content {
  const result = validateContent(files);
  if ("errors" in result) throw new Error(result.errors.join("\n"));
  return result.content;
}

/** Starts a round after changing the raw files, by default without changes. */
export function newRound(change: (files: ReturnType<typeof rawFiles>) => void = () => {}): Round {
  const files = rawFiles();
  change(files);
  return createRound(contentFrom(files));
}

/** Runs the given number of seconds and returns everything that happened. */
export function run(round: Round, seconds: number): GameEvent[] {
  const events: GameEvent[] = [];
  for (let i = 0; i < Math.round(seconds * STEPS_PER_SECOND); i++) events.push(...step(round));
  return events;
}

/** Runs until the current wave is over. */
export function finishWave(round: Round): GameEvent[] {
  const events: GameEvent[] = [];
  for (let i = 0; round.phase === "wave"; i++) {
    if (i > 100_000) throw new Error("the wave does not end");
    events.push(...step(round));
  }
  return events;
}
