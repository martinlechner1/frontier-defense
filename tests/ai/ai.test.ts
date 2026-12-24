import { assert, assertEquals } from "@std/assert";
import { createRun, reachable, travel } from "../../src/sim/run.ts";
import { createRandom, practiceBattle } from "../../scripts/ai/battles.ts";
import { fight } from "../../scripts/ai/fighter.ts";
import { outplay } from "../../scripts/ai/planner.ts";
import { factsOf, playRun } from "../../scripts/ai/runner.ts";
import { shippedContent } from "../content/play.ts";

const content = shippedContent();

Deno.test("the same habits always play a battle in the same way", () => {
  const battle = practiceBattle(content, 3);
  assertEquals(battle, practiceBattle(content, 3));
  assertEquals(fight(content, battle, {}), fight(content, battle, {}));
});

Deno.test("playing battles out in advance never makes the result worse", () => {
  for (const seed of [1, 2, 4]) {
    const battle = practiceBattle(content, seed);
    const plain = fight(content, battle, {});
    const planned = outplay(content, battle, {}, 4, createRandom(seed));
    assert(planned.vault >= plain.vault);
    assert(planned.tries <= 4);
  }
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
  const style = { habits: {}, values: { vault: 1, unlocks: 1 }, tries: 1, curiosity: 0 };
  const report = playRun(content, 11, style);
  assertEquals(report, playRun(content, 11, style));
  assertEquals(report.facts.length, report.reached);
  assertEquals(report.won, report.vault > 0);
});
