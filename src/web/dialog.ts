/** One dialog for everything the player has to decide or to know before going on. */

import { element } from "./page.ts";
import type { ReportLine } from "./rewards.ts";

export interface Choice {
  name: string;
  description?: string;
  draw?: (canvas: HTMLCanvasElement) => void;
  isDisabled?: boolean;
  choose(): void;
}

/** Numbers one below the other, and what the player won. */
export interface Report {
  lines: ReportLine[];
  prize?: { heading: string; title: string; text: string; draw(canvas: HTMLCanvasElement): void };
}

export interface Dialog {
  open(title: string, text: string, choices: Choice[], report?: Report): void;
}

export function createDialog(): Dialog {
  const dialog = element("dialog");
  const list = element("dialog-choices");
  return {
    open(title, text, choices, report) {
      element("dialog-title").textContent = title;
      element("dialog-text").textContent = text;
      element("dialog-report").replaceChildren(...report ? drawReport(report) : []);
      const buttons = choices.map(({ name, description, draw, isDisabled = false, choose }) => {
        const button = document.createElement("button");
        button.type = "button";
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
      });
      list.replaceChildren(...buttons);
      dialog.hidden = false;
      buttons.find((button) => !button.disabled)?.focus({ preventScroll: true });
    },
  };
}

function drawReport({ lines, prize }: Report): HTMLElement[] {
  const make = (tag: string, text: string, className = "") => {
    const part = document.createElement(tag);
    part.textContent = text;
    part.className = className;
    return part;
  };
  const list = document.createElement("dl");
  for (const { label, value, mood } of lines) {
    const line = document.createElement("div");
    line.append(make("dt", label), make("dd", value, mood));
    list.append(line);
  }
  if (!prize) return [list];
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
  return [list, box];
}
