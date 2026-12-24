/** What stands around on the maps. */

import type { GameMap } from "../sim/content.ts";
import type { Point } from "../sim/trail.ts";
import { box, circle, drawFlame, drawHorse, INK, oval, type Pen } from "./figures.ts";

type Scenery = GameMap["look"]["scenery"];

/** The same sequence of numbers from 0 to 1 every time, so that the scenery never changes. */
export function fixedNumbers(seed: number): () => number {
  let value = seed;
  return () => (value = value * 48271 % 2147483647) / 2147483647;
}

/** What stands around on each kind of map. */
const SCENERY: Record<Scenery, ((pen: Pen, at: Point) => void)[]> = {
  prairie: [drawCactus, drawCactus, drawRock],
  railway: [drawCrate, drawCactus, drawRails, drawCrate],
  mine: [drawRock, drawCart, drawCrate],
  canyon: [drawButte, drawRock, drawCactus],
  goldmine: [drawShaft, drawGold, drawLantern, drawRock, drawGold],
  fort: [drawPalisade, drawLonghorn, drawHay, drawPalisade, drawCactus],
  camp: [drawTipi, drawGrazing, drawTipi, drawCampfire, drawGrass],
  graves: [drawGravestone, drawDeadTree, drawWoodenCross, drawGravestone, drawRock],
};

/** Draws what stands around on a map, wherever there is room. */
export function scatter(
  pen: Pen,
  scenery: Scenery,
  width: number,
  height: number,
  occupied: Point[],
  next: () => number,
) {
  const things = SCENERY[scenery];
  // Many things are tall, so their upper half needs room as well.
  const isFree = ({ x, y }: Point) =>
    occupied.every((other) =>
      Math.hypot(other.x - x, other.y - y) >= 1.15 &&
      Math.hypot(other.x - x, other.y - y + 0.8) >= 1
    );
  for (let tries = 0, placed = 0; tries < 900 && placed < 16; tries++) {
    const at = { x: 0.65 + next() * (width - 1.4), y: 1.2 + next() * (height - 1.5) };
    if (!isFree(at)) continue;
    occupied.push(at);
    things[placed++ % things.length]!(pen, at);
  }
}

function drawCrate(pen: Pen, { x, y }: Point) {
  oval(pen, x, y + 0.04, 0.8, 0.22, "rgb(60 30 10 / 25%)");
  box(pen, x - 0.33, y - 0.52, 0.66, 0.56, INK);
  box(pen, x - 0.28, y - 0.47, 0.56, 0.46, "#a8743f");
  box(pen, x - 0.28, y - 0.3, 0.56, 0.04, INK);
  box(pen, x - 0.28, y - 0.15, 0.56, 0.04, INK);
}

function drawRails(pen: Pen, { x, y }: Point) {
  for (let i = -2; i <= 2; i++) box(pen, x + i * 0.22 - 0.05, y - 0.32, 0.1, 0.44, "#6b4a30");
  for (const top of [-0.25, 0]) box(pen, x - 0.58, y + top, 1.16, 0.06, "#5c6167");
}

function drawCart(pen: Pen, { x, y }: Point) {
  oval(pen, x, y + 0.06, 0.9, 0.22, "rgb(60 30 10 / 25%)");
  for (const [dx, color] of [[-0.18, "#d9a93a"], [0.02, "#8f6f55"], [0.2, "#d9a93a"]] as const) {
    circle(pen, x + dx, y - 0.48, 0.15, INK);
    circle(pen, x + dx, y - 0.48, 0.11, color);
  }
  box(pen, x - 0.4, y - 0.46, 0.8, 0.42, INK);
  box(pen, x - 0.35, y - 0.41, 0.7, 0.32, "#6d7278");
  for (const dx of [-0.22, 0.22]) circle(pen, x + dx, y, 0.12, INK);
}

function drawButte(pen: Pen, { x, y }: Point) {
  oval(pen, x, y + 0.04, 1.1, 0.26, "rgb(60 30 10 / 25%)");
  box(pen, x - 0.42, y - 0.62, 0.84, 0.66, "#9c4f30");
  box(pen, x - 0.3, y - 0.92, 0.6, 0.32, "#b5623d");
  box(pen, x - 0.42, y - 0.42, 0.84, 0.08, "#c97c50");
  box(pen, x - 0.3, y - 0.78, 0.6, 0.06, "#d79064");
}

