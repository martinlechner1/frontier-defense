/**
 * A small neural network that estimates a chance. Similar parts, such as towers, go through the same layer and
 * are added up, so that their number and order do not matter. See research.md of 010-strategy-ai.
 */

type Floats = Float32Array | Float64Array;

/** Only the inputs that are not 0. */
export interface Seen {
  index: ArrayLike<number>;
  value: ArrayLike<number>;
}

export interface Shape {
  inputs: number;
  /** Inputs of one part, and what remains of it. */
  parts: number;
  partOut: number;
  layers: [number, number];
}

export interface Net {
  shape: Shape;
  weights: Floats;
}

export interface Sample {
  main: Seen;
  parts: Seen[];
  /** From 0 to 1. */
  target: number;
  /** Samples of the same group are options of the same decision. */
  group: number;
}

/** What an input below 0 is multiplied with after each layer. */
const LEAK = 0.05;
/** How much the differences within a group count, compared with the chance itself. */
const DIFFERENCES = 4;

export const chanceFrom = (value: number) => 1 / (1 + Math.exp(-value));

/** Where the weights of each layer begin. All weights that belong to one input lie next to each other. */
function places({ inputs, parts, partOut, layers: [first, second] }: Shape) {
  const part = 0;
  const partBias = part + parts * partOut;
  const one = partBias + partOut;
  /** What the parts add up to are further inputs. */
  const sum = one + inputs * first;
  const oneBias = sum + partOut * first;
  const two = oneBias + first;
  const twoBias = two + first * second;
  const three = twoBias + second;
  const threeBias = three + second;
  return { part, partBias, one, sum, oneBias, two, twoBias, three, threeBias, size: threeBias + 1 };
}

export function createNet(
  shape: Shape,
  random: () => number,
  Kind: Float32ArrayConstructor | Float64ArrayConstructor = Float32Array,
): Net {
  const at = places(shape);
  const weights = new Kind(at.size);
  const [first, second] = shape.layers;
  const fill = (from: number, to: number, size: number) => {
    for (let i = from; i < to; i++) weights[i] = (2 * random() - 1) * size;
  };
  // Most inputs are 0, so more than a few never add up.
  fill(at.part, at.partBias, 0.4);
  fill(at.one, at.oneBias, 0.25);
  fill(at.two, at.twoBias, Math.sqrt(6 / first));
  fill(at.three, at.threeBias, 0.5 / Math.sqrt(second));
  return { shape, weights };
}

/**
 * The same weights for other inputs. For each new input of the main list and of the parts, a function gives the
 * places of the old ones that it is the average of.
 */
export function withInputs(
  shape: Shape,
  weights: Floats,
  main: readonly number[][],
  parts: readonly number[][],
): { shape: Shape; weights: Floats } {
  const wanted = { ...shape, inputs: main.length, parts: parts.length };
  const [from, to] = [places(shape), places(wanted)];
  const out: Floats = new (weights.constructor as Float32ArrayConstructor)(to.size);
  const move = (list: readonly number[][], start: number, target: number, size: number) =>
    list.forEach((old, i) => {
      for (const place of old) {
        for (let j = 0; j < size; j++) {
          out[target + i * size + j]! += weights[start + place * size + j]! / old.length;
        }
      }
    });
  move(parts, from.part, to.part, shape.partOut);
  move(main, from.one, to.one, shape.layers[0]);
  out.set(weights.subarray(from.partBias, from.one), to.partBias);
  out.set(weights.subarray(from.sum), to.sum);
  return { shape: wanted, weights: out };
}

/** Adds what the inputs contribute to the next layer. */
function add(out: Floats, w: Floats, from: number, size: number, seen: Seen, factor = 1) {
  const { index, value } = seen;
  for (let k = 0; k < index.length; k++) {
    const start = from + index[k]! * size;
    const x = value[k]! * factor;
    for (let j = 0; j < size; j++) out[j]! += w[start + j]! * x;
  }
}

