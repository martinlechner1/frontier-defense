/** Explains the game to new players, with pictures of what they will see. */

import { type Content, STOPS } from "../sim/content.ts";
import type { Point } from "../sim/trail.ts";
import {
  box,
  drawBandit,
  drawCamp,
  drawMystery,
  drawPortrait,
  drawTower,
  drawTown,
  INK,
} from "./figures.ts";
import type { Pen } from "./figures.ts";
import { writeWanted } from "./journey.ts";
import { dollars } from "./page.ts";
import { drawBank, drawRange, drawSpot, drawTrail } from "./render.ts";

export interface Page {
  title: string;
  text: string;
  draw(canvas: HTMLCanvasElement): void;
}

/** How many map units the pictures are wide. */
const WIDTH = 10;

export function howToPlay(content: Content): Page[] {
  const { vault, interest } = content.run;
  const { ground, trail } = content.maps[0]!.look;
  const [bandit] = content.bandits;
  const [shooter, thrower] = content.towers;

  /** A piece of a map, with everything on it drawn by the caller. */
  const scene = (points: Point[], draw: (pen: Pen) => void) => (canvas: HTMLCanvasElement) => {
    const pen = canvas.getContext("2d")!;
    const scale = canvas.width / WIDTH;
    pen.setTransform(scale, 0, 0, scale, 0, 0);
    box(pen, 0, 0, WIDTH, canvas.height / scale, ground);
    if (points.length > 0) drawTrail(pen, points, trail);
    draw(pen);
  };
  const straight = [{ x: -1, y: 2.1 }, { x: 11, y: 2.1 }];

  return [
    {
      title: "Protect the bank",
      text:
        `Outlaws ride along the trail to the bank. Everyone who gets through steals gold. Your ${
          dollars(vault)
        } has to last until the hideout, stop ${STOPS}. Once the vault is empty, the run is over.`,
      draw: scene([{ x: -1, y: 2.1 }, { x: 8.6, y: 2.1 }], (pen) => {
        [1.2, 2.7, 4.4].forEach((x, i) => drawBandit(pen, { x, y: 2.1 }, bandit!, i * 0.4, false));
        drawBank(pen, { x: 8, y: 2.6 });
      }),
    },
    {
      title: "Build along the trail",
      text:
        "Tap a spot with a plus and choose a tower. The circle shows how far it reaches. Tap a tower " +
        "to make it stronger or to sell it.",
      draw: scene(straight, (pen) => {
        const at = { x: 5, y: 0.8 };
        drawRange(pen, at, 2.1);
        for (const x of [1.4, 8.6]) drawSpot(pen, { x, y: 0.8 }, true, false);
        drawSpot(pen, at, false, true);
        drawTower(pen, at, shooter!, 0.9, 0);
        drawBandit(pen, { x: 3.4, y: 2.1 }, bandit!, 0, false);
      }),
    },
    {
      title: "Spend or save?",
      text: `Every outlaw you stop pays cash for more towers. What you keep earns ${
        Math.round(interest.share * 100)
      }% interest after a wave, at most ${
        dollars(interest.limit)
      }. Every battle starts with new cash.`,
      draw: scene(straight, (pen) => {
        [[2.2, shooter], [7.8, thrower]].forEach(([x, type]) => {
          const at = { x: x as number, y: 0.8 };
          drawSpot(pen, at, false, false);
          drawTower(pen, at, type as typeof shooter & object, x === 2.2 ? 0.5 : 2.6, 0);
        });
        drawBandit(pen, { x: 3.4, y: 2.1 }, bandit!, 0, false);
        pen.font = "bold 0.8px Georgia, serif";
        pen.textAlign = "center";
        pen.lineWidth = 0.16;
        pen.strokeStyle = INK;
        pen.fillStyle = "#ffe08a";
        const bounty = `+${dollars(bandit!.bounty)}`;
        pen.strokeText(bounty, 5, 1.7);
        pen.fillText(bounty, 5, 1.7);
      }),
    },
    {
      title: "Choose your way",
      text:
        `Battles bring upgrades, and nuggets for the towns. Wanted gangs are tougher, but beating one ` +
        `improves a tower for the whole run. You win at the hideout, stop ${STOPS}.`,
      draw: scene([], (pen) => drawStops(pen, content)),
    },
  ];
}

/** Some stops with trails between them, as on the overworld. */
function drawStops(pen: Pen, content: Content) {
  const [leader, boss] = content.bandits.filter((type) => type.boss);
  const stops: { x: number; y: number; color: string; draw(canvas: HTMLCanvasElement): void }[] = [
    { x: 1, y: 1.5, color: "#c08e58", draw: (canvas) => drawPortrait(canvas, content.gangs[0]!) },
    {
      x: 3.6,
      y: 0.75,
      color: "#f3e3c3",
      draw(canvas) {
        drawPortrait(canvas, boss!);
        writeWanted(canvas);
      },
    },
    { x: 3.6, y: 2.25, color: "#6f5a86", draw: drawMystery },
    { x: 6.4, y: 0.75, color: "#8a9a5b", draw: drawCamp },
    { x: 6.4, y: 2.25, color: "#f2b632", draw: drawTown },
    {
      x: 9,
      y: 1.5,
      color: "#b5402b",
      draw: (canvas) => drawPortrait(canvas, leader!),
    },
  ];
  pen.lineWidth = 0.08;
  pen.strokeStyle = INK;
  pen.setLineDash([0.12, 0.16]);
  pen.beginPath();
  for (const [from, to] of [[0, 1], [0, 2], [1, 3], [1, 4], [2, 4], [3, 5], [4, 5]] as const) {
    pen.moveTo(stops[from]!.x, stops[from]!.y);
    pen.lineTo(stops[to]!.x, stops[to]!.y);
  }
  pen.stroke();
  pen.setLineDash([]);
  for (const { x, y, color, draw } of stops) {
    const icon = document.createElement("canvas");
    icon.width = icon.height = 128;
    draw(icon);
    box(pen, x - 0.66, y - 0.66, 1.32, 1.32, INK);
    box(pen, x - 0.6, y - 0.6, 1.2, 1.2, color);
    pen.drawImage(icon, x - 0.6, y - 0.6, 1.2, 1.2);
  }
}
