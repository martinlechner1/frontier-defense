/** Draws the round on the canvas. Reads the state and never changes it. */

import type { BanditType, Content, Spot, TowerType } from "../sim/content.ts";
import { type GameEvent, type Round, STEPS_PER_SECOND } from "../sim/round.ts";
import { createTrail, type Point, positionAt } from "../sim/trail.ts";

export interface View {
  round: Round;
  /** How much of the next step has already passed, from 0 to 1. */
  partOfStep: number;
  selectedSpot: string | undefined;
  /** The tower type chosen for the selected spot, if it is empty. */
  chosenTower: string | undefined;
}

export interface Renderer {
  /** Remembers what happened, to show it as an effect. */
  show(events: GameEvent[], round: Round): void;
  draw(view: View): void;
  /** Returns the building spot at a point of the page, if there is one. */
  spotAt(clientX: number, clientY: number): string | undefined;
  /** Forgets all effects, for a new round. */
  reset(): void;
}

/** More pixels cost time and are hardly visible. */
const MAX_PIXEL_RATIO = 2;
const INK = "#2b1a10";
const TAU = Math.PI * 2;

type Pen = CanvasRenderingContext2D;
type Effect =
  | { kind: "bullet"; from: Point; to: Point; start: number; duration: number }
  | { kind: "text"; at: Point; text: string; color: string; start: number; duration: number };

export function createRenderer(canvas: HTMLCanvasElement, content: Content): Renderer {
  const pen = canvas.getContext("2d")!;
  const background = document.createElement("canvas");
  const { map } = content;
  const trail = createTrail(map.trail);
  const bank = trail.points.at(-1)!;
  /** Where each tower last aimed, by spot. */
  const aims = new Map<string, number>();
  let effects: Effect[] = [];
  let scale = 1;

  new ResizeObserver(resize).observe(canvas);
  resize();

  function resize() {
    const ratio = Math.min(devicePixelRatio, MAX_PIXEL_RATIO);
    const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
    const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
    for (const target of [canvas, background]) {
      target.width = width;
      target.height = height;
    }
    scale = width / map.width;
    const backgroundPen = background.getContext("2d")!;
    backgroundPen.setTransform(scale, 0, 0, scale, 0, 0);
    drawBackground(backgroundPen, content, trail.points);
  }

  function drawEffect(effect: Effect, now: number) {
    const part = Math.min(1, (now - effect.start) / effect.duration);
    if (effect.kind === "bullet") {
      const { from, to } = effect;
      circle(pen, from.x + (to.x - from.x) * part, from.y + (to.y - from.y) * part, 0.07, INK);
      return;
    }
    pen.globalAlpha = 1 - part * part;
    pen.font = "bold 0.42px Georgia, serif";
    pen.textAlign = "center";
    pen.lineWidth = 0.09;
    pen.strokeStyle = INK;
    pen.strokeText(effect.text, effect.at.x, effect.at.y - 0.5 - part * 0.6);
    pen.fillStyle = effect.color;
    pen.fillText(effect.text, effect.at.x, effect.at.y - 0.5 - part * 0.6);
    pen.globalAlpha = 1;
  }

  function drawRange(spot: Spot, type: TowerType) {
    circle(pen, spot.x, spot.y, type.range, "rgb(255 255 255 / 16%)");
    pen.strokeStyle = "rgb(255 255 255 / 75%)";
    pen.lineWidth = 0.05;
    pen.stroke();
  }

  return {
    show(events, round) {
      const start = round.step;
      for (const event of events) {
        if (event.kind === "shotFired") {
          const { spot, target } = event;
          aims.set(spot.id, Math.atan2(target.y - spot.y, target.x - spot.x));
          const duration = Math.max(1, event.flightTime * STEPS_PER_SECOND);
          effects.push({ kind: "bullet", from: spot, to: target, start, duration });
        } else if (event.kind === "banditDefeated") {
          const text = `+$${event.bounty}`;
          const at = event.position;
          effects.push({ kind: "text", at, text, color: "#ffe08a", start, duration: 50 });
        } else if (event.kind === "goldStolen") {
          const at = { x: bank.x, y: bank.y - 0.9 };
          const text = `-$${event.amount}`;
          effects.push({ kind: "text", at, text, color: "#ff8b70", start, duration: 70 });
        }
      }
    },

    draw({ round, partOfStep, selectedSpot, chosenTower }) {
      const now = round.step + partOfStep;
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.drawImage(background, 0, 0);
      pen.setTransform(scale, 0, 0, scale, 0, 0);

      const selected = map.spots.find((spot) => spot.id === selectedSpot);
      if (selected) {
        const type = round.towers.find((tower) => tower.spot === selected)?.type ??
          content.towers.find((tower) => tower.id === chosenTower);
        if (type) drawRange(selected, type);
      }
      for (const spot of map.spots) {
        const isFree = !round.towers.some((tower) => tower.spot === spot);
        drawSpot(pen, spot, isFree, spot === selected);
      }
      for (const { spot, type } of round.towers) {
        drawTower(pen, spot, type, aims.get(spot.id) ?? Math.PI / 2);
      }
      const walking = round.bandits.map((bandit) => {
        // Between two steps, the bandit is drawn where it is on its way to the next one.
        const ahead = round.phase === "wave"
          ? bandit.type.speed / STEPS_PER_SECOND * partOfStep
          : 0;
        const distance = bandit.distance + ahead;
        return { bandit, distance, at: positionAt(trail, distance) };
      });
      // Whoever is further down the screen stands in front.
      walking.sort((a, b) => a.at.y - b.at.y);
      for (const { bandit, distance, at } of walking) {
        const next = positionAt(trail, distance + 0.1);
        drawBandit(pen, at, bandit.type, distance, next.x < at.x);
      }
      for (const { bandit, at } of walking) {
        if (bandit.health < bandit.type.health) {
          drawHealth(pen, at, bandit.health / bandit.type.health);
        }
      }
      effects = effects.filter((effect) => now < effect.start + effect.duration);
      for (const effect of effects) drawEffect(effect, now);
    },

    spotAt(clientX, clientY) {
      const box = canvas.getBoundingClientRect();
      const x = (clientX - box.left) / box.width * map.width;
      const y = (clientY - box.top) / box.height * map.height;
      const distance = (spot: Spot) => Math.hypot(spot.x - x, spot.y - y);
      const nearest = map.spots.reduce((a, b) => distance(a) <= distance(b) ? a : b);
      return distance(nearest) <= 0.75 ? nearest.id : undefined;
    },

    reset() {
      effects = [];
      aims.clear();
    },
  };
}

