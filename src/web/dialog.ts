/** One dialog for everything the player has to decide or to know before going on. */

import { element } from "./page.ts";
import type { ReportLine } from "./rewards.ts";

export interface Choice {
  name: string;
  description?: string;
  draw?: (canvas: HTMLCanvasElement) => void;
  isDisabled?: boolean;
  /** For the way out that is not the main one. */
  isQuiet?: boolean;
  choose(): void;
}

/** Numbers one below the other, and what the player won. */
export interface Report {
  lines: ReportLine[];
  prize?: { heading: string; title: string; text: string; draw(canvas: HTMLCanvasElement): void };
}

/** How good a won run was. */
export interface Victory {
  rank: string;
  stars: { label: string; isEarned: boolean }[];
  /** Everybody who was caught. */
  posters: { name: string; draw(canvas: HTMLCanvasElement): void }[];
}

export interface Extras {
  report?: Report;
  victory?: Victory;
  /** A wide picture above the title. The choices are next to each other then. */
  picture?: (canvas: HTMLCanvasElement) => void;
}

export interface Dialog {
  open(title: string, text: string, choices: Choice[], extras?: Extras): void;
}

export function createDialog(): Dialog {
  const dialog = element("dialog");
  const list = element("dialog-choices");
  const wide = element<HTMLCanvasElement>("dialog-picture");
  return {
    open(title, text, choices, { report, picture, victory } = {}) {
      element("dialog-title").textContent = title;
      element("dialog-text").textContent = text;
      element("dialog-report").replaceChildren(
        ...victory ? [drawVictory(victory)] : [],
        ...report ? [drawReport(report)] : [],
      );
      dialog.classList.toggle("victory", victory !== undefined);
      wide.hidden = !picture;
      picture?.(wide);
      const buttons = choices.map(
        ({ name, description, draw, isDisabled = false, isQuiet, choose }) => {
          const button = document.createElement("button");
          button.type = "button";
          if (isQuiet) button.className = "quiet";
          button.disabled = isDisabled;
          if (draw) {
            const canvas = document.createElement("canvas");
            canvas.width = canvas.height = 104;
            draw(canvas);
            button.append(canvas);
          }
          const label = document.createElement("span");
          label.append(name);
          if (description) {
            const small = document.createElement("small");
            small.textContent = description;
            label.append(small);
            button.className = "detailed";
          }
          button.append(label);
          button.addEventListener("click", () => {
            dialog.hidden = true;
            choose();
          });
          return button;
        },
      );
      list.replaceChildren(...buttons);
      dialog.hidden = false;
      dialog.scrollTop = 0;
      buttons.find((button) => !button.disabled)?.focus({ preventScroll: true });
    },
  };
}

function make(tag: string, text: string, className = ""): HTMLElement {
  const part = document.createElement(tag);
  part.textContent = text;
  part.className = className;
  return part;
}

function drawVictory({ rank, stars, posters }: Victory): HTMLElement {
  const caught = make("ul", "", "posters");
  caught.append(...posters.map(({ name, draw }) => {
    const poster = document.createElement("li");
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    canvas.role = "img";
    canvas.ariaLabel = canvas.title = `${name}, caught`;
    draw(canvas);
    poster.append(canvas);
    return poster;
  }));
  const list = make("ul", "", "stars");
  list.append(...stars.map(({ label, isEarned }) => {
    const line = make("li", "", isEarned ? "earned" : "");
    const star = make("span", isEarned ? "★" : "☆");
    star.role = "img";
    star.ariaLabel = isEarned ? "Star earned:" : "Star missed:";
    line.append(star, label);
    return line;
  }));
  const part = make("div", "", "part");
  part.append(make("p", `You made ${rank}!`, "rank"), caught, list);
  return part;
}

function drawReport({ lines, prize }: Report): HTMLElement {
  const part = make("div", "", "part");
  const list = document.createElement("dl");
  for (const { label, value, mood } of lines) {
    const line = document.createElement("div");
    line.append(make("dt", label), make("dd", value, mood));
    list.append(line);
  }
  part.append(list);
  if (!prize) return part;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 104;
  prize.draw(canvas);
  const words = document.createElement("div");
  words.append(
    make("small", prize.heading),
    make("strong", prize.title),
    make("span", prize.text),
  );
  const box = make("div", "", "prize");
  box.append(canvas, words);
  part.append(box);
  return part;
}
