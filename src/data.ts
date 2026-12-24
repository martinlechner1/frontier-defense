import bandits from "../data/bandits.json" with { type: "json" };
import events from "../data/events.json" with { type: "json" };
import gangs from "../data/gangs.json" with { type: "json" };
import maps from "../data/maps.json" with { type: "json" };
import run from "../data/run.json" with { type: "json" };
import towers from "../data/towers.json" with { type: "json" };
import type { RawFiles } from "./sim/content.ts";

/** The game data as shipped, not yet validated. */
export const files: RawFiles = { bandits, events, gangs, maps, run, towers };
