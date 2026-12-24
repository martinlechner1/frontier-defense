import { assert, assertEquals } from "@std/assert";
import type { Stop } from "../../src/sim/overworld.ts";
import {
  battleOf,
  choicesAt,
  choose,
  createRun,
  finishBattle,
  giveUp,
  leave,
  reachable,
  type Run,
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
  luck: 0,
  ...change,
});

/** What the player would get at a stop, for free. */
const gainsAt = (run: Run, id: number) =>
  choicesAt(content, run, run.stops[id]!).flatMap((choice) => choice.gains);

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
  choose(content, run, 0);
  assertEquals(reachable(run).map((stop) => stop.id), [1]);
  assertEquals(travel(run, 0).ok, false);
  assertEquals(run.path, [0]);
});

Deno.test("a battle uses the vault, the cash of the stop and the unlocks of the run", () => {
  const run = testRun();
  win(run, 120);
  choose(content, run, 0);
  travel(run, 1);
  const battle = battleOf(content, run);
  assertEquals([battle.vault, battle.cash, battle.waves.length], [120, 100, 2]);
  assertEquals([battle.unlocked, battle.map.id], [["pete"], "plain"]);
});

Deno.test("a battle uses the shrinking bounties of its stop (FR-021 of 008)", () => {
  const game = gameFiles(rawFiles());
  game.run.stops.forEach((stop, i) => stop.bountyLoss = i / 100);
  const run = testRun();
  travel(run, 0);
  assertEquals(battleOf(contentFrom(game), run).bountyLoss, 0);
  finishBattle(content, run, 200);
  choose(content, run, 0);
  travel(run, 1);
  assertEquals(battleOf(contentFrom(game), run).bountyLoss, 0.01);
});

Deno.test("a line gives its next step that is still locked", () => {
  const run = testRun();
  const first = () => gainsAt(run, 1)[0];
  assertEquals(first(), { kind: "upgrade", tower: "pete" });
  run.unlocked = ["pete"];
  assertEquals(first(), { kind: "upgrade", tower: "fan" });
});

Deno.test("there are always two different options after a battle (FR-015 of 008)", () => {
  const run = testRun([{
    offers: [{ kind: "line", towers: ["pete", "fan"] }, { kind: "line", towers: ["marksman"] }],
  }]);
  const towers = () =>
    gainsAt(run, 0).map((gain) => gain.kind === "upgrade" ? gain.tower : gain.kind);
  assertEquals(towers(), ["pete", "marksman"]);
  // Another line steps in for one that is used up, and then a bonus and nuggets.
  run.unlocked = ["marksman"];
  assertEquals(towers(), ["pete", "bonus"]);
  run.unlocked = ["marksman", "pete"];
  assertEquals(towers(), ["fan", "double"]);
  run.unlocked = ["marksman", "pete", "fan"];
  assertEquals(towers(), ["double", "bonus"]);
  run.unlocked = ["marksman", "pete", "fan", "double"];
  assertEquals(towers(), ["bonus", "bonus"]);
  run.bonuses = ["purse"];
  assertEquals(towers(), ["bonus", "nuggets"]);
  run.bonuses = ["purse", "banker"];
  assertEquals(towers(), ["nuggets"]);
});

const wantedStop = (luck: number): Partial<Stop> => ({ kind: "wanted", luck });

Deno.test("a beaten wanted gang makes a random tower stronger for good (FR-017 of 008)", () => {
  // Three types can be used, so the luck decides between them, and what is left between the buffs.
  for (const [luck, tower, buff] of [[0, "pete", "power"], [0.65, "fan", "hands"]] as const) {
    const run = testRun([wantedStop(luck), wantedStop(luck)]);
    run.unlocked = ["pete", "fan", "marksman"];
    win(run);
    assertEquals(run.buffs, [{ tower, buff }]);
    choose(content, run, 0);
    travel(run, 1);
    assertEquals(battleOf(content, run).buffs, run.buffs);
    finishBattle(content, run, 100);
    assertEquals(run.buffs.length, 2);
  }
});

Deno.test("a base tower gets the buff only while nothing is unlocked (FR-017 of 008)", () => {
  const run = testRun([wantedStop(0)]);
  win(run);
  assertEquals(run.buffs, [{ tower: "gunslinger", buff: "power" }]);
});

Deno.test("only a beaten wanted gang gives a buff", () => {
  const run = testRun([{}, wantedStop(0)]);
  win(run);
  choose(content, run, 0);
  win(run, 0);
  assertEquals([run.phase, run.buffs], ["lost", []]);
});

