import { assert, assertEquals } from "@std/assert";
import { createRandom } from "../../scripts/ai/battles.ts";
import { play, rulesFor } from "../../scripts/ai/experiments.ts";
import { learnFrom, themedRun, tryAnything } from "../../scripts/ai/lessons.ts";
import { createTrainer } from "../../scripts/ai/net.ts";
import { currentPlayer } from "../../scripts/ai/player.ts";
import { type Brain, fits, keepBest, resume, write } from "../../scripts/ai/state.ts";
import { tenthsOf } from "../../scripts/ai/measure.ts";
import {
  battleOn,
  createThinker,
  newMind,
  type Option,
  optionsIn,
  thinkingPlayer,
} from "../../scripts/ai/thinker.ts";
import { type Content, linesOf } from "../../src/sim/content.ts";
import { createView } from "../../scripts/ai/view.ts";
import { createRound, type Round } from "../../src/sim/round.ts";
import {
  battleOf,
  choicesAt,
  createRun,
  currentStop,
  reachable,
  travel,
} from "../../src/sim/run.ts";
import { shippedContent } from "../content/play.ts";

const content = shippedContent();
const mind = newMind(content, createRandom(1));
const thinker = createThinker(content, mind);

/** A run at a stop of this kind, wherever the first one is. */
function arriveAt(kind: string, seed: number) {
  for (let i = seed; i < seed + 200; i++) {
    const run = createRun(content, i);
    while (run.path.length < 14) {
      const next = reachable(run);
      const wanted = next.find((stop) => stop.kind === kind);
      travel(run, (wanted ?? next[0]!).id);
      if (wanted) return run;
      run.phase = "travelling";
    }
  }
  throw new Error(`no ${kind}`);
}

Deno.test("the AI does not see dice, offers of later stops, or what a mystery hides", () => {
  for (const kind of ["skirmish", "mystery", "town"]) {
    const run = arriveAt(kind, 40);
    const here = currentStop(run)!.id;
    const seen = thinker.view.seeRun(run);
    const hidden = {
      ...run,
      seed: 1,
      stops: run.stops.map((stop) => ({
        ...stop,
        luck: 1 - stop.luck,
        offers: [],
        ...(stop.event !== undefined && { event: content.events.at(-1)!.id }),
      })),
    };
    assertEquals(hidden.stops[here]!.kind, kind as "town");
    assertEquals(thinker.view.seeRun(hidden), seen);
  }
});

Deno.test("the AI sees the next wave, but none after it", () => {
  const run = arriveAt("wanted", 60);
  const battle = battleOf(content, run);
  const start = createRound(content, battle);
  const seen = thinker.view.battleView(run, start).see(start);
  const withWaves = (waves: typeof battle.waves) => {
    const round = createRound(content, { ...battle, waves });
    return thinker.view.battleView(run, round).see(round);
  };
  const { waves } = battle;
  assertEquals(withWaves([waves[0]!, ...waves.slice(1).reverse()]), seen);
  assert(write(withWaves([waves.at(-1)!, ...waves.slice(1)])) !== write(seen));
});

Deno.test("judging an option gives the same as looking at the game after it", () => {
  const run = arriveAt("skirmish", 80);
  run.unlocked.push("marksman", "powder-keg");
  const start = createRound(content, { ...battleOf(content, run), cash: 2500 });
  const { judge, seen, tactics } = thinker.battleMind(run, start);
  const random = createRandom(4);
  let checked = 0;
  let expected: { value: number; option: Option; step: number } | undefined;
  const now = (round: Round) => {
    // No option at all leaves only the look at the game itself, with the mark for keeping the money.
    const thought = judge(round, []).keep;
    return { thought, seen: seen.see(round) };
  };
  battleOn(start, {
    choose(round, options) {
      // If nothing was affordable any more, the battle has gone on.
      if (expected?.step === round.step) {
        // The same tower, sold for nothing and bought for nothing, changes nothing.
        const place = round.towers.findIndex(({ spot }) => spot === expected!.option.spot);
        const { type, level, spot } = round.towers[place] ?? {};
        if (type && level && spot) {
          const same: Option = {
            command: { kind: "train", spot: spot.id },
            price: 0,
            spot,
            type,
            level,
            place,
          };
          const [value] = judge(round, [same]).values;
          assert(Math.abs(value! - expected.value) < 1e-3, `${value} is not ${expected.value}`);
          checked++;
        }
      }
      expected = undefined;
      assert(Number.isFinite(now(round).thought));
      if (random() < 0.3) return tactics.choose(round, options);
      const option = options[Math.floor(random() * options.length)]!;
      expected = { value: judge(round, [option]).values[0]!, option, step: round.step };
      return option;
    },
  });
  assert(checked > 5, `only ${checked} checked`);
});

