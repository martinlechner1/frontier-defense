/** The party after a won run: fireworks over the town, the gunmen of the last battle and their prisoner. */

import type { BanditType, Content, TowerType } from "../sim/content.ts";
import type { Tower } from "../sim/round.ts";
import {
  box,
  circle,
  drawBandit,
  drawPortrait,
  drawTower,
  INK,
  oval,
  type Pen,
  TAU,
} from "./figures.ts";
import { drawBank } from "./render.ts";

export interface Celebration {
  /** More stars, more fireworks. */
  start(towers: readonly Tower[], stars: number): void;
  stop(): void;
}

const COLORS = ["#ffd75e", "#ff7a59", "#8fd3ff", "#c3f08a", "#ff9ed2", "#fff6e0"];
const SPARKS = 34;
const COINS = 36;
const BURST_SECONDS = 1.9;
/** More would not fit next to each other on a phone. */
const MOST_GUNMEN = 6;

/** Always the same number between 0 and 1 for the same input, so that every frame fits to the last one. */
function chance(...inputs: number[]): number {
  const mixed = Math.sin(inputs.reduce((sum, n, i) => sum + n * (12.9898 + i * 65.233), 1)) *
    43758.5453;
  return mixed - Math.floor(mixed);
}

export function createCelebration(canvas: HTMLCanvasElement, content: Content): Celebration {
  const pen = canvas.getContext("2d")!;
  const leader = content.bandits.find((type) => type.boss)!;
  let running = 0;

  function drawFrame(seconds: number, gunmen: Gunman[], stars: number) {
    const density = Math.min(devicePixelRatio, 2);
    const [width, height] = [canvas.clientWidth, canvas.clientHeight];
    if (canvas.width !== Math.round(width * density)) canvas.width = Math.round(width * density);
    if (canvas.height !== Math.round(height * density)) {
      canvas.height = Math.round(height * density);
    }
    // The unit of the figures, so that all of them fit next to each other.
    const unit = Math.min(width / 8, height / 7.5);
    pen.setTransform(density * unit, 0, 0, density * unit, 0, 0);
    const [w, h] = [width / unit, height / unit];
    drawNight(pen, w, h);
    drawFireworks(pen, w, h, seconds, stars);
    drawGround(pen, w, h);
    drawParty(pen, w, h, seconds, gunmen, leader);
    drawCoins(pen, w, h, seconds);
  }

  return {
    start(towers, stars) {
      const gunmen = bestOf(towers);
      canvas.hidden = false;
      const run = ++running;
      const begin = performance.now();
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const still = () => run === running && drawFrame(1.2, gunmen, stars);
        still();
        addEventListener("resize", still);
        return;
      }
      const frame = (now: number) => {
        if (run !== running) return;
        drawFrame(Math.max(0, now - begin) / 1000, gunmen, stars);
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    },
    stop() {
      running++;
      canvas.hidden = true;
    },
  };
}

interface Gunman {
  type: TowerType;
  level: number;
}

/** One of each type, the best trained first. */
function bestOf(towers: readonly Tower[]): Gunman[] {
  const sorted = [...towers].sort((a, b) => b.paid - a.paid);
  return sorted.filter(({ type }, i) => sorted.findIndex((other) => other.type === type) === i)
    .slice(0, MOST_GUNMEN);
}

function drawNight(pen: Pen, w: number, h: number) {
  const sky = pen.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#141b3c");
  sky.addColorStop(0.6, "#4b2f5c");
  sky.addColorStop(1, "#d9734a");
  pen.fillStyle = sky;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) {
    const size = 0.015 + chance(i, 3) * 0.025;
    circle(pen, chance(i, 1) * w, chance(i, 2) * h * 0.6, size, "rgb(255 246 224 / 70%)");
  }
}

function drawFireworks(pen: Pen, w: number, h: number, seconds: number, stars: number) {
  const pause = 1.1 / (stars + 1);
  const newest = Math.floor(seconds / pause);
  pen.save();
  pen.globalCompositeOperation = "lighter";
  pen.lineCap = "round";
  for (let i = Math.max(0, newest - Math.ceil(BURST_SECONDS / pause)); i <= newest; i++) {
    const age = (seconds - i * pause) / BURST_SECONDS;
    if (age >= 1) continue;
    const x = (0.08 + chance(i, 7) * 0.84) * w;
    const y = (0.06 + chance(i, 8) * 0.36) * h;
    const color = COLORS[Math.floor(chance(i, 9) * COLORS.length)]!;
    const size = 1.1 + chance(i, 10) * 1.1;
    // Fast at first, and then the sparks sink and fade.
    const reach = size * (1 - (1 - age) ** 3);
    // Each spark draws a tail that becomes shorter towards the end.
    const tail = Math.max(0, age - 0.13);
    const behind = size * (1 - (1 - tail) ** 3);
    pen.globalAlpha = (1 - age) ** 0.8;
    pen.strokeStyle = color;
    pen.lineWidth = 0.075 * (1.2 - age);
    pen.beginPath();
    for (let spark = 0; spark < SPARKS; spark++) {
      const angle = spark * TAU / SPARKS;
      const far = spark % 2 === 0 ? 1 : 0.6;
      const [dx, dy] = [Math.cos(angle) * far, Math.sin(angle) * far];
      pen.moveTo(x + dx * behind, y + dy * behind + tail ** 2 * 0.7);
      pen.lineTo(x + dx * reach, y + dy * reach + age ** 2 * 0.7);
    }
    pen.stroke();
    if (age < 0.25) {
      pen.globalAlpha = 0.3 * (1 - age * 4);
      circle(pen, x, y, size * 0.35, color);
      circle(pen, x, y, size * 0.18, color);
    }
  }
  pen.restore();
}

