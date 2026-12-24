import { assert, assertEquals, assertNotEquals } from "@std/assert";
import { files } from "../../src/data.ts";
import type { TowerType } from "../../src/sim/content.ts";
import { createOverworld, pathsOf, type Stop, wavesOf } from "../../src/sim/overworld.ts";
import { contentFrom, gameFiles, rawFiles } from "./fixtures.ts";

const content = contentFrom(files);
const SEEDS = Array.from({ length: 100 }, (_, i) => 1 + i * 7919);
const worlds = SEEDS.map((seed) => createOverworld(content, seed));

const forEachPath = (check: (path: Stop[]) => void) =>
  worlds.forEach((stops) => pathsOf(stops).forEach(check));

Deno.test("the same number always gives the same overworld (FR-005)", () => {
  assertEquals(createOverworld(content, 42), createOverworld(content, 42));
  assertNotEquals(createOverworld(content, 42), createOverworld(content, 43));
});

Deno.test("100 overworlds: every path has 6 stops and ends at the hideout (FR-001)", () => {
  forEachPath((path) => {
    assertEquals(path.map((stop) => stop.column), [0, 1, 2, 3, 4, 5]);
    assertEquals(path.map((stop) => stop.kind === "hideout").lastIndexOf(true), 5);
    assertEquals(path.filter((stop) => stop.kind === "hideout").length, 1);
  });
});

Deno.test("100 overworlds: two or three trails lead on until the last choice (FR-002)", () => {
  for (const stops of worlds) {
    const first = stops.filter((stop) => stop.column === 0);
    assert(first.length === 2 || first.length === 3);
    for (const stop of stops.filter((stop) => stop.column < 4)) {
      assert(stop.next.length === 2 || stop.next.length === 3, `${stop.next}`);
      assert(stop.next.every((id) => stops[id]!.column === stop.column + 1));
    }
    const reached = new Set(stops.flatMap((stop) => stop.next));
    assert(stops.every((stop) => stop.column === 0 || reached.has(stop.id)), "unreachable");
  }
});

Deno.test("100 overworlds: every path has at least three battles before the hideout (FR-003)", () => {
  forEachPath((path) => assert(path.slice(0, 5).filter((stop) => stop.battle).length >= 3));
});

Deno.test("100 overworlds: two battles in a row are on different maps (US5)", () => {
  forEachPath((path) => {
    const maps = path.flatMap((stop) => stop.battle ? [stop.battle.map] : []);
    assert(maps.every((map, i) => map !== maps[i - 1]), `${maps}`);
  });
});

const flat = (types: TowerType[]): TowerType[] =>
  types.flatMap((type) => [type, ...flat(type.upgrades ?? [])]);
const level2 = content.towers.flatMap((base) => base.upgrades ?? []).map((type) => type.id);

/** All sets of upgrades that a player can have unlocked after these stops. */
function unlockable(path: Stop[]): string[][] {
  return path.reduce<string[][]>((sets, { offers }) => {
    const found = sets.flatMap((owned) =>
      offers.map((offer) => {
        const next = offer.kind === "line" && offer.towers.find((id) => !owned.includes(id));
        return next ? [...owned, next] : owned;
      })
    );
    return [...new Map(found.map((set) => [set.toSorted().join(), set])).values()];
  }, [[]]);
}

Deno.test("100 overworlds: two upgrades of level 2 and one of level 3 on every path (FR-009)", () => {
  forEachPath((path) => {
    const isEnough = (owned: string[]) => {
      const basics = owned.filter((id) => level2.includes(id)).length;
      return basics >= 2 && owned.length - basics >= 1;
    };
    assert(
      unlockable(path.slice(0, 5)).some(isEnough),
      JSON.stringify(path.map((stop) => stop.offers)),
    );
  });
});

