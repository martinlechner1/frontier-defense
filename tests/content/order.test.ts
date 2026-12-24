import { assert, assertEquals } from "@std/assert";
import { linesOf, STOPS } from "../../src/sim/content.ts";
import { type Stop, wavesOf } from "../../src/sim/overworld.ts";
import { shippedContent } from "./play.ts";

const { bandits, gangs, run } = shippedContent();
const bandit = (id: string) => bandits.find((b) => b.id === id)!;
/** One for each gang that can be wanted. */
const wantedBosses = gangs.flatMap((gang) => gang.wanted ?? [])
  .map((group) => bandit(group.bandit)).filter((type) => type.boss);
const minibosses = run.minibosses.map((entry) => bandit(entry.bandit));
/** The first stop at which an outlaw can appear. */
const firstStopOf = (id: string) =>
  Math.min(
    ...gangs.filter((gang) => gang.waves.flat().some((group) => group.bandit === id))
      .map((gang) => gang.from),
  );

Deno.test("the overworld shows every gang with a face of its own (FR-026 of 008)", () => {
  assertEquals(new Set(gangs.map(({ look }) => look.sprite + look.color)).size, gangs.length);
  for (const { id, look, waves } of gangs) {
    const members = new Set(waves.flat().map((group) => bandit(group.bandit).look.sprite));
    assert(members.has(look.sprite), `${id} has no ${look.sprite}`);
  }
});

Deno.test("new outlaws appear gradually (FR-006 of 003)", () => {
  const ordinary = bandits.filter((b) => ![...wantedBosses, ...minibosses].includes(b));
  assertEquals(ordinary.map((b) => [b.id, firstStopOf(b.id)]), [
    ["bandit", 1],
    ["rider", 1],
    ["brute", 1],
    ["armoured", 8],
    ["doctor", 8],
    ["stagecoach", 8],
    ["leader", 15],
  ]);
});

Deno.test("battles become harder with every stop (FR-006 of 003)", () => {
  // What a gang can take in total, on average over all gangs that can wait at a stop.
  const toughness = run.stops.map(({ strength }, i) => {
    const waiting = gangs.filter((gang) => gang.from <= i + 1 && i + 1 <= gang.to);
    const totals = waiting.map((gang) =>
      gang.waves.slice(0, run.waves.skirmish[1]).flat().reduce((sum, { bandit: id, count }) => {
        const { health, passengers } = bandit(id);
        const inside = passengers ? passengers.count * bandit(passengers.bandit).health : 0;
        return sum + count * strength * (health + inside);
      }, 0)
    );
    return totals.reduce((sum, total) => sum + total, 0) / totals.length;
  });
  assert(toughness.every((value, i) => i === 0 || value > toughness[i - 1]!), `${toughness}`);
});

Deno.test("only the gang at the hideout has the gang leader (US1 of 003)", () => {
  const led = gangs.filter((gang) => gang.waves.flat().some((group) => group.bandit === "leader"));
  assertEquals(led.map((gang) => [gang.from, gang.to]), [[STOPS, STOPS]]);
  assertEquals(gangs.filter((gang) => gang.to === STOPS), led);
});

Deno.test("the gang leader alone does not empty a full vault", () => {
  assert(bandit("leader").theft < run.vault);
  assert(bandit("leader").theft >= run.vault / 2);
});

Deno.test("a stagecoach steals at least as much as its passengers would", () => {
  const { passengers, theft } = bandit("stagecoach");
  assert(theft >= passengers!.count * bandit(passengers!.bandit).theft);
});

Deno.test("both base towers can be bought at the first stop, or several gunslingers", () => {
  const prices = shippedContent().towers.map((tower) => linesOf(tower)[0]![0]!.price);
  assert(run.stops[0]!.cash >= prices.reduce((sum, price) => sum + price, 0));
});

Deno.test("a gunslinger is an answer to all armour, also of wanted bosses (FR-006 of 006)", () => {
  const { effect } = shippedContent().towers[0]!;
  assert(effect.kind === "damage");
  for (const { id, name, armour = 0 } of shippedContent().bandits) {
    if (id === "leader") continue;
    assert(armour <= 0.6 * effect.amount, name);
    assert(armour < effect.amount * run.levels[0]!.power / 2, `${name}, level 2`);
  }
});

