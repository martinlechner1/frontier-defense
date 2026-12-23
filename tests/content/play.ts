import { files } from "../../src/data.ts";
import { type Content, validateContent } from "../../src/sim/content.ts";
import { apply, type Command, createRound, isOver, type Round, step } from "../../src/sim/round.ts";

export function shippedContent(): Content {
  const result = validateContent(files);
  if ("errors" in result) throw new Error(result.errors.join("\n"));
  return result.content;
}

/**
 * Plays a whole round: builds and upgrades in the given order as soon as the cash allows, and starts
 * each wave at once.
 */
export function play(
  orders: Command[],
  content: Content = shippedContent(),
  beforeWave: (round: Round) => void = () => {},
): Round {
  const round = createRound(content);
  const open = [...orders];
  while (!isOver(round)) {
    while (open[0] && apply(round, open[0]).ok) open.shift();
    if (round.phase === "building") {
      beforeWave(round);
      apply(round, { kind: "startWave" });
    }
    step(round);
  }
  return round;
}

/** All spots, those from which a tower reaches the longest part of the trail first. */
export function bestSpots(range: number): string[] {
  const { spots, trail } = shippedContent().map;
  const reach = (spot: { x: number; y: number }) => {
    let covered = 0;
    for (let i = 1; i < trail.length; i++) {
      const [x0, y0] = trail[i - 1]!;
      const [x1, y1] = trail[i]!;
      for (let part = 0; part < 1; part += 0.01) {
        const [x, y] = [x0 + (x1 - x0) * part, y0 + (y1 - y0) * part];
        if (Math.hypot(x - spot.x, y - spot.y) <= range) {
          covered += Math.hypot(x1 - x0, y1 - y0) * 0.01;
        }
      }
    }
    return covered;
  };
  return [...spots].sort((a, b) => reach(b) - reach(a)).map((spot) => spot.id);
}
