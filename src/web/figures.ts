/** The figures of the game, drawn in map units around a point on the ground. */

import type { BanditType, TowerType } from "../sim/content.ts";
import type { Point } from "../sim/trail.ts";

export type Pen = CanvasRenderingContext2D;
export type Mark = "none" | "level2" | "first" | "second";

export const INK = "#2b1a10";
export const TAU = Math.PI * 2;

/** Shows one outlaw on its own small canvas. */
export function drawPortrait(canvas: HTMLCanvasElement, type: BanditType) {
  const pen = canvas.getContext("2d")!;
  const size = { leader: 2.1, stagecoach: 2.0, brute: 1.6 }[type.look.sprite as string] ?? 1.35;
  const scale = canvas.width / size;
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.clearRect(0, 0, canvas.width, canvas.height);
  pen.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height * 0.92);
  drawBandit(pen, { x: 0, y: -0.3 }, type, 0, false);
}

export function circle(pen: Pen, x: number, y: number, radius: number, color: string) {
  pen.beginPath();
  pen.arc(x, y, radius, 0, TAU);
  pen.fillStyle = color;
  pen.fill();
}

export function oval(pen: Pen, x: number, y: number, width: number, height: number, color: string) {
  pen.beginPath();
  pen.ellipse(x, y, width / 2, height / 2, 0, 0, TAU);
  pen.fillStyle = color;
  pen.fill();
}

export function box(pen: Pen, x: number, y: number, width: number, height: number, color: string) {
  pen.fillStyle = color;
  pen.fillRect(x, y, width, height);
}

function drawHat(pen: Pen, y: number, color: string) {
  oval(pen, 0, y, 0.62, 0.17, INK);
  oval(pen, 0, y - 0.01, 0.55, 0.11, color);
  box(pen, -0.17, y - 0.24, 0.34, 0.24, INK);
  box(pen, -0.13, y - 0.2, 0.26, 0.17, color);
}

function drawPerson(pen: Pen, coat: string, hat: string) {
  oval(pen, 0, -0.18, 0.46, 0.6, INK);
  oval(pen, 0, -0.18, 0.37, 0.51, coat);
  circle(pen, 0, -0.52, 0.19, INK);
  circle(pen, 0, -0.52, 0.15, "#e3b58c");
  drawHat(pen, -0.62, hat);
}

export function drawTower(
  pen: Pen,
  { x, y }: Point,
  { look }: TowerType,
  aim: number,
  mark: Mark = "none",
) {
  pen.save();
  pen.translate(x, y + 0.22);
  if (look.sprite === "sharpshooter") {
    // The long coat makes him taller than the others.
    pen.beginPath();
    pen.moveTo(-0.17, -0.4);
    pen.lineTo(0.17, -0.4);
    pen.lineTo(0.3, 0.12);
    pen.lineTo(-0.3, 0.12);
    pen.closePath();
    pen.fillStyle = look.color;
    pen.fill();
    pen.lineWidth = 0.05;
    pen.strokeStyle = INK;
    pen.stroke();
    pen.translate(0, -0.12);
  }
  drawPerson(pen, look.color, look.sprite === "dynamiter" ? "#7b4a2a" : "#d9b27a");
  if (look.sprite === "dynamiter") {
    // A beard, and sticks of dynamite across the chest.
    oval(pen, 0, -0.42, 0.28, 0.24, "#8b5a34");
    for (const left of [-0.14, -0.04, 0.06]) box(pen, left, -0.24, 0.08, 0.2, "#c9302c");
  }
  pen.translate(0, -0.2);
  if (look.sprite === "lasso") {
    // The rope circles above his head.
    pen.beginPath();
    pen.ellipse(0.1, -0.72, 0.42, 0.15, 0, 0, TAU);
    pen.lineWidth = 0.1;
    pen.strokeStyle = INK;
    pen.stroke();
    pen.lineWidth = 0.05;
    pen.strokeStyle = "#e9cf94";
    pen.stroke();
    box(pen, 0.17, -0.6, 0.06, 0.5, INK);
    circle(pen, 0.2, -0.56, 0.08, "#e3b58c");
  } else if (look.sprite === "dynamiter") {
    drawDynamite(pen, 0.3, -0.12, 0.4);
    circle(pen, 0.27, -0.03, 0.08, "#e3b58c");
  } else {
    const length = look.sprite === "sharpshooter" ? 0.85 : 0.42;
    pen.rotate(aim);
    box(pen, 0.05, -0.06, length + 0.07, 0.12, INK);
    box(pen, 0.09, -0.025, length, 0.05, "#aeb4bb");
    circle(pen, 0.14, 0, 0.08, "#e3b58c");
  }
  pen.restore();
  drawMark(pen, x, y + 0.44, mark);
}

