/** Everything that is HTML: numbers, buttons, tower choices and the result. */

import type { Content } from "../sim/content.ts";
import { isOver, type Round } from "../sim/round.ts";
import type { Selection } from "./selection.ts";

export interface HudActions {
  startWave(): void;
  chooseTower(tower: string): void;
  build(): void;
  close(): void;
  playAgain(): void;
}

export interface Hud {
  /** Shows the current state. Cheap to call in every frame, as only changes reach the page. */
  update(round: Round, selection: Selection, choicesAtBottom: boolean): void;
}

export function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`The page has no element "${id}"`);
  return found as T;
}

export const dollars = (amount: number) => `$${amount.toLocaleString("en-US")}`;

export function createHud(content: Content, actions: HudActions): Hud {
  const wave = element("wave");
  const vault = element("vault");
  const cash = element("cash");
  const startWave = element<HTMLButtonElement>("start-wave");
  const choices = element("choices");
  const towerInfo = element("tower-info");
  const build = element<HTMLButtonElement>("build");
  const result = element("result");

  startWave.addEventListener("click", actions.startWave);
  build.addEventListener("click", actions.build);
  element("close").addEventListener("click", actions.close);
  element("again").addEventListener("click", actions.playAgain);

  // Created only once: a button replaced during a tap would lose the tap.
  const towerButtons = content.towers.map((tower) => {
    const button = document.createElement("button");
    button.type = "button";
    button.append(tower.name, document.createElement("br"), dollars(tower.price));
    button.addEventListener("click", () => actions.chooseTower(tower.id));
    return button;
  });
  element("tower-buttons").replaceChildren(...towerButtons);

  let shown = "";

  function showChoices(round: Round, selection: Selection, atBottom: boolean) {
    const spot = content.map.spots.find((s) => s.id === selection.spot);
    const isFree = spot && !round.towers.some((t) => t.spot === spot);
    choices.hidden = !isFree || isOver(round);
    if (!isFree) return;
    choices.className = atBottom ? "at-bottom" : "at-top";

    content.towers.forEach((tower, i) => {
      const button = towerButtons[i]!;
      button.ariaPressed = String(tower.id === selection.tower);
      button.classList.toggle("too-expensive", tower.price > round.cash);
    });

    const chosen = content.towers.find((t) => t.id === selection.tower);
    const missing = chosen ? chosen.price - round.cash : 0;
    if (!chosen) towerInfo.textContent = "Choose a tower.";
    else if (missing > 0) towerInfo.textContent = `You need ${dollars(missing)} more.`;
    else towerInfo.textContent = chosen.description;
    build.disabled = !chosen || missing > 0;
  }

  function showResult(round: Round) {
    result.hidden = !isOver(round);
    if (!isOver(round)) return;
    const isWon = round.phase === "won";
    result.className = round.phase;
    element("result-title").textContent = isWon ? "The bank is safe!" : "The vault is empty";
    element("result-text").textContent = isWon
      ? `You saved ${dollars(round.vault)} of ${dollars(content.round.vault)}.`
      : `The bandits cleaned you out in wave ${round.wave} of ${content.waves.length}.`;
  }

  return {
    update(round, selection, choicesAtBottom) {
      const { phase, cash: money, vault: gold, wave: number, towers } = round;
      const state = [
        phase,
        money,
        gold,
        number,
        towers.length,
        selection.spot,
        selection.tower,
        choicesAtBottom,
      ]
        .join();
      if (state === shown) return;
      shown = state;
      wave.textContent = `${number} of ${content.waves.length}`;
      vault.textContent = dollars(gold);
      cash.textContent = dollars(money);
      startWave.disabled = phase !== "building";
      if (phase === "building") startWave.textContent = `Start wave ${number + 1}`;
      else startWave.textContent = phase === "wave" ? "Wave running" : "Round over";
      showChoices(round, selection, choicesAtBottom);
      showResult(round);
    },
  };
}