function drawCactus(pen: Pen, { x, y }: Point) {
  oval(pen, x, y + 0.02, 0.6, 0.18, "rgb(60 30 10 / 25%)");
  pen.lineCap = "round";
  pen.lineJoin = "round";
  for (const [width, color] of [[0.24, "#2f5a34"], [0.15, "#4c8a4c"]] as const) {
    pen.lineWidth = width;
    pen.strokeStyle = color;
    pen.beginPath();
    pen.moveTo(x, y - 0.05);
    pen.lineTo(x, y - 0.75);
    pen.moveTo(x, y - 0.3);
    pen.lineTo(x - 0.24, y - 0.3);
    pen.lineTo(x - 0.24, y - 0.5);
    pen.moveTo(x, y - 0.22);
    pen.lineTo(x + 0.24, y - 0.22);
    pen.lineTo(x + 0.24, y - 0.42);
    pen.stroke();
  }
}

function drawRock(pen: Pen, { x, y }: Point) {
  oval(pen, x, y + 0.06, 0.8, 0.24, "rgb(60 30 10 / 25%)");
  oval(pen, x, y - 0.1, 0.62, 0.42, "#8f6f55");
  oval(pen, x - 0.06, y - 0.17, 0.4, 0.22, "#ab8a6c");
}

/** Fills a shape with straight edges, with a dark outline. */
function shape(pen: Pen, points: readonly (readonly [number, number])[], color: string) {
  pen.beginPath();
  for (const [x, y] of points) pen.lineTo(x, y);
  pen.closePath();
  pen.lineJoin = "round";
  pen.lineWidth = 0.09;
  pen.strokeStyle = INK;
  pen.stroke();
  pen.fillStyle = color;
  pen.fill();
}

/** The timbered entrance of a mine. */
function drawShaft(pen: Pen, { x, y }: Point) {
  oval(pen, x, y + 0.04, 1.3, 0.26, "rgb(30 15 5 / 30%)");
  oval(pen, x, y - 0.32, 1.24, 0.94, INK);
  oval(pen, x, y - 0.34, 1.12, 0.82, "#6f5a4c");
  box(pen, x - 0.31, y - 0.62, 0.62, 0.66, "#17100c");
  for (const left of [-0.38, 0.26]) {
    box(pen, x + left - 0.03, y - 0.64, 0.18, 0.68, INK);
    box(pen, x + left, y - 0.62, 0.12, 0.64, "#a8743f");
  }
  box(pen, x - 0.49, y - 0.78, 0.98, 0.2, INK);
  box(pen, x - 0.45, y - 0.75, 0.9, 0.14, "#c08a4e");
}

function drawGold(pen: Pen, { x, y }: Point) {
  oval(pen, x, y + 0.05, 0.8, 0.22, "rgb(30 15 5 / 30%)");
  for (const [dx, dy, size] of [[-0.2, -0.05, 0.17], [0.2, -0.04, 0.16], [0, -0.2, 0.2]] as const) {
    circle(pen, x + dx, y + dy, size + 0.04, INK);
    circle(pen, x + dx, y + dy, size, "#e3ad33");
    circle(pen, x + dx - 0.05, y + dy - 0.06, size * 0.4, "#ffe28a");
  }
}

function drawLantern(pen: Pen, { x, y }: Point) {
  circle(pen, x + 0.2, y - 0.52, 0.5, "rgb(255 205 100 / 20%)");
  oval(pen, x, y + 0.03, 0.42, 0.14, "rgb(30 15 5 / 30%)");
  box(pen, x - 0.06, y - 0.92, 0.12, 0.96, INK);
  box(pen, x - 0.03, y - 0.89, 0.06, 0.9, "#8a5a36");
  box(pen, x - 0.03, y - 0.92, 0.28, 0.08, INK);
  box(pen, x + 0.09, y - 0.76, 0.22, 0.34, INK);
  box(pen, x + 0.13, y - 0.7, 0.14, 0.22, "#ffd257");
}

