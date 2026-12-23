import { assertEquals } from "@std/assert";
import { createSelection } from "../../src/web/selection.ts";

Deno.test("tapping a spot only selects it", () => {
  const selection = createSelection();
  selection.tapSpot("a");
  assertEquals([selection.spot, selection.tower], ["a", undefined]);
  assertEquals(selection.confirmBuild(), undefined);
});

Deno.test("choosing a tower does not build it yet", () => {
  const selection = createSelection();
  selection.tapSpot("a");
  selection.chooseTower("gunslinger");
  assertEquals([selection.spot, selection.tower], ["a", "gunslinger"]);
});

Deno.test("confirming gives the command and closes the choices", () => {
  const selection = createSelection();
  selection.tapSpot("a");
  selection.chooseTower("gunslinger");
  assertEquals(selection.confirmBuild(), { kind: "build", spot: "a", tower: "gunslinger" });
  assertEquals(selection.spot, undefined);
  assertEquals(selection.confirmBuild(), undefined);
});

Deno.test("tapping the same spot twice quickly neither builds nor closes it", () => {
  const selection = createSelection();
  selection.tapSpot("a");
  selection.tapSpot("a");
  assertEquals(selection.spot, "a");
});

Deno.test("tapping elsewhere closes the choices", () => {
  const selection = createSelection();
  selection.tapSpot("a");
  selection.tapSpot(undefined);
  assertEquals(selection.spot, undefined);
});

Deno.test("the last chosen tower stays chosen for the next spot", () => {
  const selection = createSelection();
  selection.tapSpot("a");
  selection.chooseTower("gunslinger");
  selection.confirmBuild();
  selection.tapSpot("b");
  assertEquals([selection.spot, selection.tower], ["b", "gunslinger"]);
});
