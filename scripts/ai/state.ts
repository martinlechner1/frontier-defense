/** Saves what the AI has learned, so that a training can go on after an interruption. */

import type { Content } from "../../src/sim/content.ts";
import type { Help } from "./lessons.ts";
import { type Net, type Shape, type TrainerState, withInputs } from "./net.ts";
import { type Mind, newMind } from "./thinker.ts";
import { createView } from "./view.ts";

type Inputs = ReturnType<typeof createView>["inputs"];

/** Everything that a training needs to go on. Examples are not kept, as new ones take only a few minutes. */
export interface Learned {
  game: string;
  /** The names of all inputs, to go on when the game gets more of something. */
  inputs: Inputs;
  mind: Mind;
  /** The average over the last steps. This one plays. */
  smooth: Mind;
  trainers: { run: TrainerState | undefined; battle: TrainerState | undefined };
  hours: number;
  lessons: number;
  best: number;
  help: Help;
  tests: { hours: number; won: number; far: number }[];
}

/** The finished AI. */
export interface Brain {
  game: string;
  /** The names of all inputs. The same number of others would make the AI play badly without a warning. */
  inputs: Inputs;
  trained: { hours: number; won: number };
  mind: Mind;
}

const FOLDER = "training";
const STATE = `${FOLDER}/state.json`;
const BRAIN = new URL("./brain.json", import.meta.url).pathname;

const toText = (list: Float32Array) => new Uint8Array(list.slice().buffer).toBase64();
const fromText = (text: string) => new Float32Array(Uint8Array.fromBase64(text).slice().buffer);

/** Lists of numbers become text, which is smaller and exact. */
export const write = (value: unknown): string =>
  JSON.stringify(
    value,
    (_, part) => part instanceof Float32Array ? { floats: toText(part) } : part,
  );
export const read = (text: string): unknown =>
  JSON.parse(text, (_, part) => typeof part?.floats === "string" ? fromText(part.floats) : part);

/** An interruption never leaves half a file. */
function replaceFile(path: string, text: string) {
  Deno.writeTextFileSync(`${path}.new`, text);
  Deno.renameSync(`${path}.new`, path);
}

const textOf = (path: string): string | undefined => {
  try {
    return Deno.readTextFileSync(path);
  } catch (error) {
    if (error instanceof Deno.errors.NotFound) return undefined;
    throw error;
  }
};

const isShape = (net: Net, shape: Shape) => JSON.stringify(net.shape) === JSON.stringify(shape);

/** Whether the AI has a place for everything that this game contains. */
export function fits(content: Content, { inputs: known, mind: { run, battle } }: Brain): boolean {
  const { inputs } = createView(content);
  return JSON.stringify(known) === JSON.stringify(inputs) &&
    isShape(run, { ...run.shape, inputs: inputs.run.length }) &&
    isShape(battle, { ...battle.shape, inputs: inputs.battle.length, parts: inputs.tower.length });
}

export function loadState(content: Content, game: string, random: () => number): Learned {
  Deno.mkdirSync(FOLDER, { recursive: true });
  return resume(content, game, random, textOf(STATE));
}

/** Moves what was learned to the inputs of a game that has got more maps, gangs or towers since. */
function moved(learned: Learned, inputs: Inputs): Learned {
  /** New things begin as the average of their kind, such as all maps. */
  const sources = (names: readonly string[], old: readonly string[]) =>
    names.map((name) => {
      const same = old.indexOf(name);
      if (same >= 0) return [same];
      const kind = name.slice(0, name.lastIndexOf(" ") + 1);
      return old.flatMap((other, i) =>
        kind && other.startsWith(kind) && !names.includes(other.slice(kind.length)) ? [i] : []
      );
    });
  const run = sources(inputs.run, learned.inputs.run);
  const battle = sources(inputs.battle, learned.inputs.battle);
  const tower = sources(inputs.tower, learned.inputs.tower);
  const net = ({ shape, weights }: Net, main: number[][], parts: number[][]): Net =>
    withInputs(shape, weights, main, parts);
  const none = [[0]];
  const mind = (mind: Mind): Mind => ({
    run: net(mind.run, run, none),
    battle: net(mind.battle, battle, tower),
  });
  const trainer = (
    state: TrainerState | undefined,
    { shape }: Net,
    main: number[][],
    parts: number[][],
  ): TrainerState | undefined =>
    state && {
      steps: state.steps,
      mean: withInputs(shape, state.mean, main, parts).weights,
      square: withInputs(shape, state.square, main, parts).weights,
    };
  return {
    ...learned,
    inputs,
    mind: mind(learned.mind),
    smooth: mind(learned.smooth),
    trainers: {
      run: trainer(learned.trainers.run, learned.mind.run, run, none),
      battle: trainer(learned.trainers.battle, learned.mind.battle, battle, tower),
    },
  };
}

/** Goes on with what was saved, or starts from nothing. */
export function resume(
  content: Content,
  game: string,
  random: () => number,
  text?: string,
): Learned {
  const { inputs } = createView(content);
  if (text) {
    const saved = read(text) as Learned;
    const isSame = JSON.stringify(saved.inputs) === JSON.stringify(inputs);
    const learned = isSame ? saved : moved(saved, inputs);
    // The old results were for another game.
    if (learned.game !== game) return { ...learned, game, best: 0 };
    return learned;
  }
  const mind = newMind(content, random);
  return {
    game,
    inputs,
    mind,
    smooth: structuredClone(mind),
    trainers: { run: undefined, battle: undefined },
    hours: 0,
    lessons: 0,
    best: 0,
    help: { battle: 1, run: 1 },
    tests: [],
  };
}

export const saveState = (learned: Learned) => replaceFile(STATE, write(learned));
export const saveBrain = (brain: Brain) => replaceFile(BRAIN, write(brain));

/**
 * Keeps an AI if none was better in the tests. Both files are written at once. Otherwise, after an
 * interruption, the training would not know how good the saved AI is, and replace it with a worse one.
 */
export function keepBest(
  learned: Learned,
  { hours, won, mind }: { hours: number; won: number; mind: Mind },
  files = { saveBrain, saveState },
) {
  if (won < learned.best) return;
  learned.best = won;
  learned.hours = Math.max(learned.hours, hours);
  const { game, inputs } = learned;
  files.saveBrain({ game, inputs, trained: { hours, won }, mind });
  files.saveState(learned);
}

export function loadBrain(): Brain | undefined {
  const text = textOf(BRAIN);
  return text ? read(text) as Brain : undefined;
}
