import { assert, assertEquals } from "@std/assert";
import { apply, type GameEvent, type Round, step } from "../../src/sim/round.ts";
import { finishWave, newRound, run, withOutlaw } from "./fixtures.ts";

const build = (round: Round, spot = "a") =>
  apply(round, { kind: "build", spot, tower: "gunslinger" });
const start = (round: Round) => apply(round, { kind: "startWave" });

function runUntil(round: Round, kind: GameEvent["kind"]): GameEvent[] {
  for (let i = 0; i < 10_000; i++) {
    const events = step(round);
    if (events.some((e) => e.kind === kind)) return events;
  }
  throw new Error(`"${kind}" did not happen`);
}

Deno.test("armour takes a fixed amount off every hit", () => {
  const round = newRound(withOutlaw({ armour: 4 }));
  build(round);
  start(round);
  runUntil(round, "shotFired");
  run(round, 0.2);
  assertEquals(round.bandits[0]!.health, 24);
});

Deno.test("at least 1 damage gets through armour", () => {
  const round = newRound(withOutlaw({ armour: 500 }));
  build(round);
  start(round);
  runUntil(round, "shotFired");
  run(round, 0.2);
  assertEquals(round.bandits[0]!.health, 29);
});

/** A doctor followed by two ordinary bandits. */
function doctorRound(radius = 1.5): Round {
  const round = newRound((f) => {
    withOutlaw({ healing: { amount: 8, interval: 2, radius } })(f);
    f.waves[0]!.push({ bandit: "bandit", count: 2, interval: 1, delay: 1 });
  });
  start(round);
  run(round, 3);
  return round;
}

Deno.test("a doctor heals others near him, but not himself and never beyond full health", () => {
  const round = doctorRound();
  for (const bandit of round.bandits) bandit.health = 10;
  round.bandits[1]!.health = 25;
  runUntil(round, "healed");
  // The third bandit is 2 behind the doctor.
  assertEquals(round.bandits.map((b) => b.health), [10, 30, 10]);
});

Deno.test("a doctor heals again after his interval", () => {
  const round = doctorRound(5);
  for (const bandit of round.bandits) bandit.health = 10;
  run(round, 4);
  assertEquals(round.bandits.map((b) => b.health), [10, 26, 26]);
});

Deno.test("healing never saves a bandit that loses its last health in the same step", () => {
  const round = doctorRound(5);
  const second = round.bandits[1]!;
  second.health = 1;
  while (round.bandits[0]!.healsAt - round.step > 1) step(round);
  round.shots.push({
    tower: "gunslinger",
    effect: { kind: "damage", amount: 1 },
    target: second.number,
    aim: { x: 0, y: 0 },
    landsAt: round.step + 1,
  });
  step(round);
  assertEquals(round.bandits.includes(second), false);
});

Deno.test("only a tower with healersFirst prefers a doctor further back", () => {
  for (const healersFirst of [true, undefined]) {
    const round = newRound((f) => {
      withOutlaw({ healing: { amount: 1, interval: 50, radius: 1 } })(f);
      f.waves[0] = [
        { bandit: "bandit", count: 1, interval: 1, delay: 0 },
        { bandit: "outlaw", count: 1, interval: 1, delay: 0.5 },
      ];
      if (healersFirst) Object.assign(f.towers[0]!, { healersFirst });
    });
    start(round);
    run(round, 5);
    build(round);
    run(round, 0.3);
    assertEquals(round.bandits.map((b) => b.health), healersFirst ? [30, 20] : [20, 30]);
  }
});

const coach = { health: 10, passengers: { bandit: "bandit", count: 3 } };

Deno.test("a destroyed stagecoach releases its passengers where it was", () => {
  const round = newRound(withOutlaw(coach));
  build(round);
  start(round);
  runUntil(round, "banditDefeated");
  assertEquals(round.bandits.map((b) => [b.type.id, b.health]), Array(3).fill(["bandit", 30]));
  const [first] = round.bandits;
  assert(round.bandits.every((b) => first!.distance - b.distance < 1 && b.distance > 2));
  assertEquals(round.phase, "wave");
});

Deno.test("the blast that destroys a stagecoach does not hurt its passengers", () => {
  const round = newRound((f) => {
    withOutlaw(coach)(f);
    f.towers[0]!.effect = { kind: "blast", amount: 10, radius: 3 };
  });
  build(round);
  start(round);
  runUntil(round, "banditDefeated");
  assertEquals(round.bandits.map((b) => b.health), [30, 30, 30]);
});

Deno.test("passengers walk at normal speed and pay their own bounty", () => {
  const round = newRound((f) => {
    withOutlaw({ ...coach, bounty: 1 })(f);
    f.bandits[0]!.health = 10;
    f.towers[0]!.cooldown = 0.2;
    f.towers[0]!.effect.bountyFactor = 2;
  });
  build(round);
  start(round);
  runUntil(round, "banditDefeated");
  assertEquals(round.bandits.every((b) => b.slowFactor === 1), true);
  finishWave(round);
  assertEquals(round.cash, 50 + 2 + 3 * 16);
});

Deno.test("a stagecoach at the bank steals its own amount and releases nobody", () => {
  const round = newRound(withOutlaw({ ...coach, theft: 150 }));
  start(round);
  finishWave(round);
  assertEquals([round.vault, round.phase], [50, "building"]);
});

Deno.test("a boss is announced when he appears", () => {
  const round = newRound(withOutlaw({ boss: true, name: "Gang leader" }));
  start(round);
  assertEquals(step(round), [{ kind: "bossAppeared", name: "Gang leader" }]);
});

Deno.test("a tougher bandit has more health, and doctors heal him up to it (006)", () => {
  const round = newRound((f) => {
    withOutlaw({ healing: { amount: 8, interval: 2, radius: 5 } })(f);
    f.waves[0]!.push({ bandit: "bandit", count: 1, interval: 1, delay: 0.5 });
  });
  round.battle.waves[0]![1]!.toughness = 1.5;
  start(round);
  run(round, 1);
  const tough = round.bandits[1]!;
  assertEquals([tough.health, tough.maxHealth, round.bandits[0]!.maxHealth], [45, 45, 30]);
  tough.health = 40;
  runUntil(round, "healed");
  assertEquals(tough.health, 45);
});
