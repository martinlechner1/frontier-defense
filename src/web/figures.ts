/** The figures of the game, drawn in map units around a point on the ground. */

import type { BanditType, TowerType } from "../sim/content.ts";
import type { Point } from "../sim/trail.ts";

export type Pen = CanvasRenderingContext2D;

export const INK = "#2b1a10";
export const TAU = Math.PI * 2;

/** Shows one outlaw on its own small canvas. */
export function drawPortrait(canvas: HTMLCanvasElement, type: Pick<BanditType, "look">) {
  const pen = canvas.getContext("2d")!;
  const { base, scale: larger } = figureOf(type.look.sprite);
  const size = PORTRAIT_SIZES[base] * larger;
  const scale = canvas.width / size;
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.clearRect(0, 0, canvas.width, canvas.height);
  pen.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height * 0.92);
  // The horse makes a coach longer at the front.
  const x = base === "stagecoach" ? -0.2 * larger : 0;
  drawBandit(pen, { x, y: -0.3 }, type, 0, false);
}

/** Shows one tower on its own small canvas. */
export function drawTowerPortrait(canvas: HTMLCanvasElement, type: TowerType) {
  const pen = canvas.getContext("2d")!;
  const scale = canvas.width / 1.35;
  pen.setTransform(scale, 0, 0, scale, canvas.width * 0.42, canvas.height * 0.72);
  drawTower(pen, { x: 0, y: -0.05 }, type, 0.35, 0);
}

/** What a buff improves. */
export type BuffLook = "power" | "range" | "cooldown";
const BADGE_COLORS: Record<BuffLook, string> = {
  power: "#b5402b",
  range: "#2f6690",
  cooldown: "#7a4fa3",
};

/** A bullet for more damage, a sight for more range and a flash for faster shots. */
export function drawBadge(pen: Pen, x: number, y: number, size: number, look: BuffLook) {
  pen.save();
  pen.translate(x, y);
  pen.scale(size, size);
  circle(pen, 0, 0, 0.5, INK);
  circle(pen, 0, 0, 0.43, BADGE_COLORS[look]);
  pen.fillStyle = pen.strokeStyle = "#fff6e0";
  pen.beginPath();
  if (look === "power") {
    pen.moveTo(-0.13, 0.02);
    pen.quadraticCurveTo(-0.11, -0.24, 0, -0.31);
    pen.quadraticCurveTo(0.11, -0.24, 0.13, 0.02);
    pen.fill();
    box(pen, -0.13, 0.07, 0.26, 0.2, "#ffd257");
  } else if (look === "range") {
    pen.lineWidth = 0.07;
    pen.arc(0, 0, 0.2, 0, TAU);
    pen.stroke();
    for (const [left, top] of [[-0.34, -0.035], [0.14, -0.035]] as const) {
      box(pen, left, top, 0.2, 0.07, "#fff6e0");
      box(pen, top, left, 0.07, 0.2, "#fff6e0");
    }
  } else {
    const flash = [[0.08, -0.33], [-0.2, 0.05], [-0.02, 0.05], [-0.08, 0.33], [0.2, -0.07]];
    for (const [left, top] of [...flash, [0.02, -0.07]]) pen.lineTo(left!, top!);
    pen.fill();
  }
  pen.restore();
}

/** Shows a buff on its own small canvas, together with the tower it belongs to, if there is one. */
export function drawBuff(canvas: HTMLCanvasElement, look: BuffLook, type?: TowerType) {
  if (type) drawTowerPortrait(canvas, type);
  const pen = canvas.getContext("2d")!;
  pen.setTransform(canvas.width, 0, 0, canvas.width, 0, 0);
  if (type) drawBadge(pen, 0.77, 0.76, 0.44, look);
  else drawBadge(pen, 0.5, 0.5, 0.8, look);
}

export function drawTown(canvas: HTMLCanvasElement) {
  const pen = canvas.getContext("2d")!;
  const scale = canvas.width / 2;
  pen.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height * 0.88);
  for (const [x, height, color] of [[-0.62, 0.95, "#a8693d"], [0.02, 1.25, "#c98a52"]] as const) {
    box(pen, x - 0.05, -height - 0.05, 0.68, height + 0.05, INK);
    box(pen, x, -height, 0.58, height - 0.05, color);
    box(pen, x + 0.2, -0.42, 0.2, 0.37, INK);
    box(pen, x + 0.12, -height + 0.14, 0.34, 0.2, "#f2d27a");
  }
}

