/** Everything that is HTML: numbers, buttons, the panel for a spot, the preview and the result. */

import type { Content } from "../sim/content.ts";
import { previewWave } from "../sim/preview.ts";
import { type GameEvent, nextInterest, type Round, type Tower } from "../sim/round.ts";
import { LEVELS, type Stats } from "../sim/levels.ts";
import { compare } from "./stats.ts";
import type { Speed } from "./clock.ts";
import { drawPortrait } from "./figures.ts";
import { buffChips, buffIcons } from "./buffs.ts";
import { labelOf, type Option, towerAt } from "./options.ts";
import { dollars, element } from "./page.ts";
import type { Selection } from "./selection.ts";

export interface HudActions {
  startWave(): void;
  togglePause(): void;
  changeSpeed(): void;
  choose(option: string): void;
  confirm(): void;
  close(): void;
}

export interface HudView {
  round: Round;
  selection: Selection;
  options: Option[];
  /** Where the panel does not cover the selected spot. */
  panelAtBottom: boolean;
  isPaused: boolean;
  speed: Speed;
}

export interface Hud {
  /** Shows the current state. Cheap to call in every frame, as only changes reach the page. */
  update(view: HudView): void;
  /** Clears what is left on the screen from the last battle. */
  start(): void;
  /** Forgets which outlaws the player has met, for a new run. */
  forget(): void;
  /** Announces what the player has to know. */
  show(events: GameEvent[]): void;
}

const NEWS_MS = 7000;
const PAYMENT_MS = 3000;

