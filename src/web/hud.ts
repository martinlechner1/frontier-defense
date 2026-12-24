/** Everything that is HTML: numbers, buttons, the panel for a spot, the preview and the result. */

import type { Content } from "../sim/content.ts";
import { firstWaveOf, previewWave } from "../sim/preview.ts";
import { type GameEvent, isOver, nextInterest, type Round } from "../sim/round.ts";
import { drawPortrait } from "./figures.ts";
import { dollars, type Option, towerAt } from "./options.ts";
import type { Selection } from "./selection.ts";

export interface HudActions {
  startWave(): void;
  choose(option: string): void;
  confirm(): void;
  close(): void;
  playAgain(): void;
}

export interface HudView {
  round: Round;
  selection: Selection;
  options: Option[];
  /** Where the panel does not cover the selected spot. */
  panelAtBottom: boolean;
}

export interface Hud {
  /** Shows the current state. Cheap to call in every frame, as only changes reach the page. */
  update(view: HudView): void;
  /** Announces what the player has to know. */
  show(events: GameEvent[]): void;
}

const NEWS_MS = 7000;
const PAYMENT_MS = 3000;

export function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`The page has no element "${id}"`);
  return found as T;
}

export function createHud(content: Content, actions: HudActions): Hud {
  const wave = element("wave");
  const vault = element("vault");
  const cash = element("cash");
  const interest = element("interest");
  const startWave = element<HTMLButtonElement>("start-wave");
  const panel = element("choices");
  const panelTitle = element("panel-title");
  const optionList = element("options");
  const optionInfo = element("option-info");
  const confirm = element<HTMLButtonElement>("confirm");
  const openPreview = element("open-preview");
  const preview = element("preview");
  const news = element("news");
  const result = element("result");

  startWave.addEventListener("click", () => {
    preview.hidden = true;
    actions.startWave();
  });
  confirm.addEventListener("click", actions.confirm);
  element("close").addEventListener("click", actions.close);
  element("again").addEventListener("click", actions.playAgain);
  openPreview.addEventListener("click", () => {
    preview.hidden = !preview.hidden;
    news.hidden = true;
  });
  element("close-preview").addEventListener("click", () => preview.hidden = true);

  let shown = "";
  let shownWave = -1;
  let shownOptions = "";
  let optionButtons: HTMLButtonElement[] = [];
  let paymentTimer: ReturnType<typeof setTimeout> | undefined;
  let newsTimer: ReturnType<typeof setTimeout> | undefined;

  function announce(text: string) {
    news.textContent = text;
    news.hidden = false;
    clearTimeout(newsTimer);
    newsTimer = setTimeout(() => news.hidden = true, NEWS_MS);
  }

  function showInterest(round: Round) {
    // A payment stays visible for a moment.
    if (interest.className === "paid") return;
    const amount = nextInterest(round);
    const isLimit = amount === content.round.interest.limit;
    interest.textContent = `+${dollars(amount)} ${isLimit ? "interest, max" : "interest"}`;
  }

  /** Next to the cash and not as news, as new outlaws are announced at the same moment. */
  function showPayment(amount: number) {
    interest.textContent = `+${dollars(amount)} paid`;
    interest.className = "paid";
    clearTimeout(paymentTimer);
    paymentTimer = setTimeout(() => {
      interest.className = "";
      shown = "";
    }, PAYMENT_MS);
  }

  /** Builds the buttons only when the options change: a button replaced during a tap loses the tap. */
  function buildOptions(options: Option[]) {
    const key = options.map((option) => option.command.kind + option.id).join();
    if (key === shownOptions) return;
    shownOptions = key;
    optionButtons = options.map((option) => {
      const button = document.createElement("button");
      button.type = "button";
      button.append(option.name);
      if (option.price !== undefined) {
        button.append(document.createElement("br"), dollars(option.price));
      }
      button.addEventListener("click", () => actions.choose(option.id));
      return button;
    });
    optionList.replaceChildren(...optionButtons);
  }

  function showPanel({ round, selection, options, panelAtBottom }: HudView) {
    panel.hidden = options.length === 0;
    if (options.length === 0) return;
    panel.className = panelAtBottom ? "at-bottom" : "at-top";
    buildOptions(options);
    options.forEach((option, i) => {
      optionButtons[i]!.ariaPressed = String(option.id === selection.choice);
      optionButtons[i]!.classList.toggle("too-expensive", option.missing > 0);
    });

    const tower = towerAt(round, selection.spot);
    const name = tower && (tower.specialisation?.name ?? tower.type.name);
    panelTitle.textContent = tower ? `${name}, level ${tower.level}` : "";
    const chosen = options.find((option) => option.id === selection.choice);
    if (!chosen) optionInfo.textContent = tower ? tower.stats.description : "Choose a tower.";
    else if (chosen.missing === 0) {
      const cost = chosen.interestLost > 0
        ? ` Costs ${dollars(chosen.interestLost)} interest.`
        : "";
      optionInfo.textContent = chosen.description + cost;
    } else {
      optionInfo.textContent = `${chosen.description} You need ${dollars(chosen.missing)} more.`;
    }
    confirm.textContent = chosen?.confirm ?? (tower ? "Upgrade" : "Build");
    confirm.disabled = !chosen || chosen.missing > 0;
  }

  /** Fills the preview and announces outlaws that the player has not met yet. */
  function prepareWave(number: number) {
    // The newest outlaws first, as they are the most interesting ones.
    const outlaws = previewWave(content, number).toSorted((a, b) =>
      firstWaveOf(content, b.type.id) - firstWaveOf(content, a.type.id)
    );
    const newest = outlaws[0]!;
    drawPortrait(openPreview.querySelector("canvas")!, newest.type);
    element("preview-title").textContent = `Wave ${number} brings`;
    preview.querySelector("ul")!.replaceChildren(...outlaws.map(({ type, count }) => {
      const item = document.createElement("li");
      const portrait = document.createElement("canvas");
      portrait.width = portrait.height = 96;
      drawPortrait(portrait, type);
      const text = document.createElement("span");
      const name = document.createElement("strong");
      name.textContent = `${count} × ${type.name}`;
      text.append(name, document.createElement("br"), type.description);
      item.append(portrait, text);
      return item;
    }));
    if (number > 1 && firstWaveOf(content, newest.type.id) === number) {
      announce(`New in wave ${number}: ${newest.type.name}. ${newest.type.description}`);
    }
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
    update(view) {
      const { round, selection, options, panelAtBottom } = view;
      const { phase, cash: money, vault: gold, wave: number } = round;
      const optionIds = options.map((option) => option.id);
      const state = [phase, money, gold, number, selection.spot, selection.choice, panelAtBottom]
        .concat(optionIds).join();
      if (state === shown) return;
      shown = state;
      wave.textContent = `${number} of ${content.waves.length}`;
      vault.textContent = dollars(gold);
      cash.textContent = dollars(money);
      showInterest(round);
      startWave.disabled = phase !== "building";
      if (phase === "building") startWave.textContent = `Start wave ${number + 1}`;
      else startWave.textContent = phase === "wave" ? "Wave running" : "Round over";
      openPreview.classList.toggle("unused", phase !== "building");
      if (phase === "building" && shownWave !== number + 1) {
        shownWave = number + 1;
        prepareWave(shownWave);
      }
      showPanel(view);
      showResult(round);
    },

    show(events) {
      for (const event of events) {
        if (event.kind === "bossAppeared") announce(`${event.name} rides in!`);
        if (event.kind === "interestPaid") showPayment(event.amount);
      }
    },
  };
}
