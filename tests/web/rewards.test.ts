import { assertEquals } from "@std/assert";
import { rewardDescription, rewardName, unlockedTower } from "../../src/web/rewards.ts";
import { contentFrom, gameFiles, rawFiles } from "../sim/fixtures.ts";

const content = contentFrom(gameFiles(rawFiles()));

Deno.test("every kind of reward has a name", () => {
  assertEquals(rewardName(content, { kind: "upgrade", tower: "fan" }), "fan");
  assertEquals(rewardName(content, { kind: "bonus", bonus: "purse" }), "Purse");
  assertEquals(rewardName(content, { kind: "gold", amount: 1350 }), "$1,350 for the vault");
});

Deno.test("an unlock tells which tower can become it", () => {
  const reward = { kind: "upgrade", tower: "double" } as const;
  assertEquals(unlockedTower(content, reward)?.from.id, "pete");
  assertEquals(
    rewardDescription(content, reward),
    "pete can become this. This is the double.",
  );
});
