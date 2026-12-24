/** Measures the frame rate during the largest wave. Open the game with ?perf to start it. */

import { type Content, linesOf, STOPS } from "../sim/content.ts";
import { wavesOf } from "../sim/overworld.ts";
import { apply, createRound, type Round, step } from "../sim/round.ts";
import { createClock } from "./clock.ts";
import { createMeter } from "./meter.ts";
import { element } from "./page.ts";
import { createRenderer } from "./render.ts";

const SECONDS = 20;

/** The last wave at the hideout against a finished defence that never runs out of gold. */
function createLargestWave(content: Content): Round {
  const { gangs, maps, run, towers } = content;
  const map = maps[0]!;
  const gang = gangs.find((gang) => gang.from === STOPS)!;
  const waves = wavesOf(content, {
    id: 0,
    column: STOPS - 1,
    row: 0,
    kind: "hideout",
    next: [],
    offers: [],
    luck: 0,
    battle: { gang: gang.id, map: map.id, waves: run.waves.hideout },
  });
  const lines = towers.flatMap(linesOf);
  const round = createRound(content, {
    map,
    waves: waves.slice(-1),
    cash: 1e6,
    vault: 1e6,
    refundShare: run.refundShare,
    bountyLoss: 0,
    interest: run.interest,
    unlocked: lines.flat().map((type) => type.id),
    buffs: [],
  });
  map.spots.forEach(({ id: spot }, i) => {
    const [base, ...upgrades] = lines[i % lines.length]!;
    apply(round, { kind: "build", spot, tower: base!.id });
    for (const { id: tower } of upgrades) apply(round, { kind: "upgrade", spot, tower });
  });
  apply(round, { kind: "startWave" });
  return round;
}

export function measureFrames(content: Content) {
  element("game").hidden = false;
  element("side").hidden = true;
  const report = element("news");
  report.hidden = false;
  report.textContent = "Measuring…";
  const round = createLargestWave(content);
  const renderer = createRenderer(element<HTMLCanvasElement>("map"), round.battle.map);
  renderer.start(round.battle.map);
  const clock = createClock();
  const meter = createMeter();
  let most = 0;

  function frame(now: number) {
    meter.add(now);
    for (let due = clock.advance(now); due > 0; due--) renderer.show(step(round), round);
    renderer.draw({
      round,
      partOfStep: clock.partOfStep,
      selectedSpot: undefined,
      chosenRange: undefined,
    });
    most = Math.max(most, round.bandits.length);
    if (meter.frames % 60 === 0) report.textContent = summary();
    if (meter.elapsed < SECONDS * 1000 && round.phase === "wave") requestAnimationFrame(frame);
    else report.textContent = `Done. ${summary()}`;
  }

  function summary(): string {
    const { rate, slowest, interruptions } = meter;
    return `${Math.round(rate)} frames per second, slowest 1%: ${Math.round(slowest)} ms, ` +
      `up to ${most} outlaws` +
      (interruptions > 0 ? `, interruptions: ${interruptions}` : "");
  }

  requestAnimationFrame(frame);
}
