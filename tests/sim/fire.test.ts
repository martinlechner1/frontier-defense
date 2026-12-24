import { assertEquals } from "@std/assert";
import { apply, type GameEvent, type Round, step } from "../../src/sim/round.ts";
import { finishWave, newRound, type rawFiles, run, withOutlaw } from "./fixtures.ts";

type Files = ReturnType<typeof rawFiles>;
const FIRE = { amount: 5, interval: 0.5, duration: 2 };

/** One blast at the single bandit of the wave, who hardly moves. Runs until it explodes. */
function burning(
  change: (files: Files) => void = () => {},
  effect: Record<string, unknown> = { fire: FIRE },
): Round {
  const round = newRound((f) => {
    f.bandits[0]!.speed = 1;
    withOutlaw({ health: 100, speed: 0.001 })(f);
    f.map.trail = [[5, 2], [10, 2]];
    f.towers[0]!.cooldown = 1000;
    f.towers[0]!.effect = { kind: "blast", amount: 10, radius: 1, ...effect };
    change(f);
  });
  apply(round, { kind: "build", spot: "a", tower: "gunslinger" });
  apply(round, { kind: "startWave" });
  const events: GameEvent[] = [];
  while (!events.some((event) => event.kind === "exploded")) events.push(...step(round));
  return round;
}

Deno.test("the ground burns after the blast, once per interval, until the time is over", () => {
  const round = burning();
  assertEquals([round.bandits[0]!.health, round.fires.length], [90, 1]);
  run(round, 0.4);
  assertEquals(round.bandits[0]!.health, 90);
  run(round, 0.2);
  assertEquals(round.bandits[0]!.health, 85);
  run(round, 3);
  assertEquals([round.bandits[0]!.health, round.fires.length], [70, 0]);
});

Deno.test("fire hurts only bandits within the radius, also those who come later", () => {
  const round = burning();
  const bandit = round.bandits[0]!;
  bandit.distance = 3;
  run(round, 0.6);
  assertEquals(bandit.health, 90);
  bandit.distance = 0.5;
  run(round, 0.5);
  assertEquals(bandit.health, 85);
});

Deno.test("armour works against every hit of the fire", () => {
  const round = burning((f) => Object.assign(f.bandits[1]!, { armour: 4 }));
  run(round, 0.6);
  assertEquals(round.bandits[0]!.health, 100 - 6 - 1);
});

Deno.test("fire can defeat bandits, who pay their bounty, and goes out with the wave", () => {
  const round = burning((f) => f.bandits[1]!.health = 12);
  const events = finishWave(round);
  assertEquals(events.filter((event) => event.kind === "banditDefeated").length, 1);
  assertEquals([round.cash, round.fires.length], [100 - 50 + 8, 0]);
});

Deno.test("a blast without fire leaves nothing behind", () => {
  assertEquals(burning(undefined, {}).fires.length, 0);
});

Deno.test("a blast that ignores armour does its full damage", () => {
  const armoured = (f: Files) => void Object.assign(f.bandits[1]!, { armour: 4 });
  assertEquals(burning(armoured, {}).bandits[0]!.health, 94);
  assertEquals(burning(armoured, { ignoresArmour: true }).bandits[0]!.health, 90);
});
