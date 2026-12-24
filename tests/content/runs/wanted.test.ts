import { testTaste } from "./runs.ts";

testTaste("a player who always chases wanted gangs", (stop) => stop.kind === "wanted");
