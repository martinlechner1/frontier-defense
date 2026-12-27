import { assert, assertEquals, assertNotEquals } from "@std/assert";
import { files } from "../../src/data.ts";
import type { TowerType } from "../../src/sim/content.ts";
import { createOverworld, pathsOf, type Stop, wavesOf } from "../../src/sim/overworld.ts";
import { contentFrom, gameFiles, rawFiles } from "./fixtures.ts";

const content = contentFrom(files);
const SEEDS = Array.from({ length: 100 }, (_, i) => 1 + i * 7919);
const worlds = SEEDS.map((seed) => createOverworld(content, seed));

const at = (stops: Stop[], column: number) => stops.filter((stop) => stop.column === column);
const isBattle = (stop: Stop) => stop.battle !== undefined && stop.kind !== "mystery";

/** Every trail of the first overworlds, and a value for each stop of all of them. */
const paths = worlds.slice(0, 25).flatMap(pathsOf);

Deno.test("the same number always gives the same overworld (FR-012)", () => {
  assertEquals(createOverworld(content, 42), createOverworld(content, 42));
  assertNotEquals(createOverworld(content, 42), createOverworld(content, 43));
});

Deno.test("100 overworlds: 15 rows on 5 lanes that end at the hideout (FR-001, FR-002)", () => {
  for (const stops of worlds) {
    assertEquals(stops.map((stop) => stop.id), stops.map((_, i) => i));
    assertEquals(new Set(stops.map((stop) => stop.column)).size, 15);
    assertEquals(at(stops, 14).map((stop) => stop.kind), ["hideout"]);
    assertEquals(stops.filter((stop) => stop.kind === "hideout").length, 1);
    assert(stops.every((stop) => stop.row >= 0 && stop.row < 5));
    for (const stop of stops.filter((stop) => stop.column < 14)) {
      const next = stop.next.map((id) => stops[id]!);
      assert(next.length >= 1 && next.length <= 3);
      assert(next.every((other) => other.column === stop.column + 1));
      if (stop.column < 13) assert(next.every((other) => Math.abs(other.row - stop.row) <= 1));
    }
  }
});

Deno.test("100 overworlds: trails never cross, and every stop can be reached (FR-002, FR-003)", () => {
  for (const stops of worlds) {
    assert(at(stops, 0).length >= 3);
    const reached = new Set(stops.flatMap((stop) => stop.next));
    assert(stops.every((stop) => stop.column === 0 || reached.has(stop.id)));
    for (const a of stops) {
      for (const b of at(stops, a.column).filter((b) => b.row > a.row)) {
        const lowest = Math.min(...b.next.map((id) => stops[id]!.row));
        assert(a.next.every((id) => stops[id]!.row <= lowest), `${a.id} crosses ${b.id}`);
      }
    }
  }
});

Deno.test("every trail has 8 to 10 battles and never three quiet stops in a row (FR-004)", () => {
  for (const path of paths) {
    const battles = path.filter(isBattle).length;
    assert(battles >= 8 && battles <= 10, `${battles} battles`);
    path.forEach((_, i) => assert(i < 2 || path.slice(i - 2, i + 1).some((stop) => stop.battle)));
  }
});

Deno.test("100 overworlds: skirmishes first, a town before the hideout, no early gangs (FR-005)", () => {
  for (const stops of worlds) {
    assert(at(stops, 0).every((stop) => stop.kind === "skirmish"));
    assert(at(stops, 13).every((stop) => stop.kind === "town"));
    assert([1, 2].flatMap((i) => at(stops, i)).every((stop) => stop.kind !== "wanted"));
  }
});

Deno.test("100 overworlds: no two towns, camps or wanted gangs in a row (FR-006)", () => {
  for (const stops of worlds) {
    for (const stop of stops.filter((stop) => ["town", "camp", "wanted"].includes(stop.kind))) {
      assert(stop.next.every((id) => stops[id]!.kind !== stop.kind), `${stop.kind} ${stop.id}`);
    }
  }
});

Deno.test("100 overworlds: every trail passes a town before the last one (FR-007 of 009)", () => {
  assert(paths.every((path) => path.slice(0, 13).some((stop) => stop.kind === "town")));
});