/** Where people stand, seen from the top. */
const groundAt = (h: number) => h - 1.75;

function drawGround(pen: Pen, w: number, h: number) {
  const ground = groundAt(h);
  // The town far behind, and the bank that was at stake.
  for (let i = 0; i * 1.15 < w; i++) {
    const height = 0.7 + chance(i, 21) * 0.9;
    const x = i * 1.15 + chance(i, 22) * 0.2;
    box(pen, x, ground - height, 1.05, height, "#35223f");
    if (chance(i, 23) > 0.35) box(pen, x + 0.36, ground - height + 0.28, 0.22, 0.26, "#ffce6b");
  }
  box(pen, 0, ground - 0.05, w, h, INK);
  box(pen, 0, ground, w, h, "#8a5a36");
  box(pen, 0, ground, w, 0.12, "#a8733f");
}

function drawParty(
  pen: Pen,
  w: number,
  h: number,
  seconds: number,
  gunmen: Gunman[],
  leader: BanditType,
) {
  const row = groundAt(h) + 0.65;
  drawBank(pen, { x: w - 1.65, y: row - 0.2 });
  // The dialog covers the middle of a wide screen, so the party is at both sides there.
  const places = w > h
    ? gunmen.map((_, i) => i % 2 === 0 ? 2.4 + i * 0.4 : w - 2 - i * 0.4)
    : gunmen.map((_, i) => 2.2 + (i + 0.5) * (w - 4) / gunmen.length);
  gunmen.forEach(({ type, level }, i) => {
    const jump = Math.abs(Math.sin(seconds * 4.2 + i * 1.3)) * 0.42;
    const at = { x: places[i]!, y: row + (i % 2) * 0.35 };
    oval(pen, at.x, at.y + 0.26, 0.6, 0.18, "rgb(40 15 5 / 40%)");
    // They fire into the air.
    drawTower(
      pen,
      { x: at.x, y: at.y - jump },
      type,
      -TAU / 4 + Math.sin(seconds * 3 + i) * 0.35,
      level,
    );
  });
  drawCage(pen, 0.95, row + 0.2, leader);
}

function drawCage(pen: Pen, x: number, y: number, prisoner: BanditType) {
  box(pen, x - 0.75, y - 1.6, 1.5, 1.7, "#241722");
  drawBandit(pen, { x, y: y - 0.25 }, prisoner, 0, false);
  for (let i = 0; i <= 5; i++) box(pen, x - 0.72 + i * 0.268, y - 1.6, 0.09, 1.7, "#9aa2ab");
  for (const bar of [y - 1.68, y + 0.02]) {
    box(pen, x - 0.84, bar, 1.68, 0.18, INK);
    box(pen, x - 0.8, bar + 0.04, 1.6, 0.1, "#c3c9cf");
  }
}

/** Gold coins that turn while they fall. */
function drawCoins(pen: Pen, w: number, h: number, seconds: number) {
  for (let i = 0; i < COINS; i++) {
    const speed = 1.1 + chance(i, 31) * 1.3;
    const fallen = (seconds - chance(i, 32) * 4) * speed;
    if (fallen < 0) continue;
    const round = Math.floor(fallen / (h + 1));
    const x = chance(i, round, 33) * w + Math.sin(seconds * 1.5 + i) * 0.15;
    const y = fallen % (h + 1) - 0.5;
    const width = 0.05 + Math.abs(Math.cos(seconds * 3 + i * 2)) * 0.2;
    oval(pen, x, y, width + 0.06, 0.31, INK);
    oval(pen, x, y, width, 0.25, i % 3 === 0 ? "#ffe08a" : "#f2b632");
  }
}

/** A wanted poster that is no longer needed. */
export function drawCaught(canvas: HTMLCanvasElement, boss: BanditType) {
  drawPortrait(canvas, boss);
  const pen = canvas.getContext("2d")!;
  const size = canvas.width;
  // In hundredths, as browsers cannot draw letters smaller than a pixel well.
  const unit = size / 100;
  pen.setTransform(unit, 0, 0, unit, size / 2, size * 0.72);
  pen.rotate(-0.22);
  box(pen, -56, -13, 112, 26, "#a03320");
  pen.fillStyle = "#fff6e0";
  pen.font = "bold 20px Georgia, serif";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillText("CAUGHT", 0, 1);
}
