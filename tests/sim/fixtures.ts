import { type Content, type RawFiles, validateContent } from "../../src/sim/content.ts";
import {
  createRound,
  type GameEvent,
  type Round,
  step,
  STEPS_PER_SECOND,
} from "../../src/sim/round.ts";

const level = (price: number, amount: number) => ({
  price,
  description: "Better than before.",
  range: 2,
  cooldown: 1,
  flightTime: 0.1,
  effect: { kind: "damage", amount } as Record<string, unknown>,
});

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
        upgrade: level(40, 20),
        specialisations: [
          { id: "fan", name: "Fan shooter", ...level(60, 25) },
          { id: "marksman", name: "Marksman", ...level(70, 60) },
        ],
      },
    ],
    bandits: [
      {
        id: "bandit",
        name: "Bandit",
        description: "An ordinary bandit.",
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
    // So little interest that other tests with small amounts of cash never receive any.
    round: { cash: 100, vault: 200, refundShare: 0.7, interest: { share: 0.001, limit: 50 } },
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

// deno-lint-ignore no-explicit-any
type Loose = any;

/** Adds a second bandit type with the given traits and lets the first wave consist of it. */
export function withOutlaw(traits: Loose, count = 1) {
  return (files: Loose) => {
    files.bandits.push({ ...files.bandits[0], id: "outlaw", name: "Outlaw", ...traits });
    files.waves[0] = [{ bandit: "outlaw", count, interval: 1, delay: 0 }];
  };
}
