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
  unlockedTower,
} from "../../src/web/rewards.ts";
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
