import { assert, assertEquals } from "@std/assert";
import { bestSpots } from "../../src/sim/reach.ts";
import { apply, createRound, isOver, type Round, step } from "../../src/sim/round.ts";
import { createGuide, type Hint, practiceBattle } from "../../src/web/guide.ts";
import { optionsFor } from "../../src/web/options.ts";
import { createSelection } from "../../src/web/selection.ts";
import { shippedContent } from "../content/play.ts";

const content = shippedContent();
const battle = practiceBattle(content);
const [best, second, third, last] = bestSpots(battle.map, content.towers[0]!.range) as [
  string,
  string,
  string,
  string,
];

/** The practice battle, with a player who can do what the page allows. */
function practice() {
  const guide = createGuide(content, battle);
  const round = createRound(content, battle);
  const selection = createSelection();
  const player = {
    guide,
    round,
    selection,
    hint: () => guide.next(round, selection),
    target: () => player.hint()?.target,
    tapSpot(spot: string | undefined) {
      guide.tap();
      selection.tapSpot(spot);
    },
    confirm() {
      const command = selection.confirm(optionsFor(round, selection.spot));
      assert(command);
      assert(apply(round, command).ok);
    },
    build(spot: string, tower = "gunslinger") {
      player.tapSpot(spot);
      selection.choose(`build:${tower}`);
      player.confirm();
    },
    startWave: () => assert(apply(round, { kind: "startWave" }).ok),
    /** Until the wave is over, or something has happened. */
    play(isEnough = (_: Round) => false) {
      while (round.phase === "wave" && !isEnough(round)) step(round);
    },
    /** Does what a hint says, and nothing else. */
    obey({ target }: Hint) {
      if (target.kind === "trail") guide.tap();
      else if (target.kind === "option") selection.choose(target.option);
      else if (target.kind !== "button") player.tapSpot(target.spot);
      else if (target.id === "confirm") player.confirm();
      else if (target.id === "start-wave") player.startWave();
    },
  };
  return player;
}

const hasStopped = ({ tally }: Round) => tally.stopped > 0;

Deno.test("the practice is an easy first battle, whatever is added to the game", () => {
  const isEasy = ({ map, waves }: typeof battle) => {
    assertEquals(map.id, "prairie");
    assertEquals(new Set(waves[0]!.map(({ bandit }) => bandit)), new Set(["bandit"]));
  };
  isEasy(battle);
  // More of everything changes what the overworld draws.
  for (let more = 1; more <= 5; more++) {
    const maps = content.maps.slice(1, 1 + more).map((map) => ({ ...map, id: `${map.id}-2` }));
    const gangs = content.gangs.slice(1, 1 + more).map((gang) => ({ ...gang, id: `${gang.id}-2` }));
    isEasy(practiceBattle({
      ...content,
      maps: [...content.maps, ...maps],
      gangs: [...content.gangs, ...gangs],
    }));
  }
});

Deno.test("the hints come one after the other (FR-001 of 011)", () => {
  const player = practice();
  assertEquals(player.target(), { kind: "trail" });
  player.guide.tap();
  assertEquals(player.target(), { kind: "spot", spot: best });
  player.tapSpot(best);
  assertEquals(player.target(), { kind: "option", option: "build:gunslinger" });
  player.selection.choose("build:gunslinger");
  assertEquals(player.target(), { kind: "button", id: "confirm" });
  player.confirm();
  assertEquals(player.target(), { kind: "spot", spot: second });
  player.build(second);
  assertEquals(player.target(), { kind: "button", id: "start-wave" });
  player.startWave();
  assertEquals(player.target(), { kind: "tower", spot: best });
  player.play(hasStopped);
  assertEquals(player.target(), { kind: "button", id: "cash" });
  player.play();
  assertEquals(player.target(), { kind: "tower", spot: best });
  player.tapSpot(best);
  assertEquals(player.target(), { kind: "option", option: "train" });
  player.selection.choose("train");
  assertEquals(player.target(), { kind: "button", id: "confirm" });
  player.confirm();
  assertEquals(player.hint(), undefined);
});

Deno.test("whoever only follows the hints loses nothing (SC-001 of 011)", () => {
  const player = practice();
  const { round } = player;
  const said = new Set<string>();
  let taps = 0;
  for (let hint = player.hint(); hint; hint = player.hint()) {
    said.add(hint.text);
    if (round.phase === "wave") step(round);
    else {
      player.obey(hint);
      taps++;
    }
  }
  assertEquals([round.wave, round.vault], [1, battle.vault]);
  assertEquals([taps, said.size], [10, 11]);
  // FR-002
  for (const text of said) assert(text.split(" ").length <= 12, text);
});

Deno.test("other spots and other towers count too (US1 of 011)", () => {
  const player = practice();
  player.build(last, "dynamiter");
  assertEquals(player.target(), { kind: "spot", spot: best });
  player.build(third);
  assertEquals(player.target(), { kind: "button", id: "start-wave" });
});

Deno.test("a tower that is sold again brings its hint back", () => {
  const player = practice();
  player.build(best);
  player.build(second);
  player.tapSpot(best);
  player.selection.choose("sell");
  player.confirm();
  assertEquals(player.target(), { kind: "spot", spot: best });
});

Deno.test("no hint asks for something that is too expensive", () => {
  const player = practice();
  player.build(best);
  player.round.cash = 20;
  assertEquals(player.target(), { kind: "button", id: "start-wave" });
  player.round.cash = 60;
  player.tapSpot(second);
  player.selection.choose("build:dynamiter");
  assertEquals(player.target(), { kind: "option", option: "build:gunslinger" });
  player.selection.tapSpot(undefined);
  player.startWave();
  player.play();
  player.round.cash = 10;
  assertEquals(player.hint(), undefined);
});

Deno.test("the player may start the wave before the hints say so (US1 of 011)", () => {
  const player = practice();
  player.startWave();
  assertEquals(player.target(), { kind: "spot", spot: best });
  player.build(best);
  assertEquals(player.target(), { kind: "tower", spot: best });
});

Deno.test("there is a hint, and so a way out, until the practice is over (FR-006 of 011)", () => {
  const player = practice();
  player.round.cash = 0;
  player.startWave();
  player.play((_) => {
    assert(player.hint());
    return false;
  });
  // Without a tower, there is nothing to train.
  assertEquals(player.hint(), undefined);
});

Deno.test("the second wave ends the practice, and so does an empty vault", () => {
  const player = practice();
  player.build(best);
  player.build(second);
  player.startWave();
  player.play();
  assert(player.hint());
  player.startWave();
  assertEquals(player.hint(), undefined);

  const other = practice();
  other.round.vault = 1;
  other.startWave();
  other.play();
  assert(isOver(other.round));
  assertEquals(other.hint(), undefined);
});
