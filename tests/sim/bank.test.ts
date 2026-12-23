import { assertEquals } from "@std/assert";
import { apply } from "../../src/sim/round.ts";
import { finishWave, newRound } from "./fixtures.ts";

Deno.test("a bandit at the bank steals its amount and leaves without a bounty", () => {
  const round = newRound();
  apply(round, { kind: "startWave" });
  const events = finishWave(round);
  assertEquals(events.filter((e) => e.kind === "goldStolen"), [
    { kind: "goldStolen", amount: 50 },
    { kind: "goldStolen", amount: 50 },
  ]);
  assertEquals([round.vault, round.cash, round.bandits.length], [100, 100, 0]);
});

Deno.test("the round is lost at once when the vault is empty", () => {
  const round = newRound((f) => f.round.vault = 50);
  apply(round, { kind: "startWave" });
  const events = finishWave(round);
  assertEquals([round.phase, round.vault, round.wave], ["lost", 0, 1]);
  assertEquals(round.bandits.length, 1);
  assertEquals(events.at(-1), { kind: "phaseChanged", phase: "lost" });
});

Deno.test("the vault never falls below zero, and only what was there is stolen", () => {
  const round = newRound((f) => f.round.vault = 30);
  apply(round, { kind: "startWave" });
  const events = finishWave(round);
  assertEquals(round.vault, 0);
  assertEquals(events.filter((e) => e.kind === "goldStolen"), [{ kind: "goldStolen", amount: 30 }]);
});

Deno.test("the round is won when the last wave ends with gold left", () => {
  const round = newRound();
  for (let wave = 1; wave <= 2; wave++) {
    apply(round, { kind: "startWave" });
    finishWave(round);
  }
  assertEquals([round.phase, round.vault], ["won", 50]);
});

Deno.test("the last bandit emptying the vault in the last wave is a loss", () => {
  const round = newRound((f) => f.round.vault = 150);
  for (let wave = 1; wave <= 2; wave++) {
    apply(round, { kind: "startWave" });
    finishWave(round);
  }
  assertEquals([round.phase, round.vault], ["lost", 0]);
});