/** A tent and a fire. */
export function drawCamp(canvas: HTMLCanvasElement) {
  const pen = canvas.getContext("2d")!;
  const scale = canvas.width / 2;
  pen.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height * 0.8);
  const triangle = (x: number, width: number, height: number, color: string) => {
    pen.beginPath();
    pen.moveTo(x - width / 2, 0);
    pen.lineTo(x, -height);
    pen.lineTo(x + width / 2, 0);
    pen.fillStyle = color;
    pen.fill();
  };
  triangle(-0.18, 1.24, 1.12, INK);
  triangle(-0.18, 1.02, 0.95, "#e9d3a4");
  triangle(-0.18, 0.4, 0.62, INK);
  triangle(0.55, 0.4, 0.6, "#e0672b");
  triangle(0.55, 0.22, 0.34, "#ffd257");
  box(pen, 0.33, -0.06, 0.44, 0.1, INK);
}

export function drawMystery(canvas: HTMLCanvasElement) {
  const pen = canvas.getContext("2d")!;
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.fillStyle = "#fff6e0";
  pen.font = `bold ${canvas.width * 0.75}px Georgia, serif`;
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillText("?", canvas.width / 2, canvas.height * 0.54);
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

type TowerSprite = TowerType["look"]["sprite"];

const HATS: Partial<Record<TowerSprite, string>> = {
  shotgun: "#5b3a24",
  fan: "#f0e2c0",
  dynamiter: "#7b4a2a",
  keg: "#7b4a2a",
  fire: "#3a2a24",
  nitro: "#e8e2d4",
  miner: "#e0b04a",
};
/** How long and how thick the barrel of a gun is. */
const GUNS: Partial<Record<TowerSprite, [number, number]>> = {
  gunslinger: [0.42, 0.05],
  fan: [0.42, 0.05],
  marksman: [0.85, 0.05],
  shotgun: [0.56, 0.13],
};

export function drawTower(
  pen: Pen,
  { x, y }: Point,
  { look: { sprite, color } }: TowerType,
  aim: number,
  level: number,
) {
  pen.save();
  pen.translate(x, y + 0.22);
  if (sprite === "marksman") {
    // The long coat makes him taller than the others.
    pen.beginPath();
    pen.moveTo(-0.17, -0.4);
    pen.lineTo(0.17, -0.4);
    pen.lineTo(0.3, 0.12);
    pen.lineTo(-0.3, 0.12);
    pen.closePath();
    pen.fillStyle = color;
    pen.fill();
    pen.lineWidth = 0.05;
    pen.strokeStyle = INK;
    pen.stroke();
    pen.translate(0, -0.12);
  }
  if (sprite === "keg" || sprite === "fire") drawBarrel(pen, -0.36, 0.06, sprite === "fire");
  drawPerson(pen, color, HATS[sprite] ?? "#d9b27a");
  drawClothes(pen, sprite);
  pen.translate(0, -0.2);
  const gun = GUNS[sprite];
  if (gun) {
    const [length, width] = gun;
    pen.rotate(aim);
    for (const side of sprite === "fan" ? [-0.13, 0.13] : [0]) {
      box(pen, 0.05, side - width / 2 - 0.035, length + 0.07, width + 0.07, INK);
      box(pen, 0.09, side - width / 2, length, width, "#aeb4bb");
      if (sprite === "shotgun") box(pen, 0.09, side - 0.015, length, 0.03, INK);
      circle(pen, 0.14, side, 0.08, "#e3b58c");
    }
  } else if (sprite === "lasso") {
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
  } else {
    if (sprite === "nitro") drawBottle(pen, 0.3, -0.14, "#8df0c0");
    else if (sprite === "fire") drawFlame(pen, 0.3, -0.05, 0.26);
    else drawDynamite(pen, 0.3, -0.12, 0.4);
    circle(pen, 0.27, -0.03, 0.08, "#e3b58c");
  }
  pen.restore();
  drawStars(pen, x, y + 0.44, level);
}

function drawClothes(pen: Pen, sprite: TowerSprite) {
  if (sprite === "dynamiter" || sprite === "keg" || sprite === "miner") {
    // A beard, and sticks of dynamite across the chest.
    oval(pen, 0, -0.42, 0.28, 0.24, "#8b5a34");
    for (const left of [-0.14, -0.04, 0.06]) box(pen, left, -0.24, 0.08, 0.2, "#c9302c");
  }
  if (sprite === "shotgun") {
    // Pete has a grey beard and a belt full of shells.
    oval(pen, 0, -0.4, 0.3, 0.28, "#d8d2c6");
    box(pen, -0.18, -0.13, 0.36, 0.07, INK);
    for (const left of [-0.14, -0.05, 0.04, 0.12]) box(pen, left, -0.12, 0.04, 0.05, "#d8472f");
  }
  if (sprite === "miner") {
    // The lamp on his helmet.
    circle(pen, 0, -0.74, 0.1, INK);
    circle(pen, 0, -0.74, 0.065, "#fff6c9");
  }
  if (sprite === "nitro") {
    // Goggles protect his eyes.
    for (const x of [-0.07, 0.07]) {
      circle(pen, x, -0.52, 0.075, INK);
      circle(pen, x, -0.52, 0.045, "#8df0c0");
    }
  }
}

function drawBarrel(pen: Pen, x: number, y: number, isBurning: boolean) {
  if (isBurning) drawFlame(pen, x, y - 0.36, 0.3);
  oval(pen, x, y - 0.18, 0.38, 0.46, INK);
  oval(pen, x, y - 0.18, 0.3, 0.38, isBurning ? "#4a4440" : "#8a5a36");
  box(pen, x - 0.17, y - 0.29, 0.34, 0.04, INK);
  box(pen, x - 0.17, y - 0.11, 0.34, 0.04, INK);
}

function drawBottle(pen: Pen, x: number, y: number, color: string) {
  box(pen, x - 0.045, y - 0.2, 0.09, 0.16, INK);
  circle(pen, x, y, 0.12, INK);
  circle(pen, x, y, 0.08, color);
}

export function drawFlame(pen: Pen, x: number, y: number, size: number) {
  for (const [part, color] of [[1, "#d9481f"], [0.6, "#ffb52e"]] as const) {
    const s = size * part;
    pen.beginPath();
    pen.moveTo(x, y - s * 1.25);
    pen.quadraticCurveTo(x + s * 0.75, y - s * 0.3, x, y);
    pen.quadraticCurveTo(x - s * 0.75, y - s * 0.3, x, y - s * 1.25);
    pen.fillStyle = color;
    pen.fill();
  }
}

/** Burning ground. The strength goes down to 0 when the fire goes out. */
export function drawFire(pen: Pen, { x, y }: Point, radius: number, now: number, strength: number) {
  pen.globalAlpha = strength;
  circle(pen, x, y, radius, "rgb(70 30 10 / 35%)");
  for (let i = 0; i < 9; i++) {
    // Spread evenly over the area, each flame with its own rhythm.
    const angle = i * 2.4;
    const distance = radius * 0.9 * Math.sqrt((i + 0.5) / 9);
    const size = 0.3 + 0.08 * Math.sin(now * 0.25 + i * 1.7);
    drawFlame(pen, x + Math.cos(angle) * distance, y + Math.sin(angle) * distance + 0.12, size);
  }
  pen.globalAlpha = 1;
}

/** The level of a tower: one to three sheriff's stars in front of it. */
function drawStars(pen: Pen, x: number, y: number, level: number) {
  pen.lineJoin = "round";
  for (let star = 0; star < level; star++) {
    const middle = x + (star - (level - 1) / 2) * 0.32;
    pen.beginPath();
    for (let i = 0; i < 10; i++) {
      const radius = i % 2 === 0 ? 0.17 : 0.08;
      const angle = i * TAU / 10 - TAU / 4;
      pen.lineTo(middle + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
    }
    pen.closePath();
    pen.lineWidth = 0.09;
    pen.strokeStyle = INK;
    pen.stroke();
    pen.fillStyle = "#ffd75e";
    pen.fill();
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

type BanditSprite = BanditType["look"]["sprite"];
type BaseSprite = "bandit" | "rider" | "brute" | "armoured" | "doctor" | "stagecoach" | "leader";

/** Wanted bosses are larger figures of an ordinary kind, with something of their own. */
const BOSSES: Partial<Record<BanditSprite, { base: BaseSprite; scale: number; top?: number }>> = {
  dan: { base: "bandit", scale: 1.8 },
  kate: { base: "rider", scale: 1.45 },
  mule: { base: "brute", scale: 1.6, top: 0.35 },
  jack: { base: "rider", scale: 1.45 },
  ike: { base: "armoured", scale: 1.75, top: 0.3 },
  sal: { base: "stagecoach", scale: 1.3, top: 0.65 },
  rattlesnake: { base: "doctor", scale: 1.7 },
  quinn: { base: "bandit", scale: 1.45 },
  slab: { base: "brute", scale: 1.25 },
};
const figureOf = (sprite: BanditSprite) =>
  BOSSES[sprite] ?? { base: sprite as BaseSprite, scale: 1, top: 0 };

const PORTRAIT_SIZES: Record<BaseSprite, number> = {
  bandit: 1.35,
  rider: 1.65,
  brute: 1.6,
  armoured: 1.35,
  doctor: 1.35,
  stagecoach: 2.5,
  leader: 2.1,
};

/** How far above its position the health bar of a bandit is. */
export function healthHeight(sprite: BanditSprite): number {
  const { base, scale, top = 0 } = figureOf(sprite);
  // The feet are 0.3 below the position.
  return (HEALTH_HEIGHTS[base] + 0.3) * scale - 0.3 + top;
}

const HEALTH_HEIGHTS: Record<BaseSprite, number> = {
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
  { look: { sprite, color } }: Pick<BanditType, "look">,
  distance: number,
  facesLeft: boolean,
) {
  const { base, scale } = figureOf(sprite);
  // Longer legs take fewer steps.
  const swing = Math.sin(distance * (base === "rider" ? 6 : 9) / scale);
  pen.save();
  pen.translate(x, y + 0.3);
  if (facesLeft) pen.scale(-1, 1);
  pen.scale(scale, scale);
  if (base === "stagecoach") {
    drawCoach(pen, color, distance);
    if (sprite === "sal") drawSal(pen);
  } else if (base === "rider") {
    drawHorse(pen, swing);
    pen.translate(-0.05, -0.34 - Math.abs(swing) * 0.05);
    pen.scale(0.85, 0.85);
    if (sprite === "jack") drawCape(pen, swing);
    drawPerson(pen, color, sprite === "kate" ? "#f4efe4" : "#26222b");
    if (sprite === "jack") drawSkull(pen);
    else drawScarf(pen);
    if (sprite === "kate") drawBraid(pen);
  } else {
    if (base === "brute") pen.scale(1.4, 1.4);
    if (base === "leader") pen.scale(1.95, 1.95);
    drawWalker(pen, base, color, swing);
    if (sprite === "dan") drawEyePatch(pen);
    if (sprite === "mule") drawMuleEars(pen);
    if (sprite === "ike") drawSpikes(pen);
    if (sprite === "rattlesnake") drawSnake(pen);
    if (sprite === "quinn") drawPistols(pen);
    if (sprite === "slab") drawLog(pen);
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

/** Dusty Dan: an eye patch and a pale, torn scarf over his shoulders. */
function drawEyePatch(pen: Pen) {
  box(pen, -0.16, -0.575, 0.32, 0.03, INK);
  circle(pen, 0.07, -0.55, 0.055, INK);
  box(pen, -0.2, -0.33, 0.4, 0.08, "#e7d3a6");
  box(pen, 0.08, -0.28, 0.08, 0.2, "#e7d3a6");
}

/** Quickdraw Quinn: a white hat band and a pistol in each hand. */
function drawPistols(pen: Pen) {
  box(pen, -0.17, -0.74, 0.34, 0.06, "#f4efe4");
  for (const side of [-1, 1]) {
    box(pen, side * 0.3 - 0.11, -0.3, 0.22, 0.09, INK);
    box(pen, side * 0.3 - 0.09, -0.285, 0.18, 0.045, "#e8edf0");
    box(pen, side * 0.25 - 0.035, -0.25, 0.07, 0.12, INK);
  }
}

/** Slab Sawyer: a whole log across his shoulders, and a red beard. */
function drawLog(pen: Pen) {
  oval(pen, 0, -0.41, 0.26, 0.2, "#a5482a");
  box(pen, -0.46, -0.36, 0.92, 0.16, INK);
  box(pen, -0.43, -0.335, 0.86, 0.11, "#a9774a");
  box(pen, -0.3, -0.3, 0.34, 0.02, "#7c5230");
  oval(pen, 0.43, -0.28, 0.12, 0.17, INK);
  oval(pen, 0.43, -0.28, 0.08, 0.12, "#e8c896");
}

/** Coyote Kate: a long red braid. */
function drawBraid(pen: Pen) {
  for (const [i, y] of [-0.44, -0.34, -0.24, -0.14].entries()) {
    circle(pen, -0.17 - i * 0.03, y, 0.07, INK);
    circle(pen, -0.17 - i * 0.03, y, 0.045, "#d8562f");
  }
}

/** Big Mule: a beard, and the ears of a mule on his hat. */
function drawMuleEars(pen: Pen) {
  oval(pen, 0, -0.4, 0.28, 0.24, "#6b4428");
  for (const side of [-1, 1]) {
    oval(pen, side * 0.12, -0.87, 0.13, 0.36, INK);
    oval(pen, side * 0.12, -0.87, 0.06, 0.26, "#d9a48a");
  }
}

/** Midnight Jack: a cape that flies behind him, and a skull for a face. */
function drawCape(pen: Pen, swing: number) {
  pen.beginPath();
  pen.moveTo(0.05, -0.42);
  pen.lineTo(-0.62, -0.3 + swing * 0.06);
  pen.lineTo(-0.55, 0.02 + swing * 0.06);
  pen.lineTo(0.05, 0.02);
  pen.fillStyle = "#5a3f8f";
  pen.fill();
  pen.lineWidth = 0.05;
  pen.strokeStyle = INK;
  pen.stroke();
}

function drawSkull(pen: Pen) {
  circle(pen, 0, -0.52, 0.15, "#f4efe4");
  for (const x of [-0.06, 0.06]) circle(pen, x, -0.53, 0.04, INK);
  for (const x of [-0.05, 0, 0.05]) box(pen, x - 0.01, -0.44, 0.02, 0.06, INK);
}

/** Iron Ike: three spikes on his bucket and a rivet on each shoulder. */
function drawSpikes(pen: Pen) {
  for (const x of [-0.14, 0, 0.14]) {
    pen.beginPath();
    pen.moveTo(x - 0.07, -0.85);
    pen.lineTo(x, -1.05);
    pen.lineTo(x + 0.07, -0.85);
    pen.closePath();
    pen.fillStyle = "#e0b04a";
    pen.fill();
    pen.lineWidth = 0.04;
    pen.strokeStyle = INK;
    pen.stroke();
  }
  for (const x of [-0.22, 0.22]) circle(pen, x, -0.3, 0.06, "#e0b04a");
}

/** Stagecoach Sal: she stands on the roof, with a flag. */
function drawSal(pen: Pen) {
  box(pen, -0.62, -1.62, 0.05, 0.64, INK);
  box(pen, -0.94, -1.6, 0.34, 0.24, INK);
  box(pen, -0.91, -1.57, 0.28, 0.18, "#c23b2e");
  pen.save();
  pen.translate(-0.1, -1);
  pen.scale(0.8, 0.8);
  drawPerson(pen, "#2f6f73", "#f0d79c");
  drawScarf(pen);
  pen.restore();
}

/** Doc Rattlesnake: his snake winds around the hat. */
function drawSnake(pen: Pen) {
  pen.lineCap = "round";
  pen.lineJoin = "round";
  for (const [width, color] of [[0.13, INK], [0.07, "#b9d047"]] as const) {
    pen.beginPath();
    pen.moveTo(-0.2, -0.72);
    pen.lineTo(0.19, -0.8);
    pen.lineTo(-0.19, -0.9);
    pen.lineTo(0.3, -1.0);
    pen.lineWidth = width;
    pen.strokeStyle = color;
    pen.stroke();
  }
  circle(pen, 0.3, -1.02, 0.025, INK);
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

export function drawHorse(pen: Pen, swing: number) {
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