Deno.test("100 overworlds: never three skirmishes in a row on a trail (FR-025)", () => {
  for (const stops of worlds) {
    const isSkirmish = (id: number) => stops[id]!.kind === "skirmish";
    for (const stop of stops.filter((stop) => isSkirmish(stop.id))) {
      for (const id of stop.next.filter(isSkirmish)) {
        assert(!stops[id]!.next.some(isSkirmish), `after ${stop.id} and ${id}`);
      }
    }
  }
});

Deno.test("100 overworlds: a split leads to different kinds of stops, gangs and maps (FR-025)", () => {
  let same = 0;
  let pairs = 0;
  for (const stops of worlds) {
    for (const { column, next } of stops.filter((stop) => stop.next.length > 1)) {
      // The row of towns is always the same.
      if (column === 12) continue;
      const ways = next.map((id) => stops[id]!);
      assert(new Set(ways.map((stop) => stop.kind)).size > 1, `after row ${column + 1}`);
      const battles = ways.flatMap(({ battle }) => battle ? [battle] : []);
      if (battles.length < 2) continue;
      pairs++;
      assertEquals(new Set(battles.map(({ map }) => map)).size, battles.length);
      if (new Set(battles.map(({ gang }) => gang)).size < battles.length) same++;
    }
  }
  assert(same < pairs / 20, `${same} of ${pairs} splits lead to the same gang twice`);
});

Deno.test("two battles in a row are on different maps (US5 of 003)", () => {
  for (const path of paths) {
    const maps = path.flatMap((stop) => stop.battle ? [stop.battle.map] : []);
    assert(maps.every((map, i) => map !== maps[i - 1]), `${maps}`);
  }
});

Deno.test("in most overworlds, trails differ by two battles or wanted gangs (SC-002)", () => {
  /** The fewest and the most stops of this sort on any way from here to the hideout. */
  const spread = (stops: Stop[], counts: (stop: Stop) => boolean) => {
    const range: [number, number][] = [];
    for (const stop of stops.toReversed()) {
      const next = stop.next.map((id) => range[id]!);
      const own = Number(counts(stop));
      range[stop.id] = [
        own + Math.min(...next.map((r) => r[0]), next.length ? Infinity : 0),
        own + Math.max(...next.map((r) => r[1]), 0),
      ];
    }
    const first = at(stops, 0).map((stop) => range[stop.id]!);
    return Math.max(...first.map((r) => r[1])) - Math.min(...first.map((r) => r[0]));
  };
  const different = worlds.filter((stops) =>
    spread(stops, isBattle) >= 2 || spread(stops, (stop) => stop.kind === "wanted") >= 2
  );
  assert(different.length >= 90, `${different.length} of 100`);
});

const flat = (types: TowerType[]): TowerType[] =>
  types.flatMap((type) => [type, ...flat(type.upgrades ?? [])]);
const secondRow = content.towers.flatMap((base) => base.upgrades ?? []).map((type) => type.id);

/** What a player owns who always takes the first offer after a battle, and nothing elsewhere. */
function ownedAfter(path: Stop[]): string[] {
  const owned: string[] = [];
  for (const { offers } of path.filter(isBattle)) {
    const offer = offers[0];
    const next = offer?.kind === "line" && offer.towers.find((id) => !owned.includes(id));
    if (next) owned.push(next);
  }
  return owned;
}

Deno.test("two upgrades of the second row and one of the third on every trail (FR-007)", () => {
  for (const path of paths) {
    const owned = ownedAfter(path);
    const basics = owned.filter((id) => secondRow.includes(id)).length;
    assert(basics >= 2 && owned.length > basics, `${owned}`);
  }
});

Deno.test("no armour before an answer to it could be unlocked (FR-007)", () => {
  const armour = Math.max(...content.bandits.map((bandit) => bandit.armour ?? 0));
  const strong = (id: string) => {
    const { effect } = flat(content.towers).find((type) => type.id === id)!;
    return effect.kind !== "slow" && effect.amount > 1.5 * armour;
  };
  const armoured = new Set(content.bandits.filter((b) => b.armour).map((bandit) => bandit.id));
  const hasArmour = new Map<Stop, boolean>();
  for (const stop of new Set(paths.flat())) {
    hasArmour.set(stop, wavesOf(content, stop).flat().some((g) => armoured.has(g.bandit)));
  }
  for (const path of paths) {
    const first = path.findIndex((stop) => hasArmour.get(stop));
    assert(ownedAfter(path.slice(0, first)).some(strong), `stop ${first + 1}`);
  }
});

