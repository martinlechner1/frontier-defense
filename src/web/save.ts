/** Keeps the current run on the device, and whether the player knows the game. Nothing else. */

import { type Content, linesOf, STOPS } from "../sim/content.ts";
import type { Stop } from "../sim/overworld.ts";
import { emptyTally, type Run } from "../sim/run.ts";

const KEY = "frontier-defense-run";
const PLAYER_KEY = "frontier-defense-player";
const PHASES = ["travelling", "battle", "reward", "won", "lost"];

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** The storage of the browser. Some browsers do not even allow asking for it. */
export function openStore(): Store {
  let store: Store = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  try {
    store = localStorage;
  } catch {
    // The game works without it.
  }
  return store;
}

/** Call it after every change of the run. A run that has ended is removed. */
export function writeRun(storage: Store, run: Run) {
  try {
    if (run.phase === "won" || run.phase === "lost") storage.removeItem(KEY);
    else storage.setItem(KEY, JSON.stringify(run));
  } catch {
    // Without storage, for example in a private window, the game still works.
  }
}

export function readRun(storage: Store, content: Content): { run?: Run; isOutdated?: true } {
  try {
    const text = storage.getItem(KEY);
    if (text === null) return {};
    const run = parseRun(text, content);
    if (run) return { run };
    storage.removeItem(KEY);
    return { isOutdated: true };
  } catch {
    return {};
  }
}

/** Whether nobody has seen the explanation on this device. */
export function isNewPlayer(storage: Store): boolean {
  try {
    return storage.getItem(PLAYER_KEY) === null;
  } catch {
    // It could not be remembered, so it would come back with every visit.
    return false;
  }
}

export function rememberPlayer(storage: Store) {
  try {
    storage.setItem(PLAYER_KEY, "knows the game");
  } catch {
    // Without storage, the game still works.
  }
}

/** Returns nothing if the text is no run or does not fit the game data any more. */
function parseRun(text: string, content: Content): Run | undefined {
  try {
    const run = JSON.parse(text) as Run;
    if (!fits(run, content)) return undefined;
    // Runs from before the numbers at the end go on, and count from now on.
    run.tally ??= emptyTally();
    return run;
  } catch {
    return undefined;
  }
}

function fits(run: Run, content: Content): boolean {
  const { towers, maps, gangs, events, run: { bonuses, buffs, vault, waves } } = content;
  const has = (list: { id: string }[], id: string) => list.some((entry) => entry.id === id);
  const hasWaves = (kind: Stop["kind"], count: number) => {
    if (kind === "town" || kind === "camp") return false;
    const [least, most] = kind === "hideout"
      ? [waves.hideout, waves.hideout]
      : waves[kind === "wanted" ? "wanted" : "skirmish"];
    return least <= count && count <= most;
  };
  const upgrades = towers.flatMap(linesOf).flat();
  return PHASES.includes(run.phase) &&
    run.vault > 0 && run.vault <= vault &&
    Number.isInteger(run.nuggets) && run.nuggets >= 0 &&
    run.unlocked.every((id) => has(upgrades, id)) &&
    run.bonuses.every((id) => has(bonuses, id)) &&
    run.buffs.every(({ tower, buff }) => has(upgrades, tower) && has(buffs, buff)) &&
    run.path.every((id) => run.stops[id] !== undefined) &&
    Array.isArray(run.bought) &&
    run.stops.at(-1)?.column === STOPS - 1 &&
    run.stops.every(({ battle, next, offers, kind, event }) =>
      (kind === "hideout" || next.length > 0) &&
      next.every((id) => run.stops[id] !== undefined) &&
      (!battle ||
        has(gangs, battle.gang) && has(maps, battle.map) && hasWaves(kind, battle.waves)) &&
      (event === undefined || has(events, event)) &&
      offers.every((offer) =>
        offer.kind === "line"
          ? offer.towers.every((id) => has(upgrades, id))
          : offer.kind === "bonus"
          ? has(bonuses, offer.bonus)
          : offer.kind === "buff"
          ? has(buffs, offer.buff)
          : true
      )
    );
}
