import { assertEquals } from "@std/assert";
import type { Command } from "../../src/sim/round.ts";
import type { Option } from "../../src/web/options.ts";
import { createSelection } from "../../src/web/selection.ts";

const commandOf = (id: string): Command => {
  const [kind, tower = ""] = id.split(":");
  if (kind === "build" || kind === "upgrade") return { kind, spot: "a", tower };
  return { kind: kind === "train" ? "train" : "sell", spot: "a" };
};
const option = (id: string, missing = 0): Option => ({
  id,
  name: id,
  description: "",
  interestLost: 0,
  losesLevel: false,
  confirm: "OK",
  missing,
  command: commandOf(id),
});
const options = ["build:gunslinger", "train", "upgrade:pete", "sell"].map((id) => option(id))
  .concat(option("poor", 10));

Deno.test("tapping a spot only selects it", () => {
  const selection = createSelection();
  selection.tapSpot("a");
  assertEquals([selection.spot, selection.choice], ["a", undefined]);
  assertEquals(selection.confirm(options), undefined);
});

Deno.test("choosing does nothing yet, for towers, upgrades and selling alike", () => {
  for (const id of ["build:gunslinger", "train", "upgrade:pete", "sell"]) {
    const selection = createSelection();
    selection.tapSpot("a");
    selection.choose(id);
    assertEquals([selection.spot, selection.choice], ["a", id]);
  }
});

Deno.test("building and selling give the command once and close the panel", () => {
  for (const id of ["build:gunslinger", "sell"]) {
    const selection = createSelection();
    selection.tapSpot("a");
    selection.choose(id);
    assertEquals(selection.confirm(options), commandOf(id));
    assertEquals(selection.spot, undefined);
    assertEquals(selection.confirm(options), undefined);
  }
});

Deno.test("the panel stays open after training and upgrading (FR-008 of 007)", () => {
  for (const id of ["train", "upgrade:pete"]) {
    const selection = createSelection();
    selection.tapSpot("a");
    selection.choose(id);
    assertEquals(selection.confirm(options), commandOf(id));
    assertEquals(selection.spot, "a");
    // A second tap on the same button must not buy the next level by accident.
    assertEquals(selection.confirm(options), undefined);
    selection.choose(id);
    assertEquals(selection.confirm(options), commandOf(id));
  }
});

Deno.test("what is too expensive or no longer offered cannot be confirmed", () => {
  const selection = createSelection();
  selection.tapSpot("a");
  for (const id of ["poor", "gone"]) {
    selection.choose(id);
    assertEquals([selection.confirm(options), selection.spot], [undefined, "a"]);
  }
});

Deno.test("tapping the same spot twice quickly neither builds nor closes it", () => {
  const selection = createSelection();
  selection.tapSpot("a");
  selection.tapSpot("a");
  assertEquals(selection.spot, "a");
});

Deno.test("tapping elsewhere closes the panel", () => {
  const selection = createSelection();
  selection.tapSpot("a");
  selection.tapSpot(undefined);
  assertEquals(selection.spot, undefined);
});

Deno.test("only the last tower stays chosen for the next spot, never an upgrade or a sale", () => {
  const selection = createSelection();
  selection.tapSpot("a");
  selection.choose("build:gunslinger");
  selection.confirm(options);
  selection.tapSpot("a");
  selection.choose("sell");
  selection.tapSpot("b");
  assertEquals([selection.spot, selection.choice], ["b", "build:gunslinger"]);
});