/** A piece of the wall of the fort, with the flag of Texas. */
function drawPalisade(pen: Pen, { x, y }: Point) {
  oval(pen, x, y + 0.04, 1.2, 0.22, "rgb(60 30 10 / 25%)");
  for (let i = -2; i <= 2; i++) {
    const left = x + i * 0.2 - 0.1;
    const top = y - 0.52;
    shape(pen, [[left, y], [left, top], [left + 0.1, top - 0.14], [left + 0.2, top], [
      left + 0.2,
      y,
    ]], i % 2 ? "#a8743f" : "#94632f");
  }
  box(pen, x - 0.5, y - 0.34, 1, 0.06, INK);
  box(pen, x - 0.03, y - 1.25, 0.06, 0.62, INK);
  box(pen, x + 0.01, y - 1.28, 0.58, 0.4, INK);
  box(pen, x + 0.04, y - 1.25, 0.18, 0.34, "#274b8f");
  box(pen, x + 0.22, y - 1.25, 0.34, 0.17, "#f4efe4");
  box(pen, x + 0.22, y - 1.08, 0.34, 0.17, "#b8362b");
  circle(pen, x + 0.13, y - 1.08, 0.05, "#f4efe4");
}

function drawLonghorn(pen: Pen, { x, y }: Point) {
  oval(pen, x, y + 0.03, 1.1, 0.2, "rgb(60 30 10 / 25%)");
  for (const left of [-0.34, -0.18, 0.1, 0.24]) box(pen, x + left, y - 0.24, 0.09, 0.27, INK);
  oval(pen, x - 0.03, y - 0.38, 0.86, 0.46, INK);
  oval(pen, x - 0.03, y - 0.38, 0.76, 0.36, "#a5542b");
  oval(pen, x - 0.12, y - 0.42, 0.26, 0.16, "#ead9bd");
  oval(pen, x + 0.44, y - 0.46, 0.3, 0.36, INK);
  oval(pen, x + 0.44, y - 0.46, 0.21, 0.27, "#a5542b");
  oval(pen, x + 0.44, y - 0.37, 0.15, 0.1, "#ead9bd");
  pen.lineCap = "round";
  for (const [width, color] of [[0.12, INK], [0.06, "#f4efe4"]] as const) {
    pen.beginPath();
    pen.moveTo(x + 0.02, y - 0.84);
    pen.quadraticCurveTo(x + 0.14, y - 0.6, x + 0.44, y - 0.6);
    pen.quadraticCurveTo(x + 0.74, y - 0.6, x + 0.86, y - 0.84);
    pen.lineWidth = width;
    pen.strokeStyle = color;
    pen.stroke();
  }
}

function drawHay(pen: Pen, { x, y }: Point) {
  oval(pen, x, y + 0.04, 0.9, 0.22, "rgb(60 30 10 / 25%)");
  for (const [dx, dy] of [[-0.2, 0], [0.22, 0], [0, -0.32]] as const) {
    box(pen, x + dx - 0.24, y + dy - 0.33, 0.48, 0.36, INK);
    box(pen, x + dx - 0.2, y + dy - 0.29, 0.4, 0.28, "#e2bd56");
    box(pen, x + dx - 0.1, y + dy - 0.29, 0.04, 0.28, "#a87f2c");
    box(pen, x + dx + 0.07, y + dy - 0.29, 0.04, 0.28, "#a87f2c");
  }
}

function drawTipi(pen: Pen, { x, y }: Point) {
  oval(pen, x, y + 0.03, 1.2, 0.26, "rgb(60 30 10 / 25%)");
  pen.lineCap = "round";
  pen.lineWidth = 0.05;
  pen.strokeStyle = INK;
  pen.beginPath();
  // The poles stick out where they cross.
  for (const lean of [-0.17, -0.02, 0.15]) {
    pen.moveTo(x - lean * 0.6, y - 0.9);
    pen.lineTo(x + lean, y - 1.2);
  }
  pen.stroke();
  shape(pen, [[x - 0.52, y], [x - 0.07, y - 1], [x + 0.07, y - 1], [x + 0.52, y]], "#ecdcb8");
  // Bands around the cover, and the open door.
  const band = (low: number, high: number, color: string) => {
    const half = (up: number) => 0.52 - 0.45 * up;
    pen.beginPath();
    pen.moveTo(x - half(low), y - low);
    pen.lineTo(x - half(high), y - high);
    pen.lineTo(x + half(high), y - high);
    pen.lineTo(x + half(low), y - low);
    pen.fillStyle = color;
    pen.fill();
  };
  band(0.04, 0.16, "#a8452f");
  band(0.66, 0.74, "#2f6f7a");
  shape(pen, [[x - 0.13, y], [x, y - 0.5], [x + 0.13, y]], "#4a3020");
}

