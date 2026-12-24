import { assert } from "@std/assert";
import { playRun, type Style } from "../../../scripts/ai/runner.ts";
import habits from "../../../scripts/ai/habits.json" with { type: "json" };
import values from "../../../scripts/ai/values.json" with { type: "json" };
import { STEPS_PER_SECOND } from "../../../src/sim/round.ts";
import { PACE } from "../../../src/web/clock.ts";
import { shippedContent } from "../play.ts";

const RUNS = 14;

/** Lets the trained player play runs that no training used. Each part runs in a file of its own. */
export function testTrained(part: number) {
  Deno.test(`SC-002 of 009: the trained player wins runs in different ways, part ${part}`, () => {
    const content = shippedContent();
    const style: Style = { habits: habits.habits, values, curiosity: 0 };
    const reports = Array.from(
      { length: RUNS },
      (_, i) => playRun(content, 800_000_000 + part * RUNS + i, style),
    );
    const won = reports.filter((report) => report.won);
    // Among groups of 14 runs, 6 to 14 were won. scripts/ai/balance.ts checks the exact share.
    assert(won.length >= 5, `${won.length} of ${RUNS} runs won`);
    const unlocks = new Set(won.map(({ unlocked }) => unlocked.toSorted().join()));
    assert(unlocks.size >= 2, `only ${unlocks.size} different sets of unlocks`);
    // SC-003 of 008: about 65 minutes in total. That leaves at least 20 for building and choosing.
    // Over 204 runs the average is 42.
    const minutes = won.map(({ steps }) => steps / STEPS_PER_SECOND / PACE / 60);
    const average = minutes.reduce((sum, m) => sum + m, 0) / won.length;
    assert(average >= 28 && average <= 45, `the waves of a won run take ${average} minutes`);
  });
}