/** Thinks about one situation, and quickly about what differs from it in one part. */
export function createThought({ shape, weights: w }: Net) {
  const at = places(shape);
  const { partOut } = shape;
  const [first, second] = shape.layers;
  const base = new Float64Array(first);
  const work = new Float64Array(first);
  const next = new Float64Array(second);
  const changed = new Float64Array(partOut);
  let known: Float64Array[] = [];

  function look(part: Seen): Float64Array {
    const out = new Float64Array(partOut);
    for (let j = 0; j < partOut; j++) out[j] = w[at.partBias + j]!;
    add(out, w, at.part, partOut, part);
    for (let j = 0; j < partOut; j++) if (out[j]! < 0) out[j]! *= LEAK;
    return out;
  }
  function addPart(out: Float64Array, part: Float64Array) {
    for (let i = 0; i < partOut; i++) {
      const x = part[i]!;
      if (x === 0) continue;
      const start = at.sum + i * first;
      for (let j = 0; j < first; j++) out[j]! += w[start + j]! * x;
    }
  }
  function finish(input: Float64Array): number {
    for (let j = 0; j < second; j++) next[j] = w[at.twoBias + j]!;
    for (let i = 0; i < first; i++) {
      const x = input[i]! < 0 ? input[i]! * LEAK : input[i]!;
      const start = at.two + i * second;
      for (let j = 0; j < second; j++) next[j]! += w[start + j]! * x;
    }
    let out = w[at.threeBias]!;
    for (let j = 0; j < second; j++) {
      out += w[at.three + j]! * (next[j]! < 0 ? next[j]! * LEAK : next[j]!);
    }
    return out;
  }
  return {
    see(main: Seen, parts: readonly Seen[]) {
      for (let j = 0; j < first; j++) base[j] = w[at.oneBias + j]!;
      add(base, w, at.one, first, main);
      known = parts.map(look);
      for (const part of known) addPart(base, part);
    },
    /** The larger, the more likely. See chanceFrom. */
    value: () => finish(base),
    /**
     * As if some inputs were larger by an amount, given as input and amount in turns, and as if the part at this
     * place were another one. A place after the last one adds a part, and no part takes it away.
     */
    valueWith(inputs: readonly number[], place: number, part: Seen | undefined): number {
      work.set(base);
      for (let k = 0; k < inputs.length; k += 2) {
        const start = at.one + inputs[k]! * first;
        const x = inputs[k + 1]!;
        for (let j = 0; j < first; j++) work[j]! += w[start + j]! * x;
      }
      if (place >= 0) {
        const [old, other] = [known[place], part && look(part)];
        for (let i = 0; i < partOut; i++) changed[i] = (other?.[i] ?? 0) - (old?.[i] ?? 0);
        addPart(work, changed);
      }
      return finish(work);
    },
  };
}
export type Thought = ReturnType<typeof createThought>;

/** Many samples in few lists, as they go from one thread to another. */
export interface Pack {
  index: Uint16Array;
  value: Float32Array;
  /** Where each list of inputs begins: the main one of a sample, and then its parts. */
  lists: Uint32Array;
  /** Where the lists of each sample begin. */
  samples: Uint32Array;
  /** Where the samples of each group begin. */
  groups: Uint32Array;
  targets: Float32Array;
}

/** Samples of the same group have to follow each other. */
export function pack(samples: readonly Sample[]): Pack {
  const index: number[] = [];
  const value: number[] = [];
  const lists: number[] = [];
  const starts: number[] = [];
  const groups: number[] = [];
  samples.forEach(({ main, parts, group }, i) => {
    if (i === 0 || samples[i - 1]!.group !== group) groups.push(i);
    starts.push(lists.length);
    for (const seen of [main, ...parts]) {
      lists.push(index.length);
      for (let k = 0; k < seen.index.length; k++) {
        index.push(seen.index[k]!);
        value.push(seen.value[k]!);
      }
    }
  });
  return {
    index: Uint16Array.from(index),
    value: Float32Array.from(value),
    lists: Uint32Array.from([...lists, index.length]),
    samples: Uint32Array.from([...starts, lists.length]),
    groups: Uint32Array.from([...groups, samples.length]),
    targets: Float32Array.from(samples, ({ target }) => target),
  };
}

