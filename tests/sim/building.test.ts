import { assertEquals } from "@std/assert";
import { apply } from "../../src/sim/round.ts";
import { finishWave, newRound, run } from "./fixtures.ts";

const build = (spot: string, tower = "gunslinger") => ({ kind: "build", spot, tower }) as const;

Deno.test("building puts the tower on the spot and costs its price", () => {
  const round = newRound();
  assertEquals(apply(round, build("a")), { ok: true });
  assertEquals(round.cash, 50);
  assertEquals(round.towers.map((t) => [t.spot.id, t.type.id]), [["a", "gunslinger"]]);
});

Deno.test("the last cash can be spent", () => {
  const round = newRound();
  apply(round, build("a"));
  assertEquals(apply(round, build("b")), { ok: true });
  assertEquals(round.cash, 0);
});

Deno.test("building is possible during a wave", () => {
  const round = newRound();
  apply(round, { kind: "startWave" });
  run(round, 1);
  assertEquals(apply(round, build("a")), { ok: true });
});

const rejections: [string, Parameters<typeof newRound>[0], ReturnType<typeof build>, string][] = [
  ["an unknown spot", undefined, build("x"), "unknown spot"],
  ["an unknown tower", undefined, build("a", "cannon"), "unknown tower"],
  ["too little cash", (f) => f.round.cash = 49, build("a"), "not enough cash"],
];

for (const [name, change, command, reason] of rejections) {
  Deno.test(`building is rejected for ${name} and changes nothing`, () => {
    const round = newRound(change);
    const cash = round.cash;
    assertEquals(apply(round, command), { ok: false, reason });
    assertEquals([round.cash, round.towers.length], [cash, 0]);
  });
}

Deno.test("an occupied spot is rejected", () => {
  const round = newRound();
  apply(round, build("a"));
  assertEquals(apply(round, build("a")), { ok: false, reason: "the spot is occupied" });
  assertEquals([round.cash, round.towers.length], [50, 1]);
});

Deno.test("nothing can be built or started after the round is over", () => {
  const round = newRound((f) => f.round.vault = 50);
  apply(round, { kind: "startWave" });
  finishWave(round);
  assertEquals(round.phase, "lost");
  assertEquals(apply(round, build("a")), { ok: false, reason: "the round is over" });
  assertEquals(apply(round, { kind: "startWave" }), { ok: false, reason: "the round is over" });
});