function circle(pen: Pen, x: number, y: number, radius: number, color: string) {
  pen.beginPath();
  pen.arc(x, y, radius, 0, TAU);
  pen.fillStyle = color;
  pen.fill();
}

function oval(pen: Pen, x: number, y: number, width: number, height: number, color: string) {
  pen.beginPath();
  pen.ellipse(x, y, width / 2, height / 2, 0, 0, TAU);
  pen.fillStyle = color;
  pen.fill();
}

function box(pen: Pen, x: number, y: number, width: number, height: number, color: string) {
  pen.fillStyle = color;
  pen.fillRect(x, y, width, height);
}

/** The same sequence of numbers from 0 to 1 every time, so that the scenery never changes. */
function fixedNumbers(seed: number): () => number {
  let value = seed;
  return () => (value = value * 48271 % 2147483647) / 2147483647;
}

function drawBackground(pen: Pen, { map }: Content, trail: readonly Point[]) {
  box(pen, 0, 0, map.width, map.height, "#dca866");
  const next = fixedNumbers(7);
  for (let i = 0; i < 260; i++) {
    const size = 0.04 + next() * 0.1;
    const color = next() < 0.5 ? "#cf9a58" : "#e6b878";
    oval(pen, next() * map.width, next() * map.height, size * 2.4, size, color);
  }
  drawTrail(pen, trail);

  const bank = trail.at(-1)!;
  const line = createTrail(trail.map(({ x, y }) => [x, y]));
  const occupied: Point[] = [bank, { x: bank.x + 0.8, y: bank.y - 1 }, ...map.spots];
  for (let d = 0; d < line.length; d += 0.3) occupied.push(positionAt(line, d));
  for (let tries = 0, placed = 0; tries < 400 && placed < 16; tries++) {
    const at = { x: 0.4 + next() * (map.width - 0.8), y: 0.8 + next() * (map.height - 1.1) };
    if (occupied.some((other) => Math.hypot(other.x - at.x, other.y - at.y) < 1.15)) continue;
    occupied.push(at);
    if (placed++ % 3 === 2) drawRock(pen, at);
    else drawCactus(pen, at);
  }
  drawBank(pen, bank);
}

