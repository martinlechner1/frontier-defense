import bandits from "../data/bandits.json" with { type: "json" };
import map from "../data/map.json" with { type: "json" };
import round from "../data/round.json" with { type: "json" };
import towers from "../data/towers.json" with { type: "json" };
import waves from "../data/waves.json" with { type: "json" };
import type { RawFiles } from "./sim/content.ts";

/** The game data as shipped, not yet validated. */
export const files: RawFiles = { bandits, map, round, towers, waves };