Deno.test("each kind of stop offers what is specified (US2)", () => {
  const seen = new Set<string>();
  for (const stop of worlds.flat()) {
    const kinds = stop.offers.map((offer) => offer.kind);
    seen.add(stop.kind);
    if (stop.battle && stop.kind !== "hideout") {
      assertEquals(kinds, ["line", "line"]);
      assertNotEquals(stop.offers[0], stop.offers[1]);
    }
    if (stop.kind === "town") {
      assertEquals(kinds, ["line", "line", "bonus", "buff", "gold"]);
    }
    if (stop.kind === "camp") assertEquals(kinds, ["gold", "bonus"]);
    if (stop.kind === "mystery") {
      assertEquals(stop.event === undefined, stop.battle !== undefined);
      if (stop.event) assertEquals(kinds, ["line", "bonus"]);
    }
    if (stop.kind === "hideout") assertEquals(kinds, []);
    if (["town", "camp"].includes(stop.kind)) assertEquals(stop.battle, undefined);
  }
  assertEquals(seen.size, 6);
  // Decides about bets and buffs.
  assert(worlds.flat().every((stop) => stop.luck >= 0 && stop.luck < 1));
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
  // Wanted gangs are not larger, but tougher (FR-016 of 008).
  const wanted = { ...stop, kind: "wanted" } as Stop;
  assertEquals(wavesOf(simple, wanted), [[
    { bandit: "bandit", count: 16, interval: 1.5, delay: 0, toughness: 1.5 },
  ]]);
  const boss = contentFrom({ ...game, bandits: [{ ...rawFiles().bandits[0], boss: true }] });
  assertEquals(wavesOf(boss, stop as Stop)[0]![0]!.count, 4);
});

Deno.test("outlaws in skirmishes and ambushes have their own health, but not at the hideout (008)", () => {
  const raw = rawFiles();
  raw.waves = [[{ bandit: "bandit", count: 1, interval: 1, delay: 0 }]];
  const game = gameFiles(raw);
  game.run.skirmishStrength = 1.5;
  const content = contentFrom(game);
  const battle = { gang: "gang", map: "plain", waves: 1 };
  const toughness = (kind: string) =>
    wavesOf(content, { kind, column: 2, battle } as Stop)[0]![0]!.toughness ?? 1;
  assertEquals(["skirmish", "mystery", "hideout"].map(toughness), [1.5, 1.5, 1]);
});

Deno.test("all outlaws become tougher during a battle, also bosses (FR-019 of 008)", () => {
  const raw = rawFiles();
  const group = (bandit: string) => ({ bandit, count: 1, interval: 1, delay: 0 });
  raw.waves = [1, 2, 3].map(() => [group("bandit"), group("dan")]);
  const game = gameFiles(raw);
  Object.assign(game.run, { waveGrowth: 1, skirmishStrength: 2, wantedStrength: 3 });
  game.run.waves = { skirmish: [3, 3], wanted: [3, 3], hideout: 3 };
  game.run.stops.forEach((stop) => stop.bossHealth = 2);
  const content = contentFrom({
    ...game,
    bandits: [...raw.bandits, { ...raw.bandits[0], id: "dan", boss: true }],
  });
  const battle = { gang: "gang", map: "plain", waves: 3 };
  const toughness = (kind: string) =>
    wavesOf(content, { kind, column: 2, battle } as Stop)
      .map((wave) => wave.map((group) => group.toughness ?? 1));
  assertEquals(toughness("hideout"), [[1, 1], [1.5, 1.5], [2, 2]]);
  assertEquals(toughness("skirmish").map(([ordinary]) => ordinary), [2, 3, 4]);
  assertEquals(toughness("wanted"), [[3, 6], [4.5, 9], [6, 12]]);
  // A longer battle ends with the same toughness, but takes longer to get there.
  const short = { ...battle, waves: 2 };
  const last = wavesOf(content, { kind: "hideout", column: 2, battle: short } as Stop).at(-1)!;
  assertEquals(last.map((group) => group.toughness), [2, 2]);
});