Deno.test("100 overworlds: no armour before an answer to it could be unlocked (FR-021)", () => {
  const armour = Math.max(...content.bandits.map((bandit) => bandit.armour ?? 0));
  const strong = (id: string) => {
    const { effect } = flat(content.towers).find((type) => type.id === id)!;
    return effect.kind !== "slow" && effect.amount > 1.5 * armour;
  };
  forEachPath((path) => {
    path.forEach((stop, i) => {
      if (!stop.battle) return;
      const outlaws = wavesOf(content, stop).flat().map((group) => group.bandit);
      if (!outlaws.includes("armoured")) return;
      assert(unlockable(path.slice(0, i)).some((owned) => owned.some(strong)), `stop ${i + 1}`);
    });
  });
});

Deno.test("each kind of stop offers what is specified (US1)", () => {
  for (const stop of worlds.flat()) {
    const kinds = stop.offers.map((offer) => offer.kind);
    if (stop.kind === "skirmish") assertEquals([kinds.length, stop.gold], [1, 0]);
    if (stop.kind === "wanted") {
      assertEquals(kinds, ["line", "line"]);
      assert(stop.gold > 0);
      assertNotEquals(stop.offers[0], stop.offers[1]);
    }
    if (stop.kind === "town") assertEquals([kinds, stop.battle], [["gold", "line"], undefined]);
    if (stop.kind === "hideout") assertEquals(kinds, []);
  }
});

Deno.test("the number of outlaws grows with the strength of the stop, but not the bosses", () => {
  const raw = rawFiles();
  raw.waves[0] = [{ bandit: "bandit", count: 4, interval: 3, delay: 0 }];
  const game = gameFiles(raw);
  game.run.stops.forEach((stop) => stop.strength = 4);
  const stop = { kind: "skirmish", column: 0, battle: { gang: "gang", map: "plain", waves: 1 } };
  const simple = contentFrom({ ...game, bandits: rawFiles().bandits });
  // Four times as many, twice as close together.
  assertEquals(wavesOf(simple, stop as Stop), [[
    { bandit: "bandit", count: 16, interval: 1.5, delay: 0 },
  ]]);
  const wanted = { ...stop, kind: "wanted" } as Stop;
  assertEquals(wavesOf(simple, wanted)[0]![0]!.count, 24);
  const boss = contentFrom({ ...game, bandits: [{ ...rawFiles().bandits[0], boss: true }] });
  assertEquals(wavesOf(boss, stop as Stop)[0]![0]!.count, 4);
});

Deno.test("a wanted boss and his escort join only the last wave of a wanted gang (006)", () => {
  const raw = rawFiles();
  raw.waves = [1, 2, 3].map((count) => [{ bandit: "bandit", count, interval: 1, delay: 0 }]);
  const game = gameFiles(raw);
  const boss = { bandit: "dan", count: 1, interval: 1, delay: 3 };
  const escort = { bandit: "bandit", count: 4, interval: 3, delay: 5 };
  game.run.wantedStrength = 1;
  game.run.waves = { skirmish: [2, 2], wanted: [2, 2], hideout: 1 };
  game.run.stops.forEach((stop, i) => Object.assign(stop, { strength: 4, bossHealth: i + 1 }));
  const content = contentFrom({
    ...game,
    bandits: [...raw.bandits, { ...raw.bandits[0], id: "dan", boss: true }],
    gangs: [{ ...game.gangs[0], wanted: [boss, escort] }],
  });
  const battle = { gang: "gang", map: "plain", waves: 2 };
  const waves = (kind: string) => wavesOf(content, { kind, column: 2, battle } as Stop);
  const last = { bandit: "bandit", count: 8, interval: 0.5, delay: 0 };
  assertEquals(waves("skirmish")[1], [last]);
  assertEquals(waves("wanted")[0]!.length, 1);
  assertEquals(waves("wanted")[1], [
    last,
    { ...boss, toughness: 3 },
    { ...escort, count: 16, interval: 1.5 },
  ]);
});
