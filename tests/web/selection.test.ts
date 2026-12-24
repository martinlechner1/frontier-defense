import { assertEquals } from "@std/assert";
import type { Option } from "../../src/web/options.ts";
import { createSelection } from "../../src/web/selection.ts";

const option = (id: string, missing = 0): Option => ({
  id,
  name: id,
  description: "",
  interestLost: 0,
  losesLevel: false,
  confirm: "OK",
  missing,
  command: { kind: "sell", spot: id },
});
const options = [option("build:gunslinger"), option("upgrade"), option("sell"), option("poor", 10)];

Deno.test("tapping a spot only selects it", () => {
  const selection = createSelection();
  selection.tapSpot("a");
  assertEquals([selection.spot, selection.choice], ["a", undefined]);
  assertEquals(selection.confirm(options), undefined);
});

Deno.test("choosing does nothing yet, for towers, upgrades and selling alike", () => {
  for (const id of ["build:gunslinger", "upgrade", "sell"]) {
    const selection = createSelection();
    selection.tapSpot("a");
    selection.choose(id);
    assertEquals([selection.spot, selection.choice], ["a", id]);
  }
});

Deno.test("confirming gives the command once and closes the panel", () => {
  const selection = createSelection();
  selection.tapSpot("a");
  selection.choose("sell");
  assertEquals(selection.confirm(options), { kind: "sell", spot: "sell" });
  assertEquals(selection.spot, undefined);
  assertEquals(selection.confirm(options), undefined);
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
