import { assert, assertEquals } from "@std/assert";
import { overlap, placeBubble, type Rect } from "../../src/web/bubble.ts";

const area = { width: 360, height: 660 };
const bubble = { width: 200, height: 80 };
const rect = (left: number, top: number, width: number, height: number): Rect => (
  { left, top, width, height }
);
const isInside = ({ left, top, width, height }: Rect) =>
  left >= 0 && top >= 0 && left + width <= area.width && top + height <= area.height;

Deno.test("a bubble is completely visible and never on its target (FR-004)", () => {
  for (let left = 0; left <= 320; left += 20) {
    for (let top = 0; top <= 620; top += 20) {
      const target = rect(left, top, 40, 40);
      const { place } = placeBubble({ bubble, target, area, avoid: [] });
      assert(isInside(place), `${left}, ${top}`);
      assertEquals(overlap(place, target), 0, `${left}, ${top}`);
    }
  }
});

Deno.test("a bubble prefers the side where it covers nothing", () => {
  const target = rect(160, 300, 40, 40);
  const above = placeBubble({ bubble, target, area, avoid: [] });
  assertEquals(above.side, "above");
  const panel = rect(0, 180, 360, 110);
  const below = placeBubble({ bubble, target, area, avoid: [{ rect: panel, weight: 1 }] });
  assertEquals([below.side, overlap(below.place, panel)], ["below", 0]);
});

Deno.test("a bubble rather covers a text than a button", () => {
  const target = rect(160, 300, 40, 40);
  const [text, button] = [rect(0, 180, 360, 110), rect(140, 360, 80, 40)];
  const others = [rect(0, 300, 150, 40), rect(210, 300, 150, 40)];
  const avoid = [
    { rect: text, weight: 1 },
    ...[button, ...others].map((rect) => ({ rect, weight: 10 })),
  ];
  assertEquals(placeBubble({ bubble, target, area, avoid }).side, "above");
});

Deno.test("a bubble points at the middle of its target, also at the edge of the screen", () => {
  const { place, tip } = placeBubble({ bubble, target: rect(0, 300, 40, 40), area, avoid: [] });
  assertEquals(place.left + tip, 20);
});
