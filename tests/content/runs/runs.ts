import { PACE } from "../../../src/web/clock.ts";
import { assert } from "@std/assert";
import { STEPS_PER_SECOND } from "../../../src/sim/round.ts";
import { shippedContent } from "../play.ts";
import { playRun, type Taste } from "../player.ts";

const RUNS = 32;

/**
 * Plays runs with a certain taste for stops. Each file of this folder covers one taste, so that they
 * run at the same time.
 */
export function testTaste(name: string, taste: Taste) {
  Deno.test(`SC-002 of 003 and 009: ${name} wins some runs, but not all, in different ways`, () => {
    const content = shippedContent();
    const runs = Array.from({ length: RUNS }, (_, i) => playRun(content, 1 + i * 7919, taste));
    const won = runs.filter(({ run }) => run.phase === "won");
    // About 10 percent, with room for chance in so few runs (SC-002 of 009).
    assert(won.length >= 2 && won.length <= RUNS / 4, `${won.length} of ${RUNS} runs won`);
    const unlocks = new Set(won.map(({ run }) => run.unlocked.toSorted().join()));
    assert(unlocks.size >= 2, `only ${unlocks.size} different sets of unlocks`);
    // Building, choosing and looking around take the rest of the time (SC-003 of 008).
    const minutes = won.map(({ steps }) => steps / STEPS_PER_SECOND / PACE / 60);
    const average = minutes.reduce((sum, m) => sum + m, 0) / won.length;
    assert(average >= 28 && average <= 40, `the waves of a won run take ${average} minutes`);
  });
}