Deno.test("the player takes exactly one reward before travelling on", () => {
  const run = testRun();
  win(run);
  assertEquals(run.phase, "reward");
  assertEquals(travel(run, 1), { ok: false, reason: "you cannot travel now" });
  assertEquals(choose(content, run, 3), { ok: false, reason: "unknown choice" });
  assertEquals(choose(content, run, 0), { ok: true });
  assertEquals([run.unlocked, run.phase], [["pete"], "travelling"]);
  assertEquals(choose(content, run, 0), { ok: false, reason: "there is nothing to choose now" });
});

Deno.test("won battles pay nuggets, more for a wanted gang or if nothing was stolen (FR-002 of 009)", () => {
  const run = testRun([{}, {}, { kind: "wanted" }, { kind: "wanted" }]);
  const paid = [run.vault, 150, 150, 140].map((vault) => {
    const before = run.nuggets;
    win(run, vault);
    choose(content, run, 0);
    return run.nuggets - before;
  });
  assertEquals(paid, [15, 10, 35, 30]);
  // Only camps, doctors and events fill the vault (FR-005 of 009).
  assertEquals(run.vault, 140);
});

Deno.test("neither a lost battle nor the hideout pays nuggets (FR-002 of 009)", () => {
  const lost = testRun();
  win(lost, 0);
  const won = testRun([{ kind: "hideout", next: [], offers: [] }]);
  win(won);
  assertEquals([lost.phase, lost.nuggets, won.phase, won.nuggets], ["lost", 0, "won", 0]);
});

const town: Partial<Stop> = {
  kind: "town",
  battle: undefined,
  offers: [
    { kind: "line", towers: ["pete", "fan"] },
    { kind: "line", towers: ["marksman"] },
    { kind: "bonus", bonus: "purse" },
    { kind: "buff", buff: "sights" },
    { kind: "gold", amount: 50 },
  ],
};
/** A run in a town that is its first stop. */
function inTown(nuggets: number, vault = 200): Run {
  const run = testRun([town]);
  Object.assign(run, { nuggets, vault });
  travel(run, 0);
  return run;
}
const costs = (run: Run) => choicesAt(content, run, run.stops[0]!).map((choice) => choice.cost);

Deno.test("a town takes nuggets and leaves the vault alone (FR-003 of 009)", () => {
  const run = inTown(100, 150);
  assertEquals(costs(run), [40, 40, 30, 25, 20]);
  assertEquals(choose(content, run, 1).ok, true);
  assertEquals([run.phase, run.nuggets, run.vault], ["reward", 60, 150]);
  assertEquals([run.unlocked, costs(run)], [["marksman"], [40, 30, 25, 20]]);
  assertEquals(choose(content, run, 0).ok, true);
  assertEquals(choose(content, run, 0), { ok: false, reason: "you do not have enough nuggets" });
  // All nuggets may be spent.
  assertEquals(run.nuggets, 20);
  assertEquals(choose(content, run, 2).ok, true);
  assertEquals([run.nuggets, run.vault], [0, 200]);
  assertEquals(leave(run), { ok: true });
  assertEquals([run.phase, reachable(run)[0]?.id], ["travelling", 1]);
});

Deno.test("what was bought in a town is sold out, also the next step of its line (FR-008)", () => {
  const run = inTown(100);
  choose(content, run, 0);
  assertEquals(gainsAt(run, 0).map(({ kind }) => kind), ["upgrade", "bonus", "buff", "gold"]);
  assertEquals(gainsAt(run, 0)[0], { kind: "upgrade", tower: "marksman" });
});

Deno.test("the doctor has nothing to do for a full vault (US2 of 009)", () => {
  const run = inTown(100);
  assertEquals(choose(content, run, 4), { ok: false, reason: "the vault is full" });
  assertEquals([run.nuggets, run.bought], [100, []]);
});

Deno.test("the gunsmith improves a tower that the player chooses (FR-004 of 009)", () => {
  const run = inTown(100);
  run.unlocked = ["pete"];
  const [smith] = choicesAt(content, run, run.stops[0]!).filter(({ towers }) => towers);
  assertEquals(smith?.towers, ["gunslinger", "pete"]);
  const refused = { ok: false, reason: "a tower has to be chosen" } as const;
  const index = choicesAt(content, run, run.stops[0]!).findIndex(({ towers }) => towers);
  assertEquals(choose(content, run, index), refused);
  assertEquals(choose(content, run, index, "marksman"), refused);
  assertEquals(choose(content, run, index, "gunslinger").ok, true);
  assertEquals([run.buffs, run.nuggets], [[{ tower: "gunslinger", buff: "sights" }], 75]);
  assertEquals(choicesAt(content, run, run.stops[0]!).some(({ towers }) => towers), false);
});