Deno.test("plays whole runs by the rules, and the same way every time", () => {
  for (const seed of [1, 2, 3]) {
    const first = play(content, thinker.player, seed);
    assertEquals(play(content, createThinker(content, mind).player, seed), first);
    assert(first.battles.length > 0);
  }
});

Deno.test("lessons are examples with chances and options of the same decision", () => {
  const lessons = learnFrom(content, thinker, {
    first: 600,
    most: 12,
    until: Infinity,
    help: { battle: 1, run: 1 },
  });
  for (const { targets, groups } of [lessons.run, lessons.battle]) {
    assert(targets.length > 0);
    assert(targets.every((target) => target >= 0 && target <= 1));
    assert(groups.some((from, i) => (groups[i + 1] ?? from) - from > 1));
  }
});

Deno.test("a training goes on exactly where it was interrupted", () => {
  const { battle } = learnFrom(content, thinker, {
    first: 500,
    most: 6,
    until: Infinity,
    help: { battle: 1, run: 1 },
  });
  const learned = resume(content, "a", createRandom(2));
  const batch = { pack: battle, groups: [0, 1, 2, 3] };
  const trainer = createTrainer(learned.mind.battle);
  for (let i = 0; i < 5; i++) trainer.learn([batch], 1e-3);
  learned.trainers = { run: createTrainer(learned.mind.run).state, battle: trainer.state };
  learned.hours = 2;
  learned.best = 0.5;
  const saved = write(learned);

  const later = resume(content, "a", createRandom(3), saved);
  assertEquals(later, learned);
  const going = createTrainer(later.mind.battle, later.trainers.battle);
  assertEquals(going.learn([batch], 1e-3), trainer.learn([batch], 1e-3));
  assertEquals(later.mind.battle.weights, learned.mind.battle.weights);
  // For another game, the results so far do not count.
  assertEquals(resume(content, "b", createRandom(3), saved).best, 0);
});

Deno.test("when the game gets a new map, a training keeps all that it has learned", () => {
  const small = { ...content, maps: content.maps.slice(0, -1) };
  const saved = write(resume(small, "a", createRandom(2)));
  const before = resume(small, "a", createRandom(2), saved);
  const after = resume(content, "b", createRandom(3), saved);
  assertEquals([after.best, after.hours], [0, before.hours]);
  const [old, now] = [createThinker(small, before.smooth), createThinker(content, after.smooth)];
  const run = createRun(small, 5);
  assertEquals(now.chance(run), old.chance(run));
  travel(run, reachable(run)[0]!.id);
  const round = createRound(small, battleOf(small, run));
  const options = optionsIn(round);
  assertEquals(
    now.battleMind(run, round).judge(round, options),
    old.battleMind(run, round).judge(round, options),
  );
  // The new map is like the average one at first, and nothing is missing for going on.
  const { inputs } = createView(content);
  const place = inputs.battle.indexOf(`map ${content.maps.at(-1)!.id}`);
  assert(place >= 0);
  assertEquals(
    after.mind.battle.weights.length,
    after.trainers.battle?.mean.length ??
      after.mind.battle.weights.length,
  );
});

Deno.test("the best AI is saved together with how good it is, so an interruption cannot lose it", () => {
  const learned = resume(content, "a", createRandom(2));
  const [brains, states]: [Brain[], number[]] = [[], []];
  const files = {
    saveBrain: (brain: Brain) => void brains.push(brain),
    saveState: ({ best }: typeof learned) => void states.push(best),
  };
  for (const won of [0.5, 0.4, 0.6]) keepBest(learned, { hours: 1, won, mind }, files);
  assertEquals(brains.map(({ trained }) => trained.won), [0.5, 0.6]);
  assertEquals(states, [0.5, 0.6]);
  assert(fits(content, brains[0]!));
});

