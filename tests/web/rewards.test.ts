import { assertEquals } from "@std/assert";
import {
  battleReport,
  buffDescription,
  buffList,
  buffReport,
  choiceDescription,
  choiceName,
  rewardDescription,
  rewardName,
  runReport,
  unlockedTower,
  victoryReport,
} from "../../src/web/rewards.ts";
import { files } from "../../src/data.ts";
import { createRun } from "../../src/sim/run.ts";
import { contentFrom, gameFiles, rawFiles } from "../sim/fixtures.ts";

const content = contentFrom(gameFiles(rawFiles()));

Deno.test("every kind of reward has a name", () => {
  assertEquals(rewardName(content, { kind: "upgrade", tower: "fan" }), "fan");
  assertEquals(rewardName(content, { kind: "bonus", bonus: "purse" }), "Purse");
  assertEquals(rewardName(content, { kind: "gold", amount: 1350 }), "$1,350 for the vault");
  assertEquals(rewardName(content, { kind: "nuggets", amount: 1350 }), "◆1,350");
  assertEquals(rewardName(content, { kind: "buff", buff: "sights" }), "Sights");
});

Deno.test("an unlock tells which tower can become it", () => {
  const reward = { kind: "upgrade", tower: "double" } as const;
  assertEquals(unlockedTower(content, reward)?.from.id, "pete");
  assertEquals(
    rewardDescription(content, reward),
    "pete can become this. This is the double.",
  );
});

Deno.test("choices in an event show their costs, gains and chances (US2 of 008)", () => {
  const purse = { kind: "bonus", bonus: "purse" } as const;
  const about = (choice: Parameters<typeof choiceName>[1]) => [
    choiceName(content, choice),
    choiceDescription(content, choice),
  ];
  assertEquals(about({ name: "Play", cost: 50, gains: [], bet: { chance: 0.55, nuggets: 120 } }), [
    "Play",
    "Costs ◆50. 55% chance to win ◆120.",
  ]);
  assertEquals(about({ name: "Trade", cost: 0, gains: [{ kind: "gold", amount: 60 }, purse] }), [
    "Trade",
    "$60 for the vault. Purse: More cash.",
  ]);
  const pawned = { kind: "nuggets", amount: 40 } as const;
  assertEquals(about({ name: "Pawn", cost: 0, fromVault: 60, gains: [pawned] }), [
    "Pawn",
    "Costs $60 from the vault. ◆40.",
  ]);
  assertEquals(about({ name: "Ride on", cost: 0, gains: [] }), ["Ride on", "Nothing happens."]);
  assertEquals(about({ cost: 30, gains: [purse] }), ["Purse: ◆30", "More cash."]);
});

Deno.test("a battle is reported line by line (FR-009 of 009)", () => {
  const lines = (stolen: number, pay: { nuggets: number; extra: number }) =>
    battleReport({ stolen, vault: 1480, pay }).map(({ label, value }) => `${label}: ${value}`);
  assertEquals(lines(520, { nuggets: 90, extra: 0 }), [
    "Stolen: −$520",
    "Left in the vault: $1,480",
    "Nuggets earned: ◆90",
  ]);
  assertEquals(lines(0, { nuggets: 40, extra: 20 }), [
    "Stolen: Nothing",
    "Left in the vault: $1,480",
    "Nuggets earned: ◆40",
    "Clean battle: ◆20",
  ]);
  // The hideout pays nothing.
  assertEquals(lines(0, { nuggets: 0, extra: 0 }).length, 2);
  const { type, title, text } = buffReport(content, { tower: "pete", buff: "power" });
  assertEquals([type.id, title, text], ["pete", "Power", "pete: 50% more damage"]);
});

Deno.test("buffs are listed once for each tower and kind (FR-027 of 008)", () => {
  const buffs = [["pete", "power"], ["fan", "sights"], ["pete", "power"], ["pete", "hands"]]
    .map(([tower, buff]) => ({ tower: tower!, buff: buff! }));
  assertEquals(
    buffList(content, buffs).map(({ type, look, count, description }) => [
      type.id,
      look,
      count,
      description,
    ]),
    [
      ["pete", "power", 2, "Power for pete: 50% more damage, 2 times"],
      ["fan", "range", 1, "Sights for fan: 20% more range"],
      ["pete", "cooldown", 1, "Hands for pete: shoots 100% faster"],
    ],
  );
  assertEquals(buffList(content, []), []);
});

Deno.test("a buff says in numbers what it does (FR-017 of 008)", () => {
  const about = (tower: string, buff: string) => buffDescription(content, { tower, buff });
  assertEquals(about("pete", "power"), "Power for pete: 50% more damage");
  assertEquals(about("pete", "sights"), "Sights for pete: 20% more range");
  assertEquals(about("pete", "hands"), "Hands for pete: shoots 100% faster");
});

Deno.test("a won run earns up to three stars, a rank and its bosses (FR-031 of 008)", () => {
  const content = contentFrom(files);
  const { stars: { gold, wanted } } = content.run;
  const run = createRun(content, 7);
  const hideout = run.stops.at(-1)!.id;
  const posters = run.stops.filter((stop) => stop.kind === "wanted").map((stop) => stop.id);
  const after = (vault: number, beaten: number) => {
    const report = victoryReport(content, {
      ...run,
      vault,
      path: [0, ...posters.slice(0, beaten), hideout],
    });
    assertEquals(report.bosses.length, beaten + 1);
    assertEquals(report.bosses.every((boss) => boss.boss), true);
    return [report.rank, ...report.stars.map((star) => star.isEarned)];
  };
  assertEquals(after(gold - 1, wanted - 1), ["Deputy", true, false, false]);
  assertEquals(after(gold, wanted - 1), ["Sheriff", true, true, false]);
  assertEquals(after(gold - 1, wanted), ["Sheriff", true, false, true]);
  assertEquals(after(gold, wanted), ["Marshal", true, true, true]);
});

Deno.test("a missed star says what it needs, and how much was missing (FR-031 of 008)", () => {
  const content = contentFrom(files);
  const run = createRun(content, 7);
  const won = { ...run, vault: 640, path: [run.stops.at(-1)!.id] };
  const labels = victoryReport(content, won).stars.map((star) => star.label);
  assertEquals(labels.slice(1), ["Save $800 (you saved $640)", "Beat 3 wanted gangs (you beat 0)"]);
});

Deno.test("the end of a run shows its numbers and the best gunman (FR-032 of 008)", () => {
  const run = createRun(contentFrom(files), 7);
  assertEquals(runReport(content, run), undefined);
  const damage = { gunslinger: 300, pete: 700 };
  run.tally = { battles: 9, clean: 7, stolen: 360, stopped: 1234, earned: 23400, damage };
  const report = runReport(content, run)!;
  assertEquals(report.lines.map(({ value }) => value), ["1,234", "$23,400", "$360", "7 of 9"]);
  assertEquals([report.best?.type.id, report.best?.share], ["pete", 70]);
});
