import { assert, assertEquals } from "@std/assert";
import { apply, bossTrail, type Round, step } from "../../src/sim/round.ts";
import { positionAt } from "../../src/sim/trail.ts";
import { newRound, type rawFiles, run } from "./fixtures.ts";

type Files = ReturnType<typeof rawFiles>;

/** Two trails that are 10 long and meet 4 before the bank. Spot "a" lies between them. */
const twoTrails = (change: (files: Files) => void = () => {}) =>
  newRound((f) => {
    f.map = {
      ...f.map,
      trail: [[0, 2], [4, 2], [4, 4], [8, 4]],
      secondTrail: [[0, 6], [4, 6], [4, 4], [8, 4]],
      spots: [{ id: "a", x: 2, y: 4 }, { id: "b", x: 6, y: 3 }],
    } as Files["map"];
    f.bandits[0]!.health = 1000;
    change(f);
  });
const group = (bandit: string, count: number, interval = 1, delay = 0) => ({
  bandit,
  count,
  interval,
  delay,
});
/** The trails of all outlaws of the next wave, in the order in which they ride in. */
function trailsOf(round: Round): number[] {
  apply(round, { kind: "startWave" });
  return round.arrivals.map(({ trail }) => trail);
}

Deno.test("the outlaws of a group take turns between the trails (FR-002 of 013)", () => {
  assertEquals(trailsOf(twoTrails((f) => f.waves[0] = [group("bandit", 4)])), [0, 1, 0, 1]);
});

Deno.test("a single outlaw takes the trail that the last one did not take", () => {
  const round = twoTrails((f) => f.waves[0] = [group("bandit", 1), group("bandit", 1, 1, 5)]);
  assertEquals(trailsOf(round), [0, 1]);
  // Also from one wave to the next.
  const next = twoTrails((f) => f.waves = [[group("bandit", 1)], [group("bandit", 2)]]);
  apply(next, { kind: "startWave" });
  while (next.phase === "wave") step(next);
  assertEquals(trailsOf(next), [1, 0]);
});

Deno.test("outlaws ride along their own trail and reach the bank after the same time", () => {
  const round = twoTrails((f) => f.waves[0] = [group("bandit", 2, 0.01)]);
  apply(round, { kind: "startWave" });
  run(round, 3);
  const [upper, lower] = round.bandits.map(({ trail, distance }) =>
    positionAt(round.trails[trail]!, distance)
  );
  assertEquals([upper!.y, lower!.y], [2, 6]);
  run(round, 5);
  assertEquals(
    round.bandits.map(({ trail, distance }) => positionAt(round.trails[trail]!, distance).y),
    [4, 4],
  );
  run(round, 2.5);
  assertEquals(round.vault, 100);
});

Deno.test("a tower aims at whoever has the shortest way to the bank, on either trail (FR-004)", () => {
  const round = twoTrails((f) => {
    f.towers[0]!.range = 3;
    f.waves[0] = [group("bandit", 2, 0.5)];
  });
  apply(round, { kind: "build", spot: "a", tower: "gunslinger" });
  apply(round, { kind: "startWave" });
  run(round, 2);
  assert(round.bandits[0]!.health < 1000);
  assertEquals(round.bandits[1]!.health, 1000);
  round.bandits[1]!.distance = round.bandits[0]!.distance + 0.5;
  run(round, 1.2);
  assert(round.bandits[1]!.health < 1000);
});

Deno.test("a blast between the trails hits both sides", () => {
  const round = twoTrails((f) => {
    f.towers[0]!.effect = { kind: "blast", amount: 10, radius: 5 };
    f.towers[0]!.range = 3;
    f.waves[0] = [group("bandit", 2, 0.01)];
  });
  apply(round, { kind: "build", spot: "a", tower: "gunslinger" });
  apply(round, { kind: "startWave" });
  run(round, 2.5);
  assert(round.bandits.every(({ health }) => health < 1000));
});

Deno.test("a doctor heals outlaws on the other trail as well", () => {
  const round = twoTrails((f) => {
    f.bandits.push(
      {
        ...f.bandits[0]!,
        id: "doctor",
        healing: { amount: 50, interval: 1, radius: 5 },
      } as Files["bandits"][number],
    );
    f.waves[0] = [group("bandit", 1), group("doctor", 1)];
  });
  apply(round, { kind: "startWave" });
  run(round, 0.5);
  const [bandit, doctor] = round.bandits;
  assert(bandit!.trail !== doctor!.trail);
  bandit!.health = 500;
  run(round, 1);
  assertEquals(bandit!.health, 550);
});

Deno.test("passengers go on along the trail of their coach", () => {
  const round = twoTrails((f) => {
    f.bandits.push(
      {
        ...f.bandits[0]!,
        id: "coach",
        health: 10,
        passengers: { bandit: "bandit", count: 3 },
      } as Files["bandits"][number],
    );
    f.towers[0]!.range = 3;
    f.waves[0] = [group("bandit", 1, 1, 50), group("coach", 1)];
  });
  apply(round, { kind: "build", spot: "a", tower: "gunslinger" });
  apply(round, { kind: "startWave" });
  run(round, 2.5);
  assertEquals(round.bandits.map(({ trail }) => trail), [1, 1, 1]);
});

Deno.test("the trail of a boss is known before the wave (FR-003 of 013)", () => {
  const withBoss = (before: number) =>
    twoTrails((f) => {
      f.bandits.push({ ...f.bandits[0]!, id: "boss", boss: true } as Files["bandits"][number]);
      f.waves = [[group("bandit", before)], [group("boss", 1)]];
    });
  for (const before of [1, 2]) {
    const round = withBoss(before);
    assertEquals(bossTrail(round), undefined);
    apply(round, { kind: "startWave" });
    while (round.phase === "wave") step(round);
    const said = bossTrail(round);
    assertEquals(said, before % 2);
    assertEquals(trailsOf(round), [said]);
  }
});

Deno.test("on a map with one trail, everybody takes it and no boss is marked", () => {
  const round = newRound((f) => {
    f.bandits.push({ ...f.bandits[0]!, id: "boss", boss: true } as Files["bandits"][number]);
    f.waves[0] = [group("bandit", 3), group("boss", 1)];
  });
  assertEquals(bossTrail(round), undefined);
  assertEquals(trailsOf(round), [0, 0, 0, 0]);
});
