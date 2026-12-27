import { assert, assertEquals } from "@std/assert";
import type { Stop } from "../../src/sim/overworld.ts";
import { createRun, reachable, travel } from "../../src/sim/run.ts";
import { practiceBattle } from "../../scripts/ai/battles.ts";
import { fight } from "../../scripts/ai/fighter.ts";
import { type Luck, redraw } from "../../scripts/ai/luck.ts";
import { factsOf, playRun } from "../../scripts/ai/runner.ts";
import { type Variation, variationsOf } from "../../scripts/ai/variations.ts";
import { shippedContent } from "../content/play.ts";

const content = shippedContent();

Deno.test("the same habits always play a battle in the same way", () => {
  const battle = practiceBattle(content, 3);
  assertEquals(battle, practiceBattle(content, 3));
  assertEquals(fight(content, battle, {}), fight(content, battle, {}));
});

Deno.test("the player does not know what a mystery hides", () => {
  let mysteries = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const run = createRun(content, seed);
    for (const stop of run.stops.filter(({ kind }) => kind === "mystery")) {
      const { battle: _battle, event: _event, ...rest } = stop;
      const bare = { ...rest, offers: [], luck: 0 };
      const stops = run.stops.map((other) => other.id === stop.id ? bare : other);
      assertEquals(factsOf(content, run, stop), factsOf(content, { ...run, stops }, bare));
      mysteries++;
    }
  }
  assert(mysteries > 20);
});

Deno.test("a stop shows the player only facts that are on the overworld", () => {
  const run = createRun(content, 5);
  const [first] = reachable(run);
  travel(run, first!.id);
  const names = Object.keys(factsOf(content, run, first!));
  assertEquals(names.filter((name) => /offer|luck|reward/.test(name)), []);
});

Deno.test("a run that chooses by values is complete and repeatable", () => {
  const style = { habits: {}, values: { vault: 1, unlocks: 1 }, curiosity: 0 };
  const report = playRun(content, 11, style);
  assertEquals(report, playRun(content, 11, style));
  assertEquals(report.facts.length, report.reached);
  assertEquals(report.won, report.vault > 0);
});

Deno.test("drawing one part of the luck anew leaves the others as they are", () => {
  const { stops } = createRun(content, 8);
  const without = (luck: Luck, hide: (stop: Stop) => unknown) => {
    const changed = redraw(content, stops, 8, luck);
    assertEquals(changed.map(hide), stops.map(hide));
    assert(JSON.stringify(changed) !== JSON.stringify(stops), luck);
  };
  without("maps", ({ battle, ...rest }) => ({ ...rest, gang: battle?.gang, waves: battle?.waves }));
  without("gangs", ({ battle, ...rest }) => ({ ...rest, map: battle?.map, waves: battle?.waves }));
  without("dice", ({ luck: _luck, event: _event, ...rest }) => rest);
  without("offers", ({ offers, ...rest }) => ({ ...rest, offers: offers.map(({ kind }) => kind) }));
  assertEquals(redraw(content, stops, 8), stops);
});

Deno.test("battles are compared on every map and against every possible gang, without changing the run", () => {
  const style = { habits: {}, curiosity: 0 };
  const found: Variation[] = [];
  let wanted: Stop | undefined;
  // Some runs end before a battle that is compared.
  for (const seed of [11, 12, 13]) {
    const watched = playRun(content, seed, style, undefined, (run, stop) => {
      if (stop.kind === "wanted") wanted = stop;
      found.push(...variationsOf(content, run, stop, {}));
    });
    assertEquals(watched, playRun(content, seed, style));
  }
  for (const same of Map.groupBy(found, (v) => v.battle + v.changed).values()) {
    const names = same.map((v) => v.changed === "map" ? v.map : v.gang);
    assertEquals(new Set(names).size, names.length);
    if (same[0]!.changed === "map") assertEquals(names.length, content.maps.length);
  }
  if (wanted) assert(found.some((v) => v.changed === "gang" && v.gang === wanted!.battle!.gang));
  assert(found.length > 0);
});
