import { assert, assertEquals } from "@std/assert";
import { createRandom } from "../../scripts/ai/battles.ts";
import { type Group, measure, verdictOf } from "../../scripts/ai/measure.ts";

/**
 * Made-up runs. Some are going well and some badly, and good runs meet the elixir more often. It does nothing,
 * while the cannon really helps and the rust harms.
 */
function madeUp(count: number, seed = 1): Group[] {
  const random = createRandom(seed);
  const real: Record<string, number> = { cannon: 0.2, rust: -0.15, elixir: 0 };
  return Array.from({ length: count }, () => {
    const chance = 0.2 + 0.5 * random();
    const names = Object.keys(real).filter((name) => name !== "elixir" || chance > 0.45);
    // What the rest of the run brings is the same for all branches of a group.
    const luck = random();
    const noise = () => luck + 0.3 * (random() - 0.5);
    const play = (labels: string[]) => ({
      labels,
      won: noise() < chance + labels.reduce((sum, name) => sum + real[name]!, 0) ? 1 : 0,
    });
    return [play([]), ...names.map((name) => play([name]))];
  });
}

Deno.test("finds the real effects, although good runs meet some things more often", () => {
  const groups = madeUp(3000);
  const found = measure(groups);
  const near = (name: string, value: number) => {
    const { effect, low, high } = found.get(name)!;
    assert(Math.abs(effect - value) < 0.04, `${name}: ${effect}`);
    assert(low < effect && effect < high);
  };
  near("cannon", 0.2);
  near("rust", -0.15);
  near("elixir", 0);
  // What a simple comparison would say instead.
  const all = groups.flat();
  const share = (list: typeof all) => list.reduce((sum, { won }) => sum + won, 0) / list.length;
  const having = all.filter(({ labels }) => labels.includes("elixir"));
  const without = all.filter(({ labels }) => !labels.includes("elixir"));
  assert(share(having) - share(without) > 0.1);
});

Deno.test("the real value lies within the range in about 95 of 100 cases", () => {
  let inside = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const { low, high } = measure(madeUp(250, seed * 1000)).get("cannon")!;
    if (low <= 0.2 && 0.2 <= high) inside++;
  }
  assert(inside >= 52, `${inside} of 60`);
});

Deno.test("fewer runs make a finding less certain", () => {
  const width = (count: number) => {
    const { low, high } = measure(madeUp(count)).get("cannon")!;
    return high - low;
  };
  assert(width(100) > 2 * width(2000));
});

Deno.test("counts in how many groups something was compared", () => {
  const groups: Group[] = [
    [{ labels: [], won: 0 }, { labels: ["a"], won: 1 }, { labels: ["a", "b"], won: 1 }],
    [{ labels: [], won: 0 }, { labels: ["a"], won: 1 }],
    // Nothing to compare with.
    [{ labels: ["b"], won: 1 }],
  ];
  const found = measure(groups);
  assertEquals([found.get("a")!.pairs, found.get("b")!.pairs], [2, 1]);
});

Deno.test("only what is certain and large stands out", () => {
  const finding = (effect: number, low: number, high: number) =>
    verdictOf({ effect, low, high, pairs: 500 });
  assertEquals(finding(0.15, 0.08, 0.22), "stands out");
  assertEquals(finding(-0.15, -0.22, -0.08), "stands out");
  assertEquals(finding(0.15, -0.02, 0.32), "too close to tell");
  assertEquals(finding(0.01, -0.03, 0.05), "normal");
  assertEquals(finding(0.06, 0.02, 0.1), "normal");
});
