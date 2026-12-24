import { assert, assertEquals } from "@std/assert";
import type { Stop } from "../../src/sim/overworld.ts";
import {
  battleOf,
  createRun,
  finishBattle,
  giveUp,
  reachable,
  rewardsAt,
  type Run,
  takeReward,
  travel,
} from "../../src/sim/run.ts";
import { contentFrom, gameFiles, rawFiles } from "./fixtures.ts";

const content = contentFrom(gameFiles(rawFiles()));

const stop = (id: number, change: Partial<Stop>): Stop => ({
  id,
  column: id,
  row: 0,
  kind: "skirmish",
  next: [id + 1],
  battle: { gang: "gang", map: "plain", waves: 2 },
  offers: [{ kind: "line", towers: ["pete", "fan"] }],
  gold: 0,
  ...change,
});

/** A run with a single path and known rewards. */
function testRun(changes: Partial<Stop>[] = []): Run {
  const run = createRun(content, 1);
  run.stops = Array.from({ length: 6 }, (_, id) => stop(id, changes[id] ?? {}));
  run.stops[5] = stop(5, { kind: "hideout", next: [], offers: [] });
  return run;
}

function win(run: Run, vault = run.vault) {
  const id = reachable(run)[0]!.id;
  assertEquals(travel(run, id), { ok: true });
  if (run.phase === "battle") finishBattle(content, run, vault);
}

Deno.test("a run starts with a full vault and without unlocks", () => {
  const run = createRun(content, 5);
  assertEquals([run.phase, run.vault, run.unlocked, run.path], ["travelling", 200, [], []]);
  assertEquals(reachable(run).map((stop) => stop.column), reachable(run).map(() => 0));
});

Deno.test("only connected stops can be chosen", () => {
  const run = testRun();
  assertEquals(travel(run, 1), { ok: false, reason: "no trail leads there" });
  win(run);
  takeReward(content, run, 0);
  assertEquals(reachable(run).map((stop) => stop.id), [1]);
  assertEquals(travel(run, 0).ok, false);
  assertEquals(run.path, [0]);
});

Deno.test("a battle uses the vault, the cash of the stop and the unlocks of the run", () => {
  const run = testRun();
  win(run, 120);
  takeReward(content, run, 0);
  travel(run, 1);
  const battle = battleOf(content, run);
  assertEquals([battle.vault, battle.cash, battle.waves.length], [120, 100, 2]);
  assertEquals([battle.unlocked, battle.map.id], [["pete"], "plain"]);
});

Deno.test("a line gives its next step that is still locked", () => {
  const run = testRun();
  const names = () => rewardsAt(content, run, run.stops[1]!);
  assertEquals(names(), [{ kind: "upgrade", tower: "pete" }]);
  run.unlocked = ["pete"];
  assertEquals(names(), [{ kind: "upgrade", tower: "fan" }]);
  run.unlocked = ["pete", "fan"];
  assertEquals(names(), [{ kind: "gold", amount: 10 }]);
});

Deno.test("two lines never offer the same upgrade twice", () => {
  const lines = [["pete", "fan"], ["pete", "double"]].map((towers) => ({
    kind: "line" as const,
    towers,
  }));
  const run = testRun([{ offers: lines }]);
  assertEquals(rewardsAt(content, run, run.stops[0]!), [{ kind: "upgrade", tower: "pete" }]);
  run.unlocked = ["pete"];
  assertEquals(rewardsAt(content, run, run.stops[0]!).length, 2);
});

Deno.test("the player takes exactly one reward before travelling on", () => {
  const run = testRun();
  win(run);
  assertEquals(run.phase, "reward");
  assertEquals(travel(run, 1), { ok: false, reason: "you cannot travel now" });
  assertEquals(takeReward(content, run, 3), { ok: false, reason: "unknown reward" });
  assertEquals(takeReward(content, run, 0), { ok: true });
  assertEquals([run.unlocked, run.phase], [["pete"], "travelling"]);
  assertEquals(takeReward(content, run, 0), { ok: false, reason: "there is no reward now" });
});

Deno.test("a wanted gang also pays gold, but the vault is never fuller than at the start", () => {
  const run = testRun([{ kind: "wanted", gold: 20 }, { kind: "wanted", gold: 20 }]);
  win(run, 100);
  assertEquals(run.vault, 120);
  takeReward(content, run, 0);
  win(run, 195);
  assertEquals(run.vault, 200);
});

Deno.test("a town has no battle and lets the player choose", () => {
  const town: Partial<Stop> = {
    kind: "town",
    battle: undefined,
    offers: [{ kind: "gold", amount: 80 }, { kind: "line", towers: ["marksman"] }],
  };
  const run = testRun([{}, town]);
  win(run, 50);
  takeReward(content, run, 0);
  win(run);
  assertEquals(run.phase, "reward");
  takeReward(content, run, 0);
  assertEquals([run.vault, run.unlocked], [130, ["pete"]]);
});

Deno.test("bonuses count in every later battle and are offered only once", () => {
  const bonus = (id: string): Partial<Stop> => ({ offers: [{ kind: "bonus", bonus: id }] });
  const run = testRun([bonus("purse"), bonus("banker"), bonus("purse")]);
  for (let i = 0; i < 2; i++) {
    win(run);
    takeReward(content, run, 0);
  }
  assertEquals(rewardsAt(content, run, run.stops[2]!), [{ kind: "gold", amount: 10 }]);
  travel(run, 2);
  const battle = battleOf(content, run);
  assertEquals([battle.cash, battle.interest], [130, { share: 0.001 + 0.05, limit: 50 }]);
});

Deno.test("an empty vault ends the run", () => {
  const run = testRun();
  win(run, 0);
  assertEquals([run.phase, reachable(run)], ["lost", []]);
});

Deno.test("surviving the hideout wins the run", () => {
  const run = testRun();
  for (let i = 0; i < 5; i++) {
    win(run);
    takeReward(content, run, 0);
  }
  win(run, 1);
  assertEquals([run.phase, run.vault, run.path.length], ["won", 1, 6]);
});

Deno.test("a run can be given up between battles and in one", () => {
  const run = testRun();
  giveUp(run);
  assertEquals(run.phase, "lost");
  const other = testRun();
  travel(other, 0);
  giveUp(other);
  assertEquals(other.phase, "lost");
  assert(!travel(other, 1).ok);
});
