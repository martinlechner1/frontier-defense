/** The practice battle: shows new players what to tap. Reads the battle and never changes it. */

import type { Content } from "../sim/content.ts";
import { bestSpots } from "../sim/reach.ts";
import { type Battle, isOver, type Round, trainingPrice } from "../sim/round.ts";
import { battleOf, createRun, reachable, travel } from "../sim/run.ts";
import { optionsFor, towerAt } from "./options.ts";
import type { Selection } from "./selection.ts";

/** What a hint can point at on the map. */
export type MapTarget =
  | { kind: "trail" }
  | { kind: "spot" | "tower"; spot: string };

/** What a hint points at. */
export type Target =
  | MapTarget
  /** One of the buttons in the panel of a spot. */
  | { kind: "option"; option: string }
  /** Something with this id on the page. */
  | { kind: "button"; id: "confirm" | "start-wave" | "cash" };

export interface Hint {
  text: string;
  target: Target;
}

export interface Guide {
  /** The player tapped somewhere in the battle. */
  tap(): void;
  /** What fits right now. Nothing means that the practice is over. */
  next(round: Round, selection: Selection): Hint | undefined;
}

/** Any run will do, as only its numbers for the first battle count. */
const SEED = 24;
/** An easy map with ordinary bandits. What a run begins with changes with every new map or gang. */
const EASY = { map: "prairie", gang: "drifters" };
/** The second one is never fought. It only leaves the player time to train a tower. */
const WAVES = 2;
/** With fewer, gold is stolen in the first wave of some maps. */
const TOWERS = 2;

/** A first battle like that of any run. */
export function practiceBattle(content: Content): Battle {
  const run = createRun(content, SEED);
  const [first] = reachable(run);
  travel(run, first!.id);
  run.stops = run.stops.map((stop) =>
    stop.id === first!.id ? { ...stop, battle: { ...stop.battle!, ...EASY } } : stop
  );
  const battle = battleOf(content, run);
  return { ...battle, waves: battle.waves.slice(0, WAVES) };
}

export function createGuide(content: Content, { map }: Battle): Guide {
  const [gunslinger] = content.towers;
  const spots = bestSpots(map, gunslinger!.range);
  let hasSeenTrail = false;

  function build(round: Round, selection: Selection): Hint {
    if (selection.spot === undefined || towerAt(round, selection.spot)) {
      return {
        text: round.towers.length === 0
          ? "Tap here to build a tower."
          : "One is not enough. Build another one.",
        target: { kind: "spot", spot: spots.find((id) => !towerAt(round, id))! },
      };
    }
    const chosen = optionsFor(round, selection.spot).find(({ id }) => id === selection.choice);
    if (chosen?.missing === 0) {
      return { text: "Now build it.", target: { kind: "button", id: "confirm" } };
    }
    return {
      text: `Take the ${gunslinger!.name}.`,
      target: { kind: "option", option: `build:${gunslinger!.id}` },
    };
  }

  function beforeWave(round: Round, selection: Selection): Hint {
    if (!hasSeenTrail) {
      return {
        text: "Outlaws ride along here to your bank. Stop them.",
        target: { kind: "trail" },
      };
    }
    if (round.towers.length < TOWERS && round.cash >= gunslinger!.price) {
      return build(round, selection);
    }
    return { text: "Ready? Let them come.", target: { kind: "button", id: "start-wave" } };
  }

  /** There is always one, as it also is the way out of the practice. */
  function duringWave(round: Round, selection: Selection): Hint {
    const [tower] = round.towers;
    if (!tower && round.cash >= gunslinger!.price) return build(round, selection);
    if (tower && round.tally.stopped === 0) {
      return {
        text: "Your towers shoot by themselves.",
        target: { kind: "tower", spot: tower.spot.id },
      };
    }
    return {
      text: "Every outlaw you stop pays. You can also build now.",
      target: { kind: "button", id: "cash" },
    };
  }

  function afterWave(round: Round, selection: Selection): Hint | undefined {
    const { towers, cash } = round;
    const tower = towers.find((tower) => (trainingPrice(tower) ?? Infinity) <= cash);
    if (!tower || towers.some(({ level }) => level > 1)) return undefined;
    const training = optionsFor(round, selection.spot).find(({ id }) => id === "train");
    if (training?.missing !== 0) {
      return {
        text: "Tap a tower to make it stronger.",
        target: { kind: "tower", spot: tower.spot.id },
      };
    }
    return selection.choice === "train"
      ? { text: "Now train it.", target: { kind: "button", id: "confirm" } }
      : { text: `Choose ${training.name}.`, target: { kind: "option", option: "train" } };
  }

  return {
    tap: () => hasSeenTrail = true,
    next(round, selection) {
      if (isOver(round) || round.wave > 1) return undefined;
      if (round.phase === "wave") return duringWave(round, selection);
      return round.wave === 0 ? beforeWave(round, selection) : afterWave(round, selection);
    },
  };
}
