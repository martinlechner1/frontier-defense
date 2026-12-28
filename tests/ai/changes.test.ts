import { assertEquals, assertThrows } from "@std/assert";
import { files } from "../../src/data.ts";
import { changedContent } from "../../scripts/ai/changes.ts";
import { shippedContent } from "../content/play.ts";

const kegOf = (content: ReturnType<typeof shippedContent>) =>
  content.towers[1]!.upgrades!.find(({ id }) => id === "powder-keg")!;

Deno.test("values are changed in a copy, also of upgrades and of the rules of a run", () => {
  const before = structuredClone(files);
  const content = changedContent([
    "towers.powder-keg.effect.amount=99",
    "run.interest.share=0.15",
    "run.stops.2.cash=500",
    "gangs.coyotes.from=2",
  ]);
  assertEquals(kegOf(content).effect, { kind: "blast", amount: 99, radius: 1.5 });
  assertEquals(content.run.interest.share, 0.15);
  assertEquals(content.run.stops[2]!.cash, 500);
  assertEquals(content.gangs.find(({ id }) => id === "coyotes")!.from, 2);
  assertEquals(files, before);
});

Deno.test("without changes it is the game as it is", () => {
  assertEquals(changedContent([]), shippedContent());
});

Deno.test("what does not exist or would not be accepted is reported", () => {
  assertThrows(() => changedContent(["towers.cannon.price=5"]), Error, "cannon");
  assertThrows(() => changedContent(["towers.nitro.prize=5"]), Error, "prize");
  assertThrows(() => changedContent(["towers.nitro.price=-5"]), Error, "price");
  assertThrows(() => changedContent(["towers.nitro.price"]), Error, "towers.nitro.price");
});
