/** Small pictures of the buffs of a run. */

import type { Content } from "../sim/content.ts";
import type { TowerBuff } from "../sim/round.ts";
import { type BuffLook, drawBuff } from "./figures.ts";
import { buffList } from "./rewards.ts";

function icon(look: BuffLook, type?: Parameters<typeof drawBuff>[2]): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 96;
  drawBuff(canvas, look, type);
  return canvas;
}

/** One for each tower and kind of buff, with the number if there are several. */
export function buffChips(content: Content, buffs: readonly TowerBuff[], withText = false) {
  return buffList(content, buffs).map(({ type, look, count, description }) => {
    const chip = document.createElement("li");
    chip.append(icon(look, type));
    if (withText) chip.append(description);
    else {
      chip.title = description;
      chip.ariaLabel = description;
      if (count > 1) {
        const times = document.createElement("span");
        times.textContent = `×${count}`;
        chip.append(times);
      }
    }
    return chip;
  });
}

/** The kinds of buffs that a tower has, without the tower. */
export const buffIcons = (content: Content, buffs: readonly TowerBuff[], tower: string) =>
  buffList(content, buffs.filter((buff) => buff.tower === tower)).map(({ look, description }) => {
    const canvas = icon(look);
    canvas.role = "img";
    canvas.ariaLabel = canvas.title = description;
    return canvas;
  });