function drawTrail(pen: Pen, points: readonly Point[]) {
  pen.lineJoin = "round";
  pen.lineCap = "round";
  const line = (width: number, color: string, dash: number[] = []) => {
    pen.beginPath();
    for (const { x, y } of points) pen.lineTo(x, y);
    pen.lineWidth = width;
    pen.strokeStyle = color;
    pen.setLineDash(dash);
    pen.stroke();
    pen.setLineDash([]);
  };
  line(1.12, "#b97f45");
  line(0.98, "#c99257");
  line(0.5, "#bd8549", [0.02, 0.5]);
  line(0.42, "#c99257");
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

function drawBank(pen: Pen, door: Point) {
  const x = door.x + 0.1;
  const y = door.y + 0.45;
  oval(pen, x + 0.7, y, 1.8, 0.3, "rgb(60 30 10 / 30%)");
  box(pen, x, y - 1.5, 1.4, 1.5, INK);
  box(pen, x + 0.06, y - 1.44, 1.28, 1.4, "#a8693d");
  box(pen, x - 0.06, y - 2.0, 1.52, 0.62, INK);
  box(pen, x, y - 1.94, 1.4, 0.5, "#e8cf9a");
  pen.fillStyle = INK;
  pen.font = "bold 0.4px Georgia, serif";
  pen.textAlign = "center";
  pen.fillText("BANK", x + 0.7, y - 1.55);
  box(pen, x + 0.12, y - 0.85, 0.42, 0.85, INK);
  box(pen, x + 0.17, y - 0.8, 0.32, 0.8, "#5a3a26");
  box(pen, x + 0.75, y - 0.95, 0.46, 0.46, INK);
  box(pen, x + 0.8, y - 0.9, 0.36, 0.36, "#f2b632");
}

function drawSpot(pen: Pen, { x, y }: Spot, isFree: boolean, isSelected: boolean) {
  oval(pen, x, y + 0.3, 1.16, 0.62, "rgb(60 30 10 / 30%)");
  oval(pen, x, y + 0.24, 1.1, 0.58, isSelected ? "#f2b632" : INK);
  oval(pen, x, y + 0.22, 0.98, 0.48, "#8a5a36");
  if (!isFree) return;
  // A plus sign invites the player to build.
  box(pen, x - 0.17, y + 0.19, 0.34, 0.07, "#f3e3c3");
  box(pen, x - 0.035, y + 0.09, 0.07, 0.27, "#f3e3c3");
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

function drawTower(pen: Pen, { x, y }: Spot, { look }: TowerType, aim: number) {
  pen.save();
  pen.translate(x, y + 0.22);
  drawPerson(pen, look.color, "#d9b27a");
  pen.translate(0, -0.2);
  pen.rotate(aim);
  box(pen, 0.12, -0.06, 0.42, 0.12, INK);
  box(pen, 0.16, -0.025, 0.34, 0.05, "#aeb4bb");
  circle(pen, 0.14, 0, 0.08, "#e3b58c");
  pen.restore();
}

function drawBandit(
  pen: Pen,
  { x, y }: Point,
  { look }: BanditType,
  distance: number,
  facesLeft: boolean,
) {
  const swing = Math.sin(distance * 9);
  pen.save();
  pen.translate(x, y + 0.3);
  oval(pen, 0, 0.02, 0.5, 0.16, "rgb(60 30 10 / 35%)");
  if (facesLeft) pen.scale(-1, 1);
  box(pen, -0.13 + swing * 0.07, -0.1, 0.1, 0.12, INK);
  box(pen, 0.03 - swing * 0.07, -0.1, 0.1, 0.12, INK);
  pen.translate(0, -0.04 - Math.abs(swing) * 0.05);
  drawPerson(pen, look.color, "#26222b");
  // The scarf hides the lower half of the face.
  pen.beginPath();
  pen.moveTo(-0.15, -0.5);
  pen.lineTo(0.15, -0.5);
  pen.lineTo(0, -0.3);
  pen.fillStyle = "#c23b2e";
  pen.fill();
  pen.restore();
}

function drawHealth(pen: Pen, { x, y }: Point, share: number) {
  box(pen, x - 0.33, y - 0.72, 0.66, 0.13, INK);
  const color = share > 0.5 ? "#7cc04a" : share > 0.25 ? "#f2b632" : "#e0492f";
  box(pen, x - 0.3, y - 0.69, 0.6 * share, 0.07, color);
}
