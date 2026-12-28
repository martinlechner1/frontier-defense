import { assert, assertAlmostEquals } from "@std/assert";
import { createRandom } from "../../scripts/ai/battles.ts";
import {
  chanceFrom,
  createNet,
  createThought,
  createTrainer,
  pack,
  type Shape,
} from "../../scripts/ai/net.ts";

/** As in net.ts, but with lists that can be searched. */
interface Seen {
  index: number[];
  value: number[];
}
interface Sample {
  main: Seen;
  parts: Seen[];
  target: number;
  group: number;
}

const shape: Shape = { inputs: 7, parts: 5, partOut: 4, layers: [8, 6] };

function randomSeen(size: number, random: () => number): Seen {
  const index = Array.from({ length: size }, (_, i) => i).filter(() => random() < 0.6);
  return { index, value: index.map(() => 2 * random() - 1) };
}
const randomSample = (random: () => number, group = 0): Sample => ({
  main: randomSeen(shape.inputs, random),
  parts: Array.from({ length: Math.floor(random() * 4) }, () => randomSeen(shape.parts, random)),
  target: random(),
  group,
});

Deno.test("the slopes are the ones that small steps lead to", () => {
  const random = createRandom(3);
  const net = createNet(shape, random, Float64Array);
  const batch = pack([0, 0, 0, 1, 2, 2].map((group) => randomSample(random, group)));
  const trainer = createTrainer(net);
  const slopes = trainer.slopes(batch, [0, 1, 2]).slice();
  let checked = 0;
  for (let i = 0; i < net.weights.length; i += 3) {
    const before = net.weights[i]!;
    const h = 1e-5;
    net.weights[i] = before + h;
    const up = trainer.loss(batch, [0, 1, 2]);
    net.weights[i] = before - h;
    const down = trainer.loss(batch, [0, 1, 2]);
    net.weights[i] = before;
    assertAlmostEquals(slopes[i]!, (up - down) / (2 * h), 1e-5);
    if (slopes[i] !== 0) checked++;
  }
  assert(checked > 20);
});

Deno.test("the short way for one changed tower gives the same result", () => {
  const random = createRandom(5);
  const net = createNet(shape, random);
  const thought = createThought(net);
  const { main, parts } = {
    ...randomSample(random),
    parts: [1, 2, 3].map(() => randomSeen(5, random)),
  };
  const next = randomSeen(5, random);
  const changed = (index: number, by: number): Seen => {
    const value = new Map<number, number>(main.index.map((name, i) => [name, main.value[i]!]));
    value.set(index, (value.get(index) ?? 0) + by);
    return { index: [...value.keys()], value: [...value.values()] };
  };
  const full = (main: Seen, parts: Seen[]) => {
    const other = createThought(net);
    other.see(main, parts);
    return other.value();
  };
  thought.see(main, parts);
  const same = (a: number, b: number) => assertAlmostEquals(a, b, 1e-4);
  same(thought.valueWith([2, 0.7], 1, next), full(changed(2, 0.7), [parts[0]!, next, parts[2]!]));
  same(thought.valueWith([0, -1], 3, next), full(changed(0, -1), [...parts, next]));
  same(thought.valueWith([], 0, undefined), full(main, parts.slice(1)));
  same(thought.value(), full(main, parts));
});

Deno.test("learns how likely something is, and which options are better", () => {
  const random = createRandom(9);
  const net = createNet(shape, random);
  const trainer = createTrainer(net);
  // Won more often with a large first input, and with parts whose second number is large.
  const at = ({ index, value }: Seen, place: number) => value[index.indexOf(place)] ?? 0;
  const truth = ({ main, parts }: Sample) => {
    const helping = parts.reduce((sum, part) => sum + Math.max(0, at(part, 1)), 0);
    return 1 / (1 + Math.exp(0.5 - 2 * at(main, 0) - 2 * helping));
  };
  const draw = (group: number) => {
    const sample = randomSample(random, group);
    return { ...sample, target: random() < truth(sample) ? 1 : 0 };
  };
  const batches = Array.from(
    { length: 100 },
    () => pack(Array.from({ length: 400 }, (_, i) => draw(i))),
  );
  for (let step = 0; step < 2500; step++) {
    const groups = Array.from({ length: 64 }, () => Math.floor(random() * 400));
    trainer.learn([{ pack: batches[step % 100]!, groups }], 3e-3 * 0.1 ** (step / 2500));
  }
  const thought = createThought(net);
  let error = 0;
  for (let i = 0; i < 500; i++) {
    const sample = randomSample(random);
    thought.see(sample.main, sample.parts);
    error += Math.abs(chanceFrom(thought.value()) - truth(sample)) / 500;
  }
  assert(error < 0.04, `off by ${error}`);
});