/** The sign in front of a tower shows its level by its shape. */
function drawMark(pen: Pen, x: number, y: number, mark: Mark) {
  if (mark === "none") return;
  pen.lineCap = "round";
  pen.lineJoin = "round";
  for (const [width, color] of [[0.17, INK], [0.08, "#ffd75e"]] as const) {
    pen.beginPath();
    if (mark === "level2") {
      pen.moveTo(x - 0.16, y + 0.05);
      pen.lineTo(x, y - 0.07);
      pen.lineTo(x + 0.16, y + 0.05);
    } else if (mark === "first") {
      for (let i = 0; i <= 10; i++) {
        const radius = i % 2 === 0 ? 0.2 : 0.09;
        const angle = i * TAU / 10 - TAU / 4;
        pen.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
      }
    } else {
      pen.arc(x, y - 0.02, 0.15, TAU * 0.36, TAU * 0.14);
    }
    pen.lineWidth = width;
    pen.strokeStyle = color;
    pen.stroke();
    if (mark === "first" && color !== INK) {
      pen.fillStyle = color;
      pen.fill();
    }
  }
}

export function drawDynamite(pen: Pen, x: number, y: number, angle: number) {
  pen.save();
  pen.translate(x, y);
  pen.rotate(angle);
  box(pen, -0.17, -0.08, 0.34, 0.16, INK);
  box(pen, -0.14, -0.05, 0.28, 0.1, "#c9302c");
  circle(pen, 0.21, 0, 0.05, "#ffd75e");
  pen.restore();
}

export function drawRope(pen: Pen, from: Point, to: Point) {
  pen.beginPath();
  pen.moveTo(from.x + 0.2, from.y - 0.5);
  pen.lineTo(to.x, to.y);
  pen.ellipse(to.x, to.y, 0.3, 0.13, 0, 0, TAU);
  pen.lineWidth = 0.05;
  pen.strokeStyle = "#f3e3c3";
  pen.stroke();
}

/** The rope around a slowed bandit. */
export function drawCaught(pen: Pen, { x, y }: Point) {
  for (const [width, color] of [[0.13, INK], [0.07, "#f0d79c"]] as const) {
    pen.beginPath();
    pen.ellipse(x, y + 0.08, 0.3, 0.1, 0, 0, TAU);
    pen.lineWidth = width;
    pen.strokeStyle = color;
    pen.stroke();
  }
}

/** How far above its position the health bar of a bandit is. */
export const HEALTH_HEIGHTS = {
  bandit: 0.72,
  rider: 0.98,
  brute: 1.06,
  armoured: 0.8,
  doctor: 0.95,
  stagecoach: 1.15,
  leader: 1.8,
};

export function drawBandit(
  pen: Pen,
  { x, y }: Point,
  { look: { sprite, color } }: BanditType,
  distance: number,
  facesLeft: boolean,
) {
  const swing = Math.sin(distance * (sprite === "rider" ? 6 : 9));
  pen.save();
  pen.translate(x, y + 0.3);
  if (facesLeft) pen.scale(-1, 1);
  if (sprite === "stagecoach") {
    drawCoach(pen, color, distance);
  } else if (sprite === "rider") {
    drawHorse(pen, swing);
    pen.translate(-0.05, -0.34 - Math.abs(swing) * 0.05);
    pen.scale(0.85, 0.85);
    drawPerson(pen, color, "#26222b");
    drawScarf(pen);
  } else {
    if (sprite === "brute") pen.scale(1.4, 1.4);
    if (sprite === "leader") pen.scale(1.95, 1.95);
    drawWalker(pen, sprite, color, swing);
  }
  pen.restore();
}

