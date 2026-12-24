import { assertEquals } from "@std/assert";
import { apply, type GameEvent, nextInterest } from "../../src/sim/round.ts";
import { finishWave, newRound, rawFiles } from "./fixtures.ts";

type Files = ReturnType<typeof rawFiles>;

/** Ends the first of two or more waves with exactly this much cash. No tower earns a bounty. */
function afterWave(cash: number, change: (files: Files) => void = () => {}) {
  const round = newRound((files) => {
    files.round = { ...files.round, cash, vault: 1000, interest: { share: 0.1, limit: 50 } };
    files.waves.push(files.waves[1]!);
    change(files);
  });
  apply(round, { kind: "startWave" });
  return { round, events: finishWave(round) };
}

const payments = (events: GameEvent[]) => events.filter((e) => e.kind === "interestPaid");

Deno.test("a survived wave pays 10 percent of the unspent cash", () => {
  const { round, events } = afterWave(240);
  assertEquals([round.phase, round.cash], ["building", 264]);
  assertEquals(payments(events), [{ kind: "interestPaid", amount: 24 }]);
});

Deno.test("the payment has a limit", () => {
  assertEquals(afterWave(900).round.cash, 950);
});

Deno.test("only whole dollars are paid, and nothing is reported if that is none", () => {
  assertEquals(afterWave(19).round.cash, 20);
  const { round, events } = afterWave(9);
  assertEquals([round.cash, payments(events)], [9, []]);
});

Deno.test("rounding errors never cost a dollar", () => {
  const { round } = afterWave(300, (files) => files.round.interest.share = 0.07);
  assertEquals(round.cash, 321);
});

Deno.test("the last wave pays nothing", () => {
  const { round, events } = afterWave(240, (files) => files.waves.length = 1);
  assertEquals([round.phase, round.cash, payments(events)], ["won", 240, []]);
});

Deno.test("a lost round pays nothing", () => {
  const { round } = afterWave(240, (files) => files.round.vault = 50);
  assertEquals([round.phase, round.cash], ["lost", 240]);
});

Deno.test("bounties of the wave count, and towers and the vault do not", () => {
  const armed = newRound((files) => {
    files.round = { ...files.round, cash: 142, interest: { share: 0.1, limit: 50 } };
    files.bandits[0]!.health = 1;
  });
  apply(armed, { kind: "build", spot: "a", tower: "gunslinger" });
  apply(armed, { kind: "startWave" });
  finishWave(armed);
  // 142 - 50 for the tower + 2 x 8 bounty = 108, and 10 interest.
  assertEquals(armed.cash, 118);
});

Deno.test("the next payment is known at any time, also for another amount of cash", () => {
  const { round } = afterWave(240);
  assertEquals([nextInterest(round), nextInterest(round, 100)], [26, 10]);
  apply(round, { kind: "startWave" });
  assertEquals(nextInterest(round), 26);
  finishWave(round);
  assertEquals(nextInterest(round), 0, "only the last wave is left");
});