/** Every battle that the overworld can offer. */
const battles = gangs.flatMap((gang) =>
  run.stops.flatMap((_, column) => {
    if (column + 1 < gang.from || column + 1 > gang.to) return [];
    const kinds = column === STOPS - 1
      ? ["hideout" as const]
      : column === 0
      ? ["skirmish" as const]
      : ["skirmish" as const, "wanted" as const];
    return kinds.map((kind) => {
      const waves = kind === "hideout" ? run.waves.hideout : run.waves[kind][1];
      const battle = { gang: gang.id, map: "prairie", waves };
      const stop: Stop = {
        id: 0,
        column,
        row: 0,
        kind,
        next: [],
        offers: [],
        luck: 0,
        battle,
      };
      return { name: `${kind} against ${gang.id} at stop ${column + 1}`, column, kind, stop };
    });
  })
);

Deno.test("every wave is harder than the one before (FR-002 of 006)", () => {
  for (const { name, stop } of battles) {
    // A miniboss makes his wave stand out, so the one after him may be easier.
    const totals = wavesOf(shippedContent(), stop).map((wave) =>
      wave.filter((group) => !minibosses.includes(bandit(group.bandit))).reduce(
        (sum, { bandit: id, count, toughness = 1 }) => {
          const { health, passengers } = bandit(id);
          const inside = passengers ? passengers.count * bandit(passengers.bandit).health : 0;
          return sum + count * (health * toughness + inside);
        },
        0,
      )
    );
    assert(totals.every((total, i) => i === 0 || total > totals[i - 1]!), `${name}: ${totals}`);
  }
});

Deno.test("each gang has its own boss, only in the last wave when wanted (FR-003 of 006)", () => {
  assertEquals(wantedBosses.length, gangs.filter((gang) => gang.from < STOPS).length);
  assertEquals(new Set(wantedBosses).size, wantedBosses.length);
  for (const { name, kind, stop } of battles) {
    const bosses = wavesOf(shippedContent(), stop).map((wave) =>
      wave.filter((group) => wantedBosses.includes(bandit(group.bandit)))
        .reduce((sum, group) => sum + group.count, 0)
    );
    assertEquals(bosses.slice(0, -1).filter((count) => count > 0), [], name);
    assertEquals(bosses.at(-1), kind === "wanted" ? 1 : 0, name);
  }
});

Deno.test("money and health get harder only at later stops, and never easier again (FR-021, FR-022 of 008)", () => {
  for (const field of ["bountyLoss", "health"] as const) {
    const values = run.stops.map((stop) => stop[field]);
    assert(values.slice(0, 3).every((value) => value === (field === "health" ? 1 : 0)), field);
    assert(values.every((value, i) => i === 0 || value >= values[i - 1]!), field);
    assert(values.at(-1)! > values[0]!, field);
  }
});

Deno.test("the last waves of skirmishes are tougher, those of wanted gangs weaker (FR-029 of 008)", () => {
  const { skirmish: [first, last], wanted } = run.finale;
  assert(first > 0 && last > first && wanted < 0);
  // Outlaws never become weaker during a battle.
  for (const { name, stop } of battles) {
    const toughness = wavesOf(shippedContent(), stop).map((wave) => wave[0]!.toughness ?? 1);
    assert(
      toughness.every((now, i) => i === 0 || now >= toughness[i - 1]!),
      `${name}: ${toughness}`,
    );
  }
});

Deno.test("doctors and coaches wait until there can be enough towers (FR-024 of 008)", () => {
  for (const { id, from, waves } of gangs) {
    if (from === STOPS) continue;
    const first = (type: string) => waves.findIndex((w) => w.some((g) => g.bandit === type)) + 1;
    for (const type of ["doctor", "stagecoach"]) {
      if (first(type) > 0) assert(first(type) >= 6, `${type} of ${id}`);
    }
  }
});

