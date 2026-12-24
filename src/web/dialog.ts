/** One dialog for everything the player has to decide or to know before going on. */

import { element } from "./page.ts";

export interface Choice {
  name: string;
  description?: string;
  draw?: (canvas: HTMLCanvasElement) => void;
  isDisabled?: boolean;
  choose(): void;
}

export interface Dialog {
  open(title: string, text: string, choices: Choice[]): void;
}

export function createDialog(): Dialog {
  const dialog = element("dialog");
  const list = element("dialog-choices");
  return {
    open(title, text, choices) {
      element("dialog-title").textContent = title;
      element("dialog-text").textContent = text;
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
