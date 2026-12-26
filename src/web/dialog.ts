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

export interface Star {
  label: string;
  isEarned: boolean;
}

/** The first page after a won run. It has no background, so that the fireworks stay visible. */
export interface Party {
  rank: string;
  stars: Star[];
  /** Everybody who was caught. */
  posters: { name: string; draw(canvas: HTMLCanvasElement): void }[];
}

export interface Extras {
  report?: Report;
  party?: Party;
  /** What each star was for. The fireworks go on around the dialog. */
  stars?: Star[];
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
    open(title, text, choices, { report, picture, party, stars } = {}) {
      element("dialog-title").textContent = title;
      element("dialog-text").textContent = text;
      element("dialog-report").replaceChildren(
        ...party ? [drawParty(party)] : [],
        ...stars ? [drawStars(stars)] : [],
        ...report ? [drawReport(report)] : [],
      );
      dialog.classList.toggle("party", party !== undefined);
      dialog.classList.toggle("victory", stars !== undefined);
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

function drawStar({ isEarned }: Star): HTMLElement {
  const star = make("span", isEarned ? "★" : "☆");
  star.role = "img";
  star.ariaLabel = isEarned ? "Star earned:" : "Star missed:";
  return star;
}

function drawParty({ rank, stars, posters }: Party): HTMLElement {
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
  const row = make("p", "", "stars");
  row.append(...stars.map((star) => {
    const drawn = drawStar(star);
    drawn.ariaLabel = `${drawn.ariaLabel} ${star.label}`;
    drawn.classList.toggle("earned", star.isEarned);
    return drawn;
  }));
  const part = make("div", "", "part");
  part.append(make("p", rank, "rank"), row, caught);
  return part;
}

function drawStars(stars: Star[]): HTMLElement {
  const list = make("ul", "", "stars");
  list.append(...stars.map((star) => {
    const line = make("li", "", star.isEarned ? "earned" : "");
    line.append(drawStar(star), star.label);
    return line;
  }));
  return list;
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