Deno.test("minibosses ride in with waves 5 and 10 of wanted gangs (FR-023 of 008)", () => {
  assertEquals(run.minibosses.map(({ wave }) => wave), [5, 10]);
  for (const { name, kind, stop } of battles) {
    const waves = wavesOf(shippedContent(), stop).flatMap((wave, i) =>
      wave.some((group) => minibosses.includes(bandit(group.bandit))) ? [i + 1] : []
    );
    assertEquals(waves, kind === "wanted" ? [5, 10] : [], name);
  }
  // Tougher than a brute, but weaker than the boss at the end.
  const toughest = bandit("brute").health;
  const weakestBoss = Math.min(...wantedBosses.map((b) => b.health));
  for (const { name, health } of minibosses) {
    assert(health > toughest && health < weakestBoss, name);
  }
});

Deno.test("bosses have five times the health of a brute, and more at later stops (FR-004 of 006)", () => {
  for (const { name, health } of wantedBosses) assert(health >= 5 * bandit("brute").health, name);
  const factors = run.stops.slice(1, -1).map((stop) => stop.bossHealth);
  assert(factors.every((factor, i) => factor >= 1 && (i === 0 || factor > factors[i - 1]!)));
});

Deno.test("bosses look and fight differently (FR-005 of 006)", () => {
  const { length } = wantedBosses;
  assertEquals(new Set(wantedBosses.map((boss) => boss.look.sprite)).size, length);
  const traits = wantedBosses.map(({ health, speed, armour, healing, passengers }) =>
    JSON.stringify([health, speed, armour, healing, passengers])
  );
  assertEquals(new Set(traits).size, length);
});

Deno.test("a wanted boss steals more than others and less than the leader (FR-007 of 006)", () => {
  const ordinary = Math.max(...bandits.filter((b) => !b.boss).map((b) => b.theft));
  for (const { name, theft } of wantedBosses) {
    assert(theft > ordinary && theft < bandit("leader").theft, name);
  }
});

Deno.test("most cash is earned in the battle, not given at the start (FR-024 of 003)", () => {
  const cheapest = Math.min(...shippedContent().towers.map((tower) => tower.price));
  const bountyOf = (id: string): number => {
    const { bounty, passengers } = bandit(id);
    return bounty + (passengers ? passengers.count * bountyOf(passengers.bandit) : 0);
  };
  for (const { name, column, stop } of battles) {
    const { cash } = run.stops[column]!;
    const bounties = wavesOf(shippedContent(), stop).flat()
      .reduce((sum, group) => sum + group.count * bountyOf(group.bandit), 0);
    assert(
      cash <= 0.4 * (cash + bounties),
      `${name}: ${cash} at the start, ${bounties} in bounties`,
    );
    assert(cash <= 10 * cheapest, `${name}: enough for ${cash / cheapest} towers`);
  }
});

Deno.test("wanted gangs are much tougher than skirmishes, but not larger (FR-016 of 008)", () => {
  const firstOf = ({ stop }: typeof battles[number]) =>
    wavesOf(shippedContent(), stop)[0]![0]!.toughness ?? 1;
  /** The health of the last wave. */
  const lastOf = ({ stop }: typeof battles[number]) =>
    wavesOf(shippedContent(), stop).at(-1)!.reduce(
      (sum, { bandit: id, count, toughness = 1 }) => sum + count * bandit(id).health * toughness,
      0,
    );
  const outlawsOf = ({ stop }: typeof battles[number], wave: number) =>
    wavesOf(shippedContent(), stop)[wave]!
      .filter((group) => !minibosses.includes(bandit(group.bandit)))
      .reduce((sum, { count }) => sum + count, 0);
  const wanted = battles.filter(({ kind }) => kind === "wanted");
  assert(wanted.length > 0);
  for (const battle of wanted) {
    const same = battles.find(({ kind, column, stop }) =>
      kind === "skirmish" && column === battle.column &&
      stop.battle!.gang === battle.stop.battle!.gang
    )!;
    assert(firstOf(battle) >= 1.2 * firstOf(same), battle.name);
    assert(lastOf(battle) >= 1.2 * lastOf(same), battle.name);
    for (let wave = 0; wave < run.waves.skirmish[0]; wave++) {
      assertEquals(outlawsOf(battle, wave), outlawsOf(same, wave), battle.name);
    }
  }
});
