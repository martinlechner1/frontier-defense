import { files } from "../../src/data.ts";
import { type Content, type TowerType, validateContent } from "../../src/sim/content.ts";
import {
  apply,
  type Battle,
  type Command,
  createRound,
  isOver,
  type Round,
  step,
  trainingPrice,
} from "../../src/sim/round.ts";

export { bestSpots, reach, stretches } from "../../src/sim/reach.ts";

export function shippedContent(): Content {
  const result = validateContent(files);
  if ("errors" in result) throw new Error(result.errors.join("\n"));
  return result.content;
}

/** A tower and everything it can become. */
export const familyOf = (type: TowerType): TowerType[] => [
  type,
  ...(type.upgrades ?? []).flatMap(familyOf),
];

/** Plays a battle: buys in the given order as soon as the cash allows, and starts each wave at once. */
export function playBattle(content: Content, battle: Battle, orders: Command[]): Round {
  const round = createRound(content, battle);
  const open = [...orders];
  while (!isOver(round)) {
    while (open[0] && round.cash >= priceOf(open[0], round)) apply(round, open.shift()!);
    if (round.phase === "building") apply(round, { kind: "startWave" });
    step(round);
  }
  return round;
}

function priceOf(command: Command, { content, towers }: Round): number {
  if (command.kind === "build") return content.towers.find((t) => t.id === command.tower)!.price;
  if (command.kind !== "upgrade" && command.kind !== "train") return 0;
  const tower = towers.find((tower) => tower.spot.id === command.spot)!;
  if (command.kind === "train") return trainingPrice(tower) ?? 0;
  return tower.type.upgrades!.find((t) => t.id === command.tower)!.price;
}