Deno.test("the last waves have a strength of their own for each kind of battle (FR-029 of 008)", () => {
  const raw = rawFiles();
  raw.waves = [1, 2, 3].map(() => [{ bandit: "bandit", count: 1, interval: 1, delay: 0 }]);
  const game = gameFiles(raw);
  Object.assign(game.run, { waveGrowth: 2, skirmishStrength: 1, wantedStrength: 1 });
  game.run.waves = { skirmish: [3, 3], wanted: [3, 3], hideout: 3 };
  game.run.finale = { skirmish: [0, 13], wanted: -1 };
  const content = contentFrom(game);
  const battle = { gang: "gang", map: "plain", waves: 3 };
  const toughness = (kind: string, column: number) =>
    wavesOf(content, { kind, column, battle } as Stop).map(([group]) => group!.toughness ?? 1);
  // Hardly any difference in the middle of the battle, and more of it at later stops.
  assertEquals(toughness("skirmish", 0), [1, 2, 3]);
  assertEquals(toughness("skirmish", 13), [1, 2 + 13 / 16, 16]);
  assertEquals(toughness("wanted", 13), [1, 2 - 1 / 16, 2]);
  assertEquals(toughness("hideout", 14), [1, 2, 3]);
});

Deno.test("outlaws at later stops have more health in every kind of battle (FR-022 of 008)", () => {
  const raw = rawFiles();
  raw.waves = [[{ bandit: "bandit", count: 1, interval: 1, delay: 0 }]];
  const game = gameFiles(raw);
  Object.assign(game.run, { skirmishStrength: 2, wantedStrength: 3 });
  game.run.stops.forEach((stop, i) => stop.health = 1 + i);
  const content = contentFrom(game);
  const battle = { gang: "gang", map: "plain", waves: 1 };
  const toughness = (kind: string, column: number) =>
    wavesOf(content, { kind, column, battle } as Stop)[0]![0]!.toughness;
  assertEquals([toughness("skirmish", 1), toughness("skirmish", 4)], [4, 10]);
  assertEquals([toughness("wanted", 4), toughness("hideout", 14)], [15, 15]);
});

Deno.test("minibosses join their waves of a wanted gang only (FR-023 of 008)", () => {
  const raw = rawFiles();
  raw.waves = [1, 2, 3, 4].map(() => [{ bandit: "bandit", count: 1, interval: 1, delay: 0 }]);
  const game = gameFiles(raw);
  game.run.minibosses = [{ wave: 2, bandit: "quinn" }, { wave: 4, bandit: "quinn" }];
  game.run.waves = { skirmish: [4, 4], wanted: [4, 4], hideout: 4 };
  game.run.wantedStrength = 1;
  game.run.stops.forEach((stop) => Object.assign(stop, { strength: 3, bossHealth: 2 }));
  const content = contentFrom({
    ...game,
    bandits: [...raw.bandits, { ...raw.bandits[0], id: "quinn", boss: true }],
  });
  const battle = { gang: "gang", map: "plain", waves: 4 };
  const quinns = (kind: string) =>
    wavesOf(content, { kind, column: 2, battle } as Stop).map((wave) =>
      wave.filter((group) => group.bandit === "quinn")
        .map(({ count, toughness }) => [count, toughness])
    );
  // The last wave belongs to the gang's own boss.
  assertEquals(quinns("wanted"), [[], [[1, 2]], [], []]);
  for (const kind of ["skirmish", "hideout"]) assertEquals(quinns(kind).flat(), [], kind);
});

Deno.test("a wanted boss and his escort join only the last wave of a wanted gang (006)", () => {
  const raw = rawFiles();
  raw.waves = [1, 2, 3].map((count) => [{ bandit: "bandit", count, interval: 1, delay: 0 }]);
  const game = gameFiles(raw);
  const boss = { bandit: "dan", count: 1, interval: 1, delay: 3 };
  const escort = { bandit: "bandit", count: 4, interval: 3, delay: 5 };
  game.run.wantedStrength = 2;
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
    { ...last, toughness: 2 },
    { ...boss, toughness: 6 },
    { ...escort, count: 16, interval: 1.5, toughness: 2 },
  ]);
});

Deno.test("every map comes up about equally often (User Story 2 of 012)", () => {
  const fought = worlds.flat().flatMap((stop) => stop.battle ? [stop.battle.map] : []);
  for (const { id } of content.maps) {
    const share = fought.filter((map) => map === id).length / fought.length * content.maps.length;
    assert(share > 0.85 && share < 1.15, `${id}: ${share.toFixed(2)} times the average`);
  }
});
