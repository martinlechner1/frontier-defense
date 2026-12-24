import { testTaste } from "./runs.ts";

testTaste("a player who avoids wanted gangs", (stop) => stop.kind !== "wanted");
