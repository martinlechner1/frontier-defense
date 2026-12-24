import { assert } from "@std/assert";
import { shippedContent } from "../play.ts";
import { playRun, type Taste } from "../player.ts";

const RUNS = 32;

/**
 * Plays runs with a certain taste for stops. Each file of this folder covers one taste, so that they
 * run at the same time.
 */
export function testTaste(name: string, taste: Taste) {
  Deno.test(`SC-002 of 009: ${name} hardly ever wins, but gets past the first stops`, () => {
    const content = shippedContent();
    const runs = Array.from({ length: RUNS }, (_, i) => playRun(content, 1 + i * 7919, taste));
    const won = runs.filter(({ run }) => run.phase === "won");
    // With room for chance in so few runs.
    assert(won.length <= RUNS / 8, `${won.length} of ${RUNS} runs won`);
    // The first battles teach the game, so even this player gets through some of them.
    const reached = runs.map(({ run }) => run.path.length).toSorted((a, b) => a - b);
    assert(reached[RUNS / 2]! >= 4, `half of the runs end by stop ${reached[RUNS / 2]}`);
  });
}