function drawWalker(pen: Pen, sprite: string, color: string, swing: number) {
  oval(pen, 0, 0.02, 0.5, 0.16, "rgb(60 30 10 / 35%)");
  box(pen, -0.13 + swing * 0.07, -0.1, 0.1, 0.12, INK);
  box(pen, 0.03 - swing * 0.07, -0.1, 0.1, 0.12, INK);
  pen.translate(0, -0.04 - Math.abs(swing) * 0.05);
  if (sprite === "brute") {
    // Broad shoulders.
    oval(pen, 0, -0.24, 0.66, 0.4, INK);
    oval(pen, 0, -0.24, 0.57, 0.31, color);
  }
  if (sprite === "armoured") {
    // An iron apron and a bucket with a slit instead of a hat.
    drawPerson(pen, "#4b4038", color);
    box(pen, -0.2, -0.38, 0.4, 0.34, INK);
    box(pen, -0.16, -0.34, 0.32, 0.26, color);
    box(pen, -0.23, -0.86, 0.46, 0.5, INK);
    box(pen, -0.18, -0.81, 0.36, 0.4, color);
    box(pen, -0.14, -0.66, 0.28, 0.07, INK);
    return;
  }
  if (sprite === "doctor") {
    drawPerson(pen, color, INK);
    // A tall hat, a white moustache and a bottle.
    box(pen, -0.17, -1.02, 0.34, 0.42, INK);
    box(pen, -0.17, -0.74, 0.34, 0.07, "#c23b2e");
    oval(pen, 0, -0.45, 0.24, 0.08, "#f4efe4");
    box(pen, 0.2, -0.36, 0.17, 0.26, INK);
    box(pen, 0.225, -0.32, 0.12, 0.2, "#7fe08a");
    box(pen, 0.25, -0.44, 0.07, 0.1, INK);
    return;
  }
  drawPerson(pen, color, sprite === "leader" ? "#8f1f1f" : "#26222b");
  drawScarf(pen);
  if (sprite === "leader") {
    // Crossed ammunition belts and two guns.
    pen.lineWidth = 0.06;
    pen.strokeStyle = "#e0b04a";
    pen.beginPath();
    pen.moveTo(-0.15, -0.33);
    pen.lineTo(0.13, -0.02);
    pen.moveTo(0.15, -0.33);
    pen.lineTo(-0.13, -0.02);
    pen.stroke();
    for (const side of [-1, 1]) {
      box(pen, side * 0.29 - 0.04, -0.3, 0.08, 0.24, INK);
      box(pen, side * 0.29 - 0.02, -0.28, 0.04, 0.2, "#c9ced4");
    }
  }
}

/** The scarf hides the lower half of the face. */
function drawScarf(pen: Pen) {
  pen.beginPath();
  pen.moveTo(-0.15, -0.5);
  pen.lineTo(0.15, -0.5);
  pen.lineTo(0, -0.3);
  pen.fillStyle = "#c23b2e";
  pen.fill();
}

function drawCoach(pen: Pen, color: string, distance: number) {
  pen.save();
  pen.translate(0.62, 0);
  pen.scale(0.8, 0.8);
  drawHorse(pen, Math.sin(distance * 6));
  pen.restore();
  oval(pen, -0.2, 0.03, 1.2, 0.2, "rgb(60 30 10 / 35%)");
  box(pen, -0.75, -1.02, 1.06, 0.12, INK);
  box(pen, -0.7, -0.95, 0.96, 0.72, INK);
  box(pen, -0.65, -0.9, 0.86, 0.62, color);
  for (const left of [-0.56, -0.14]) {
    box(pen, left, -0.8, 0.28, 0.26, INK);
    box(pen, left + 0.04, -0.76, 0.2, 0.18, "#f0d79c");
  }
  for (const x of [-0.5, 0.08]) {
    circle(pen, x, -0.18, 0.24, INK);
    circle(pen, x, -0.18, 0.17, "#d9b27a");
    pen.lineWidth = 0.05;
    pen.strokeStyle = INK;
    pen.beginPath();
    for (let i = 0; i < 3; i++) {
      const angle = distance * 4 + i * TAU / 6;
      pen.moveTo(x - Math.cos(angle) * 0.17, -0.18 - Math.sin(angle) * 0.17);
      pen.lineTo(x + Math.cos(angle) * 0.17, -0.18 + Math.sin(angle) * 0.17);
    }
    pen.stroke();
  }
}

function drawHorse(pen: Pen, swing: number) {
  oval(pen, 0, 0.02, 0.95, 0.18, "rgb(60 30 10 / 35%)");
  for (const [left, direction] of [[-0.32, 1], [-0.2, -1], [0.14, 1], [0.26, -1]] as const) {
    box(pen, left + swing * direction * 0.08, -0.26, 0.08, 0.28, INK);
  }
  pen.lineCap = "round";
  for (const [width, color] of [[0.26, INK], [0.17, "#8a4f2a"]] as const) {
    pen.beginPath();
    pen.moveTo(0.28, -0.36);
    pen.lineTo(0.46, -0.66);
    pen.lineTo(0.6, -0.6);
    pen.lineWidth = width;
    pen.strokeStyle = color;
    pen.stroke();
  }
  oval(pen, 0, -0.34, 0.86, 0.38, INK);
  oval(pen, 0, -0.34, 0.77, 0.29, "#8a4f2a");
  box(pen, -0.5, -0.42, 0.12, 0.3, INK);
}
