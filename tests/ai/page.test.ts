import { assert, assertEquals } from "@std/assert";
import type { Effect } from "../../scripts/ai/measure.ts";
import { findingsOf, type Numbers } from "../../scripts/ai/page.ts";
import { shippedContent } from "../content/play.ts";

const content = shippedContent();
const effect = (value: number): Effect => ({
  effect: value,
  low: value - 0.02,
  high: value + 0.02,
  pairs: 500,
});
const played = Array.from({ length: 100 }, (_, i) => ({ won: i < 80 })) as Numbers["played"];
const without = (first: number, second: number) =>
  findingsOf(content, {
    gains: { all: {}, early: {}, late: {} },
    rules: { "rule without marksman": effect(first) },
    second: { "rule without marksman": effect(second) },
    pairs: {},
    played,
  } as unknown as Numbers).map(({ title }) => title);

Deno.test("an upgrade is only called needed if both AIs need it", () => {
  assertEquals(without(-0.7, -0.6), ["Hardly any run is won without Marksman"]);
  assertEquals(without(-0.7, 0), ["This AI depends on Marksman, but the game does not"]);
  assertEquals(without(0, -0.7), []);
});

Deno.test("an upgrade that is only missed is not called needed", () => {
  const [title] = without(-0.2, -0.2);
  assert(title === "Marksman is missed", title);
});
