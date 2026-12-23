import { assert, assertEquals } from "@std/assert";
import { firstWaveOf } from "../../src/sim/preview.ts";
import { shippedContent } from "./play.ts";

const content = shippedContent();
const bandit = (id: string) => content.bandits.find((b) => b.id === id)!;

Deno.test("new outlaws arrive one type at a time, as specified (US2 of 002)", () => {
  assertEquals(
    content.bandits.map((b) => [b.id, firstWaveOf(content, b.id)]),
    [
      ["bandit", 1],
      ["rider", 2],
      ["brute", 4],
      ["armoured", 6],
      ["doctor", 8],
      ["stagecoach", 9],
      ["leader", 5],
    ],
  );
});

Deno.test("the gang leader comes in waves 5 and 10 (FR-013 of 002)", () => {
  const waves = content.waves.flatMap((wave, i) =>
    wave.some((group) => group.bandit === "leader") ? [i + 1] : []
  );
  assertEquals(waves, [5, 10]);
});

Deno.test("the gang leader alone does not empty a full vault", () => {
  assert(bandit("leader").theft < content.round.vault);
  assert(bandit("leader").theft >= content.round.vault / 2);
});

Deno.test("a stagecoach steals at least as much as its passengers would", () => {
  const { passengers, theft } = bandit("stagecoach");
  assert(theft >= passengers!.count * bandit(passengers!.bandit).theft);
});