function drawGrazing(pen: Pen, { x, y }: Point) {
  pen.save();
  pen.translate(x, y);
  drawHorse(pen, 0);
  pen.restore();
}

function drawCampfire(pen: Pen, { x, y }: Point) {
  oval(pen, x, y + 0.02, 0.9, 0.34, "rgb(60 30 10 / 25%)");
  for (const dx of [-0.36, -0.2, 0, 0.2, 0.36]) {
    oval(pen, x + dx, y + 0.1 - Math.abs(dx) * 0.2, 0.2, 0.14, INK);
    oval(pen, x + dx, y + 0.09 - Math.abs(dx) * 0.2, 0.14, 0.09, "#9a948c");
  }
  drawFlame(pen, x, y - 0.02, 0.42);
}

function drawGrass(pen: Pen, { x, y }: Point) {
  pen.lineCap = "round";
  pen.lineWidth = 0.06;
  pen.strokeStyle = "#5f7f3c";
  pen.beginPath();
  for (const lean of [-0.26, -0.13, 0, 0.13, 0.26]) {
    pen.moveTo(x + lean * 0.5, y);
    pen.lineTo(x + lean, y - 0.36 + Math.abs(lean) * 0.4);
  }
  pen.stroke();
}

/** The mound in front of a grave. */
function drawMound(pen: Pen, x: number, y: number) {
  oval(pen, x, y + 0.06, 0.86, 0.3, "rgb(60 30 10 / 30%)");
  oval(pen, x, y + 0.02, 0.72, 0.22, "#7d5f45");
}

function drawGravestone(pen: Pen, { x, y }: Point) {
  drawMound(pen, x, y);
  for (const [grown, color] of [[0.05, INK], [0, "#a9a59c"]] as const) {
    pen.beginPath();
    pen.moveTo(x - 0.24 - grown, y + grown);
    pen.lineTo(x - 0.24 - grown, y - 0.48);
    pen.arc(x, y - 0.48, 0.24 + grown, Math.PI, 0);
    pen.lineTo(x + 0.24 + grown, y + grown);
    pen.closePath();
    pen.fillStyle = color;
    pen.fill();
  }
  for (const [top, width] of [[-0.5, 0.22], [-0.36, 0.28], [-0.22, 0.18]] as const) {
    box(pen, x - width / 2, y + top, width, 0.05, "#6f6b64");
  }
}

function drawWoodenCross(pen: Pen, { x, y }: Point) {
  drawMound(pen, x, y);
  box(pen, x - 0.1, y - 0.9, 0.2, 0.94, INK);
  box(pen, x - 0.32, y - 0.7, 0.64, 0.2, INK);
  box(pen, x - 0.05, y - 0.85, 0.1, 0.85, "#a8743f");
  box(pen, x - 0.27, y - 0.65, 0.54, 0.1, "#a8743f");
}

function drawDeadTree(pen: Pen, { x, y }: Point) {
  oval(pen, x, y + 0.03, 0.7, 0.2, "rgb(60 30 10 / 25%)");
  pen.lineCap = "round";
  pen.lineJoin = "round";
  for (const [wider, color] of [[0.09, INK], [0, "#7a6351"]] as const) {
    pen.strokeStyle = color;
    pen.lineWidth = 0.13 + wider;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + 0.02, y - 0.6);
    pen.stroke();
    pen.lineWidth = 0.06 + wider;
    pen.beginPath();
    for (
      const [fromY, toX, toY, endX, endY] of [
        [-0.42, -0.3, -0.66, -0.3, -0.9],
        [-0.55, 0.26, -0.78, 0.44, -0.8],
        [-0.6, -0.02, -0.9, 0.1, -1.12],
      ] as const
    ) {
      pen.moveTo(x + 0.01, y + fromY);
      pen.lineTo(x + toX, y + toY);
      pen.lineTo(x + endX, y + endY);
    }
    pen.stroke();
  }
}