export function createHud(content: Content, actions: HudActions): Hud {
  const wave = element("wave");
  const vault = element("vault");
  const cash = element("cash");
  const interest = element("interest");
  const startWave = element<HTMLButtonElement>("start-wave");
  const pace = element("pace");
  const pause = element("pause");
  const speedButton = element("speed");
  const paused = element("paused");
  const panel = element("choices");
  const panelTitle = element("panel-title");
  const stats = element("stats");
  const optionList = element("options");
  const optionInfo = element("option-info");
  const confirm = element<HTMLButtonElement>("confirm");
  const openPreview = element("open-preview");
  const preview = element("preview");
  const news = element("news");
  const buffs = element("buffs");

  startWave.addEventListener("click", () => {
    preview.hidden = true;
    actions.startWave();
  });
  pause.addEventListener("click", actions.togglePause);
  speedButton.addEventListener("click", actions.changeSpeed);
  confirm.addEventListener("click", actions.confirm);
  element("close").addEventListener("click", actions.close);
  openPreview.addEventListener("click", () => {
    preview.hidden = !preview.hidden;
    news.hidden = true;
  });
  element("close-preview").addEventListener("click", () => preview.hidden = true);

  let shown = "";
  /** The battle whose buffs are visible. They do not change until it ends. */
  let shownBattle: Round["battle"] | undefined;
  /** The battle and the wave that the preview shows. */
  let shownWave = "";
  const met = new Set<string>();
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
    const isLimit = amount === round.battle.interest.limit;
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

  /** All that the buttons show. "Level 2" alone could be any tower, each with another price. */
  const keyOf = (options: Option[]) =>
    options.map((option) => [option.id, ...labelOf(option)].join(" ")).join();

  /** Builds the buttons only when the options change: a button replaced during a tap loses the tap. */
  function buildOptions(options: Option[]) {
    const key = keyOf(options);
    if (key === shownOptions) return;
    shownOptions = key;
    optionButtons = options.map((option) => {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.option = option.id;
      const [name, ...amounts] = labelOf(option);
      button.append(name!);
      for (const amount of amounts) button.append(document.createElement("br"), amount);
      button.addEventListener("click", () => actions.choose(option.id));
      return button;
    });
    optionList.replaceChildren(...optionButtons);
  }

  function showTitle({ battle }: Round, tower: Tower | undefined) {
    panelTitle.replaceChildren();
    if (!tower) return;
    const stars = document.createElement("span");
    stars.className = "stars";
    stars.role = "img";
    stars.ariaLabel = `level ${tower.level} of ${LEVELS}`;
    stars.append("★".repeat(tower.level));
    const missing = document.createElement("span");
    missing.append("★".repeat(LEVELS - tower.level));
    stars.append(missing);
    const icons = buffIcons(content, battle.buffs, tower.type.id);
    panelTitle.append(tower.type.name, " ", stars, ...icons);
  }

  /** What the tower can do now, or what a purchase would change. */
  function showStats(now: Stats | undefined, then: Stats | undefined) {
    const after = then ?? now;
    const changes = after ? compare(now, after) : [];
    stats.replaceChildren(...changes.map(({ name, before, now }) => {
      const item = document.createElement("li");
      const value = document.createElement("strong");
      value.textContent = before === undefined ? now : `${before} → ${now}`;
      item.classList.toggle("changed", before !== undefined);
      item.append(`${name} `, value);
      return item;
    }));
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
    const chosen = options.find((option) => option.id === selection.choice);
    showTitle(round, tower);
    showStats(tower?.stats, chosen?.stats);
    if (!chosen) optionInfo.textContent = tower ? tower.type.description : "Choose a tower.";
    else if (chosen.missing === 0) {
      const level = chosen.losesLevel ? " Starts at level 1 again." : "";
      const cost = chosen.interestLost > 0
        ? ` Costs ${dollars(chosen.interestLost)} interest.`
        : "";
      optionInfo.textContent = chosen.description + level + cost;
    } else {
      optionInfo.textContent = `${chosen.description} You need ${dollars(chosen.missing)} more.`;
    }
    confirm.textContent = chosen?.confirm ?? options[0]!.confirm;
    confirm.disabled = !chosen || chosen.missing > 0;
  }

  /** Fills the preview and announces outlaws that the player has not met yet. */
  function prepareWave({ battle: { waves } }: Round, number: number) {
    // The newest outlaws first, as they are the most interesting ones.
    const order = (id: string) => content.bandits.findIndex((bandit) => bandit.id === id);
    const outlaws = previewWave(content, waves[number - 1])
      .sort((a, b) => order(b.type.id) - order(a.type.id));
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
    const stranger = outlaws.find(({ type }) => !met.has(type.id))?.type;
    if (stranger && met.size > 0) announce(`New: ${stranger.name}. ${stranger.description}`);
    for (const { type } of outlaws) met.add(type.id);
  }

  return {
    update(view) {
      const { round, selection, options, panelAtBottom, isPaused, speed } = view;
      const { phase, cash: money, vault: gold, wave: number } = round;
      const state = [phase, money, gold, number, selection.spot, selection.choice, panelAtBottom]
        .concat(isPaused, speed, keyOf(options)).join();
      if (state === shown) return;
      shown = state;
      if (round.battle !== shownBattle) {
        shownBattle = round.battle;
        buffs.replaceChildren(...buffChips(content, shownBattle.buffs));
      }
      wave.textContent = `${number}/${round.battle.waves.length}`;
      vault.textContent = dollars(gold);
      cash.textContent = dollars(money);
      showInterest(round);
      // Between waves nothing moves, so that there is nothing to pause or to speed up.
      const isBuilding = phase === "building";
      startWave.hidden = openPreview.hidden = !isBuilding;
      pace.hidden = isBuilding;
      startWave.textContent = `Start wave ${number + 1}`;
      pause.textContent = isPaused ? "Resume" : "Pause";
      pause.classList.toggle("quiet", !isPaused);
      speedButton.textContent = `${speed}×`;
      speedButton.classList.toggle("quiet", speed === 1);
      paused.hidden = !isPaused;
      if (isPaused) news.hidden = true;
      const next = `${round.battle.map.id} ${number + 1}`;
      if (phase !== "building") shownWave = "";
      else if (shownWave !== next) {
        shownWave = next;
        prepareWave(round, number + 1);
      }
      showPanel(view);
    },

    start() {
      clearTimeout(paymentTimer);
      clearTimeout(newsTimer);
      interest.className = "";
      news.hidden = true;
      preview.hidden = true;
      shown = "";
      shownWave = "";
    },

    forget: () => met.clear(),

    show(events) {
      for (const event of events) {
        if (event.kind === "bossAppeared") announce(`${event.name} rides in!`);
        if (event.kind === "interestPaid") showPayment(event.amount);
      }
    },
  };
}
