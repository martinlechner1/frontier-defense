import { type Content, type RawFiles, validateContent } from "../../src/sim/content.ts";
import { linesOf } from "../../src/sim/content.ts";
import {
  type Battle,
  createRound,
  type GameEvent,
  type Round,
  step,
  STEPS_PER_SECOND,
} from "../../src/sim/round.ts";

export interface RawTower {
  id: string;
  name: string;
  description: string;
  price: number;
  training: number[];
  range: number;
  cooldown: number;
  flightTime: number;
  effect: Record<string, unknown>;
  look: { sprite: string; color: string };
  upgrades?: RawTower[];
}

const tower = (id: string, price: number, amount: number, upgrades?: RawTower[]): RawTower => ({
  id,
  name: id,
  description: `This is the ${id}.`,
  price,
  training: [30, 60],
  range: 2,
  cooldown: 1,
  flightTime: 0.1,
  effect: { kind: "damage", amount },
  look: { sprite: "gunslinger", color: "#b5522b" },
  ...(upgrades && { upgrades }),
});

/** The parts of a single battle, with round numbers. Tests change single values. */
export function rawFiles() {
  return {
    towers: [
      tower("gunslinger", 50, 10, [
        tower("pete", 40, 20, [tower("fan", 60, 25), tower("double", 70, 60)]),
        tower("marksman", 45, 30),
      ]),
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
    round: {
      cash: 100,
      vault: 200,
      refundShare: 0.7,
      bountyLoss: 0,
      interest: { share: 0.001, limit: 50 },
    },
  };
}

export type BattleFiles = ReturnType<typeof rawFiles>;

/** The complete game files around such a battle. All stops are the same. */
export function gameFiles({ towers, bandits, waves, map, round }: BattleFiles) {
  return {
    towers,
    bandits,
    maps: [{
      id: "plain",
      name: "Plain",
      look: { ground: "#dca866", trail: "#c99257", scenery: "prairie" },
      ...map,
    }],
    gangs: [{
      id: "gang",
      name: "The gang",
      look: { sprite: "bandit", color: "#3f3a44" },
      from: 1,
      to: 15,
      waves,
    }],
    run: {
      vault: round.vault,
      refundShare: round.refundShare,
      interest: round.interest,
      stops: Array.from({ length: 15 }, () => ({
        cash: round.cash,
        strength: 1,
        health: 1,
        bossHealth: 1,
        bountyLoss: round.bountyLoss,
      })),
      levels: [{ power: 1.5, range: 1.1 }, { power: 2, range: 1.25 }],
      waveGrowth: 0,
      finale: { skirmish: [0, 0], wanted: 0 },
      minibosses: [] as { wave: number; bandit: string }[],
      skirmishStrength: 1,
      wantedStrength: 1.5,
      waves: { skirmish: [1, 1], wanted: [1, 1], hideout: 1 },
      gold: { camp: 80, doctor: 50 },
      nuggets: { skirmish: 10, wanted: 30, clean: 5, instead: 8 },
      prices: { first: 40, second: 60, bonus: 30, buff: 25, doctor: 20 },
      frequency: { skirmish: 5, wanted: 2, town: 1, camp: 1, mystery: 2 },
      ambush: 0.25,
      stars: { one: 75, two: 35, three: 0 },
      buffs: [
        { id: "power", name: "Power", power: 1.5 },
        { id: "sights", name: "Sights", range: 1.2 },
        { id: "hands", name: "Hands", cooldown: 0.5 },
      ],
      bonuses: [
        { id: "purse", name: "Purse", description: "More cash.", cash: 30 },
        { id: "banker", name: "Banker", description: "More interest.", interest: 0.05 },
      ],
    },
    events: [
      {
        id: "cards",
        name: "Card game",
        text: "Two strangers deal.",
        choices: [
          { name: "Play", nuggets: -50, bet: { chance: 0.5, nuggets: 120 } },
          { name: "Learn", nuggets: -20, gains: "unlock" },
          { name: "Trade", gains: "bonus" },
          { name: "Pawn", gold: -60, nuggets: 40 },
          { name: "Ride on" },
        ],
      },
    ],
  };
}

export function contentFrom(files: RawFiles): Content {
  const result = validateContent(files);
  if ("errors" in result) throw new Error(result.errors.join("\n"));
  return result.content;
}

/** Starts a battle after changing its files, by default without changes. Everything is unlocked. */
export function newRound(
  change: (files: BattleFiles) => void = () => {},
  unlocked?: string[],
): Round {
  const files = rawFiles();
  change(files);
  const content = contentFrom(gameFiles(files));
  const battle: Battle = {
    ...files.round,
    map: content.maps[0]!,
    waves: files.waves,
    buffs: [],
    unlocked: unlocked ?? content.towers.flatMap(linesOf).flat().map((tower) => tower.id),
  };
  return createRound(content, battle);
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