Deno.test("an AI does not fit a game with the same number of things in another order", () => {
  const { inputs } = createView(content);
  const brain: Brain = { game: "a", inputs, trained: { hours: 1, won: 0.5 }, mind };
  assert(fits(content, brain));
  assert(!fits({ ...content, towers: content.towers.toReversed() }, brain));
  assert(!fits({ ...content, maps: content.maps.slice(1) }, brain));
  // An AI from before the names were saved.
  const { inputs: _, ...old } = brain;
  assert(!fits(content, old as Brain));
});

Deno.test("random decisions also buy something in town", () => {
  const run = arriveAt("town", 1);
  run.nuggets = 1000;
  const random = createRandom(4);
  const picks = Array.from({ length: 60 }, () => tryAnything(thinker, run, random));
  assert(picks.some((pick) => pick === undefined));
  assert(new Set(picks.map((pick) => pick?.index)).size > 2);
});

Deno.test("without interest, bonuses pay none either", () => {
  const rule = rulesFor(content, thinker.player, 1).find(({ name }) =>
    name === "gets no interest"
  )!;
  const run = arriveAt("skirmish", 1);
  run.bonuses = content.run.bonuses.map(({ id }) => id);
  assert(battleOf(content, run).interest.share > 0);
  assertEquals(battleOf(rule.content!, run).interest, { share: 0, limit: 0 });
  assertEquals(battleOf(rule.content!, run).cash, battleOf(content, run).cash);
});

Deno.test("some practice runs follow one line of towers, and every line gets its turn", () => {
  const lines = content.towers.flatMap(linesOf).filter((line) => line.length > 2);
  const random = createRandom(9);
  const seen = new Set<string>();
  for (let seed = 0; seed < 300; seed++) {
    const run = themedRun(content, seed, random);
    assertEquals(run.phase, "travelling");
    const own = lines.filter((line) => line.slice(1).every(({ id }) => run.unlocked.includes(id)));
    for (const line of own) seen.add(line.at(-1)!.id);
    for (const { tower } of run.buffs) {
      assert(content.towers.some(({ id }) => id === tower) || run.unlocked.includes(tower));
    }
  }
  assertEquals(seen.size, new Set(lines.map((line) => line.at(-1)!.id)).size);
});

Deno.test("a player with changed values keeps to them, and knows the game as it is afterwards", () => {
  const mind = newMind(content, createRandom(3));
  const dear = structuredClone(content);
  for (const type of dear.towers.flatMap(linesOf).flat()) type.training = [1e9, 1e9];
  const player = thinkingPlayer(mind);
  const trained = (content: Content) =>
    [1, 2, 3].flatMap((seed) => play(content, player, seed).battles)
      .flatMap(({ bought }) => bought).filter((entry) => /[23]@/.test(entry)).length;
  const before = trained(content);
  assert(before > 0);
  assertEquals(trained(dear), 0);
  assertEquals(trained(content), before);
});

Deno.test("whoever may not take something takes the best of the rest", () => {
  const run = arriveAt("town", 40);
  run.nuggets = 1000;
  const values = JSON.parse(Deno.readTextFileSync("scripts/ai/values.json"));
  const habits = JSON.parse(Deno.readTextFileSync("scripts/ai/habits.json")).habits;
  for (const player of [thinkingPlayer(mind), currentPlayer({ habits, values })]) {
    const choices = choicesAt(content, run, currentStop(run)!);
    const seen = new Set<number>();
    while (true) {
      const pick = player.decide(
        content,
        run,
        (choice) =>
          !seen.has(choices.findIndex((other) => JSON.stringify(other) === JSON.stringify(choice))),
      );
      if (!pick) break;
      assert(!seen.has(pick.index), "took what it may not");
      seen.add(pick.index);
    }
    assertEquals(player.decide(content, run, () => false), undefined);
  }
});

Deno.test("estimates are sorted into tenths, with how many of them were won", () => {
  const tenths = tenthsOf([
    { chance: 0.71, won: true },
    { chance: 0.79, won: false },
    { chance: 0.05, won: false },
    { chance: 1, won: true },
  ]);
  assertEquals(tenths.map(({ count }) => count), [1, 0, 0, 0, 0, 0, 0, 2, 0, 1]);
  assertEquals(tenths[7]!.won, 0.5);
  assertEquals(tenths[7]!.said, 0.75);
});
