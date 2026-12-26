/** The bubble of a hint: next to what it is about, and never on it. */

import type { Hint, MapTarget, Target } from "./guide.ts";
import { element } from "./page.ts";

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

type Size = Pick<Rect, "width" | "height">;

/** Where the bubble is, as seen from its target. */
export type Side = "above" | "below" | "left" | "right";

/** Between the bubble and its target, for the tip that points at it. */
const GAP = 14;

/** It is better to cover a text than a button. */
const WEIGHTS = { "#choices, #news, #paused, #side dd": 1, "#game button:not(#hint button)": 10 };

/** The area that two rectangles share. */
export function overlap(a: Rect, b: Rect): number {
  const width = Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left);
  const height = Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top);
  return Math.max(0, width) * Math.max(0, height);
}

/** Finds the side with the most room. `tip` is where the bubble points from, along that side. */
export function placeBubble({ bubble, target, area, avoid }: {
  bubble: Size;
  target: Rect;
  area: Size;
  /** What should stay visible, if possible, and how much each of them counts. */
  avoid: { rect: Rect; weight: number }[];
}): { side: Side; place: Rect; tip: number } {
  const { width, height } = bubble;
  const middle = { x: target.left + target.width / 2, y: target.top + target.height / 2 };
  const corners: Record<Side, [number, number]> = {
    above: [middle.x - width / 2, target.top - GAP - height],
    below: [middle.x - width / 2, target.top + target.height + GAP],
    left: [target.left - GAP - width, middle.y - height / 2],
    right: [target.left + target.width + GAP, middle.y - height / 2],
  };
  const within = (value: number, most: number) => Math.max(0, Math.min(value, most));
  const places = Object.entries(corners).map(([side, [left, top]]) => {
    const place = {
      ...bubble,
      left: within(left, area.width - width),
      top: within(top, area.height - height),
    };
    const covered = avoid.reduce((sum, { rect, weight }) => sum + weight * overlap(place, rect), 0);
    // The target itself counts more than everything else together.
    return { side: side as Side, place, cost: covered + 1000 * overlap(place, target) };
  });
  const { side, place } = places.reduce((best, next) => next.cost < best.cost ? next : best);
  const tip = side === "above" || side === "below" ? middle.x - place.left : middle.y - place.top;
  return { side, place, tip };
}

/** Shows the hint, or nothing. `placeOf` tells where something on the map is on the page. */
export function createBubble(actions: { tap(): void; skip(): void }) {
  const box = element("hint");
  const ring = element("hint-ring");
  const text = element("hint-text");
  const next = element("hint-next");
  next.addEventListener("click", actions.tap);
  element("hint-skip").addEventListener("click", actions.skip);
  let shown = "";

  function find(target: Target, placeOf: (target: MapTarget) => Rect): Rect {
    if ("id" in target) return element(target.id).getBoundingClientRect();
    if (target.kind !== "option") return placeOf(target);
    const part = document.querySelector(`#options [data-option="${target.option}"]`);
    return part?.getBoundingClientRect() ?? { left: 0, top: 0, width: 0, height: 0 };
  }

  return (hint: Hint | undefined, placeOf: (target: MapTarget) => Rect) => {
    // The preview of the next wave covers what the hint is about.
    const target = hint && element("preview").hidden ? find(hint.target, placeOf) : undefined;
    if (!hint || !target?.width) {
      box.hidden = ring.hidden = true;
      shown = "";
      return;
    }
    box.hidden = false;
    ring.hidden = hint.target.kind === "trail";
    if (text.textContent !== hint.text) text.textContent = hint.text;
    next.hidden = hint.target.kind !== "trail";

    const game = element("game").getBoundingClientRect();
    /** Seen from the corner of the game. */
    const inGame = ({ left, top, width, height }: Rect): Rect => (
      { left: left - game.left, top: top - game.top, width, height }
    );
    const avoid = Object.entries(WEIGHTS).flatMap(([parts, weight]) =>
      [...document.querySelectorAll(parts)]
        .map((part) => ({ rect: inGame(part.getBoundingClientRect()), weight }))
    );
    const aim = inGame(target);
    const { width, height } = box.getBoundingClientRect();
    const { side, place, tip } = placeBubble({
      bubble: { width, height },
      target: aim,
      area: game,
      avoid,
    });
    const isRow = side === "above" || side === "below";
    const key = [side, tip, place.left, place.top, ...Object.values(aim), game.width].join();
    if (key === shown) return;
    shown = key;
    // Shares instead of pixels, as those of the style sheet are larger on phones with the desktop site.
    const across = (x: number) => `${100 * x / game.width}%`;
    const down = (y: number) => `${100 * y / game.height}%`;
    box.className = side;
    box.style.left = across(place.left);
    box.style.top = down(place.top);
    box.style.setProperty("--tip", `${100 * tip / (isRow ? place.width : place.height)}%`);
    ring.style.left = across(aim.left);
    ring.style.top = down(aim.top);
    ring.style.width = across(aim.width);
    ring.style.height = down(aim.height);
  };
}