/** Some groups of a pack. */
export interface Batch {
  pack: Pack;
  groups: number[];
}

export interface TrainerState {
  steps: number;
  mean: Floats;
  square: Floats;
}

/** Learns with Adam. The state can be saved to go on later. */
export function createTrainer({ shape, weights: w }: Net, saved?: TrainerState) {
  const at = places(shape);
  const { partOut } = shape;
  const [first, second] = shape.layers;
  const Kind = w.constructor as Float32ArrayConstructor;
  const slope: Floats = new Kind(w.length);
  const state: TrainerState = saved ??
    { steps: 0, mean: new Kind(w.length), square: new Kind(w.length) };

  /** Everything between the inputs and the result of one sample, to find the way back. */
  interface Memory {
    parts: Float64Array[];
    sum: Float64Array;
    one: Float64Array;
    two: Float64Array;
    value: number;
  }
  const seenAt = (batch: Pack, list: number): Seen => {
    const [from, to] = [batch.lists[list]!, batch.lists[list + 1]!];
    return { index: batch.index.subarray(from, to), value: batch.value.subarray(from, to) };
  };
  function forward(batch: Pack, sample: number): Memory {
    const [from, to] = [batch.samples[sample]!, batch.samples[sample + 1]!];
    const one = new Float64Array(first);
    for (let j = 0; j < first; j++) one[j] = w[at.oneBias + j]!;
    add(one, w, at.one, first, seenAt(batch, from));
    const sum = new Float64Array(partOut);
    const parts: Float64Array[] = [];
    for (let list = from + 1; list < to; list++) {
      const out = new Float64Array(partOut);
      for (let j = 0; j < partOut; j++) out[j] = w[at.partBias + j]!;
      add(out, w, at.part, partOut, seenAt(batch, list));
      for (let j = 0; j < partOut; j++) sum[j]! += out[j]! < 0 ? out[j]! * LEAK : out[j]!;
      parts.push(out);
    }
    for (let i = 0; i < partOut; i++) {
      const start = at.sum + i * first;
      for (let j = 0; j < first; j++) one[j]! += w[start + j]! * sum[i]!;
    }
    const two = new Float64Array(second);
    for (let j = 0; j < second; j++) two[j] = w[at.twoBias + j]!;
    for (let i = 0; i < first; i++) {
      const x = one[i]! < 0 ? one[i]! * LEAK : one[i]!;
      const start = at.two + i * second;
      for (let j = 0; j < second; j++) two[j]! += w[start + j]! * x;
    }
    let value = w[at.threeBias]!;
    for (let j = 0; j < second; j++) {
      value += w[at.three + j]! * (two[j]! < 0 ? two[j]! * LEAK : two[j]!);
    }
    return { parts, sum, one, two, value };
  }
  function backward(batch: Pack, sample: number, { parts, sum, one, two }: Memory, error: number) {
    const from = batch.samples[sample]!;
    slope[at.threeBias]! += error;
    const backTwo = new Float64Array(second);
    for (let j = 0; j < second; j++) {
      const leak = two[j]! < 0 ? LEAK : 1;
      slope[at.three + j]! += error * two[j]! * leak;
      backTwo[j] = error * w[at.three + j]! * leak;
      slope[at.twoBias + j]! += backTwo[j]!;
    }
    const backOne = new Float64Array(first);
    for (let i = 0; i < first; i++) {
      const leak = one[i]! < 0 ? LEAK : 1;
      const x = one[i]! * leak;
      const start = at.two + i * second;
      let total = 0;
      for (let j = 0; j < second; j++) {
        slope[start + j]! += x * backTwo[j]!;
        total += w[start + j]! * backTwo[j]!;
      }
      backOne[i] = total * leak;
      slope[at.oneBias + i]! += backOne[i]!;
    }
    const spread = (start: number, size: number, seen: Seen, back: Float64Array) => {
      for (let k = 0; k < seen.index.length; k++) {
        const place = start + seen.index[k]! * size;
        const x = seen.value[k]!;
        for (let j = 0; j < size; j++) slope[place + j]! += x * back[j]!;
      }
    };
    spread(at.one, first, seenAt(batch, from), backOne);
    if (parts.length === 0) return;
    const backSum = new Float64Array(partOut);
    for (let i = 0; i < partOut; i++) {
      const start = at.sum + i * first;
      let total = 0;
      for (let j = 0; j < first; j++) {
        slope[start + j]! += sum[i]! * backOne[j]!;
        total += w[start + j]! * backOne[j]!;
      }
      backSum[i] = total;
    }
    parts.forEach((part, p) => {
      const back = backSum.map((value, j) => part[j]! < 0 ? value * LEAK : value);
      for (let j = 0; j < partOut; j++) slope[at.partBias + j]! += back[j]!;
      spread(at.part, partOut, seenAt(batch, from + 1 + p), back);
    });
  }

  /** The loss of one group, and how it changes with the value of each sample. */
  function judge(batch: Pack, from: number, values: number[]): { loss: number; errors: number[] } {
    const count = values.length;
    const chances = values.map(chanceFrom);
    const targets = values.map((_, i) => batch.targets[from + i]!);
    const mean = (list: number[]) => list.reduce((sum, value) => sum + value, 0) / count;
    const [chance, target] = [mean(chances), mean(targets)];
    let loss = 0;
    const errors = chances.map((p, i) => {
      const t = targets[i]!;
      const safe = Math.min(1 - 1e-7, Math.max(1e-7, p));
      loss -= (t * Math.log(safe) + (1 - t) * Math.log(1 - safe)) / count;
      const off = p - chance - (t - target);
      loss += DIFFERENCES * off ** 2 / count;
      return ((p - t) + 2 * DIFFERENCES * off * p * (1 - p)) / count;
    });
    return { loss, errors };
  }
  function visit(batch: Pack, groups: readonly number[], isLearning: boolean): number {
    let sum = 0;
    for (const group of groups) {
      const [from, to] = [batch.groups[group]!, batch.groups[group + 1]!];
      const memories: Memory[] = [];
      for (let sample = from; sample < to; sample++) memories.push(forward(batch, sample));
      const { loss, errors } = judge(batch, from, memories.map(({ value }) => value));
      sum += loss / groups.length;
      if (!isLearning) continue;
      memories.forEach((memory, i) =>
        backward(batch, from + i, memory, errors[i]! / groups.length)
      );
    }
    return sum;
  }
  function slopes(batch: Pack, groups: readonly number[]): Floats {
    slope.fill(0);
    visit(batch, groups, true);
    return slope;
  }
  return {
    state,
    slopes,
    loss: (batch: Pack, groups: readonly number[]) => visit(batch, groups, false),
    /** Returns the loss before this step. */
    learn(batches: readonly Batch[], rate: number): number {
      slope.fill(0);
      let loss = 0;
      for (const { pack, groups } of batches) loss += visit(pack, groups, true) / batches.length;
      for (let i = 0; i < slope.length; i++) slope[i]! /= batches.length;
      state.steps++;
      const { mean, square } = state;
      const step = rate * Math.sqrt(1 - 0.999 ** state.steps) / (1 - 0.9 ** state.steps);
      for (let i = 0; i < w.length; i++) {
        const g = slope[i]!;
        mean[i] = 0.9 * mean[i]! + 0.1 * g;
        square[i] = 0.999 * square[i]! + 0.001 * g * g;
        w[i]! -= step * mean[i]! / (Math.sqrt(square[i]!) + 1e-8);
      }
      return loss;
    },
  };
}
