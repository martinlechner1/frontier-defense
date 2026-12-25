import { assertEquals } from "@std/assert";
import { createRun, finishBattle } from "../../src/sim/run.ts";
import { apply, step } from "../../src/sim/round.ts";
import { contentFrom, finishWave, gameFiles, newRound, rawFiles, withOutlaw } from "./fixtures.ts";

Deno.test("a battle counts stopped outlaws, earned cash and damage (FR-032 of 008)", () => {
  // Every shot is far stronger than the outlaw, but only the health that he had counts.
  const round = newRound((f) => {
    withOutlaw({ health: 30, speed: 0.001 }, 2)(f);
    f.map.trail = [[5, 2], [10, 2]];
    f.towers[0]!.effect = { kind: "damage", amount: 1000 };
  });
  apply(round, { kind: "build", spot: "a", tower: "gunslinger" });
  const { cash } = round;
  apply(round, { kind: "startWave" });
  finishWave(round);
  assertEquals(round.tally, {
    stopped: 2,
    earned: round.cash - cash,
    damage: { gunslinger: 60 },
  });
});

Deno.test("an outlaw who robs the bank does not count as stopped (FR-032 of 008)", () => {
  const round = newRound(withOutlaw({ health: 30, speed: 50 }));
  apply(round, { kind: "startWave" });
  while (round.phase === "wave") step(round);
  assertEquals([round.tally.stopped, round.tally.damage], [0, {}]);
});

Deno.test("a run adds up its battles (FR-032 of 008)", () => {
  const content = contentFrom(gameFiles(rawFiles()));
  const run = createRun(content, 1);
  run.path = [0];
  const vault = run.vault;
  run.phase = "battle";
  finishBattle(content, run, vault, { stopped: 5, earned: 50, damage: { pete: 10 } });
  run.phase = "battle";
  finishBattle(content, run, vault - 20, { stopped: 3, earned: 30, damage: { pete: 1, fan: 7 } });
  assertEquals(run.tally, {
    battles: 2,
    clean: 1,
    stolen: 20,
    stopped: 8,
    earned: 80,
    damage: { pete: 11, fan: 7 },
  });
});