Deno.test("only a town can be left without a choice", () => {
  const run = testRun();
  assertEquals(leave(run).ok, false);
  win(run);
  assertEquals(leave(run), { ok: false, reason: "a choice has to be made first" });
});

Deno.test("a camp gives either gold or a bonus (FR-009)", () => {
  const camp: Partial<Stop> = {
    kind: "camp",
    battle: undefined,
    offers: [{ kind: "gold", amount: 80 }, { kind: "bonus", bonus: "purse" }],
  };
  for (const [index, expected] of [[0, [180, []]], [1, [100, ["purse"]]]] as const) {
    const run = testRun([{}, camp]);
    win(run, 100);
    choose(content, run, 0);
    win(run);
    choose(content, run, index);
    assertEquals([run.phase, [run.vault, run.bonuses]], ["travelling", expected as unknown]);
    assertEquals(gainsAt(run, 1).length, 2);
  }
});

const mystery = (luck: number): Partial<Stop> => ({
  kind: "mystery",
  battle: undefined,
  event: "cards",
  luck,
  offers: [{ kind: "line", towers: ["marksman"] }, { kind: "bonus", bonus: "banker" }],
});

Deno.test("an event offers choices with gains, costs and a bet (FR-010)", () => {
  const run = testRun([mystery(0.4)]);
  win(run);
  const [play, learn, trade, pawn, rideOn] = choicesAt(content, run, run.stops[0]!);
  assertEquals([play?.name, play?.cost, play?.bet], ["Play", 50, { chance: 0.5, nuggets: 120 }]);
  assertEquals([learn?.cost, learn?.gains], [20, [{ kind: "upgrade", tower: "marksman" }]]);
  assertEquals([trade?.cost, trade?.gains], [0, [{ kind: "bonus", bonus: "banker" }]]);
  assertEquals([pawn?.cost, pawn?.fromVault], [0, 60]);
  assertEquals(pawn?.gains, [{ kind: "nuggets", amount: 40 }]);
  assertEquals([rideOn?.cost, rideOn?.gains], [0, []]);
});

Deno.test("an event never sells what the player already owns (FR-010)", () => {
  const run = testRun([mystery(0)]);
  win(run);
  const offered = () =>
    choicesAt(content, run, run.stops[0]!).map(({ name, gains: [gain] }) => [
      name,
      gain?.kind === "upgrade" ? gain.tower : gain?.kind === "bonus" ? gain.bonus : gain?.kind,
    ]);
  run.unlocked = ["marksman"];
  run.bonuses = ["banker"];
  assertEquals(offered().slice(1, 3), [["Learn", "pete"], ["Trade", "purse"]]);
  // Nothing is left to buy, but what costs nothing gives nuggets instead.
  run.unlocked = ["marksman", "pete", "fan", "double"];
  run.bonuses = ["banker", "purse"];
  assertEquals(offered(), [
    ["Play", undefined],
    ["Trade", "nuggets"],
    ["Pawn", "nuggets"],
    ["Ride on", undefined],
  ]);
});

Deno.test("whether a bet is won is fixed when the overworld is created (FR-012)", () => {
  for (const [luck, isWon, nuggets] of [[0.4, true, 130], [0.6, false, 10]] as const) {
    const run = testRun([mystery(luck)]);
    run.nuggets = 60;
    win(run);
    assertEquals(choose(content, run, 0), { ok: true, isWon });
    assertEquals([run.nuggets, run.phase], [nuggets, "travelling"]);
  }
});

Deno.test("an event may take gold from the vault, but never all of it (US3 of 009)", () => {
  const run = testRun([mystery(0)]);
  run.vault = 60;
  win(run);
  assertEquals(choose(content, run, 3), { ok: false, reason: "the vault does not hold enough" });
  run.vault = 61;
  assertEquals(choose(content, run, 3).ok, true);
  assertEquals([run.vault, run.nuggets], [1, 40]);
});

Deno.test("bonuses count in every later battle and are offered only once", () => {
  const bonus = (id: string): Partial<Stop> => ({ offers: [{ kind: "bonus", bonus: id }] });
  const run = testRun([bonus("purse"), bonus("banker"), bonus("purse")]);
  for (let i = 0; i < 2; i++) {
    win(run);
    choose(content, run, 0);
  }
  assert(gainsAt(run, 2).every((gain) => gain.kind !== "bonus"));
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
    choose(content, run, 0);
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
