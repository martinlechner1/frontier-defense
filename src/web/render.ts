/** Draws the round on the canvas. Reads the state and never changes it. */

import type { GameMap, Spot } from "../sim/content.ts";
import { type GameEvent, isSlowed, type Round, speedOf, STEPS_PER_SECOND } from "../sim/round.ts";
import { createTrail, type Point, positionAt, type Trail } from "../sim/trail.ts";
import {
  box,
  circle,
  drawBandit,
  drawCaught,
  drawDynamite,
  drawFire,
  drawRope,
  drawTower,
  healthHeight,
  INK,
  oval,
  type Pen,
} from "./figures.ts";

export interface View {
  round: Round;
  /** How much of the next step has already passed, from 0 to 1. */
  partOfStep: number;
  selectedSpot: string | undefined;
  /** The range that the chosen option would give the selected spot. */
  chosenRange: number | undefined;
}

export interface Renderer {
  /** Remembers what happened, to show it as an effect. */
  show(events: GameEvent[], round: Round): void;
  draw(view: View): void;
  /** Returns the building spot at a point of the page, if there is one. */
  spotAt(clientX: number, clientY: number): string | undefined;
  /** Whether a spot is currently shown in the upper half of the map. */
  isInUpperHalf(spot: string | undefined): boolean;
  /** Prepares a new battle. The canvas must be visible. */
  start(map: GameMap): void;
}

/** More pixels cost time and are hardly visible. */
const MAX_PIXEL_RATIO = 2;
const BANK_WIDTH = 1.4;
const SHOT_LOOKS = { damage: "bullet", blast: "dynamite", slow: "rope" } as const;

type Effect =
  | { kind: "bullet"; from: Point; to: Point; start: number; duration: number }
  | { kind: "dynamite"; from: Point; to: Point; start: number; duration: number }
  | { kind: "rope"; from: Point; to: Point; start: number; duration: number }
  | { kind: "healing"; at: Point; radius: number; start: number; duration: number }
  | { kind: "explosion"; at: Point; radius: number; start: number; duration: number }
  | {
    kind: "text";
    at: Point | "bank";
    text: string;
    color: string;
    start: number;
    duration: number;
  };

/**
 * Where everything is on the screen, in map units. On an upright screen, x and y are swapped, so that
 * the trail runs from top to bottom.
 */
interface Layout {
  width: number;
  height: number;
  place(point: Point): Point;
  trail: Trail;
  /** The lower left corner of the bank. */
  bank: Point;
}

function createLayout({ width, height, trail }: GameMap, isUpright: boolean): Layout {
  if (isUpright) {
    const placed = createTrail(trail.map(([x, y]) => [y, x]));
    const bank = { x: placed.points.at(-1)!.x - BANK_WIDTH / 2, y: width - 0.05 };
    const place = ({ x, y }: Point) => ({ x: y, y: x });
    return { width: height, height: width, place, trail: placed, bank };
  }
  const placed = createTrail(trail);
  const end = placed.points.at(-1)!;
  const bank = { x: end.x + 0.1, y: end.y + 0.45 };
  return { width, height, place: (point) => point, trail: placed, bank };
}

export function createRenderer(canvas: HTMLCanvasElement, firstMap: GameMap): Renderer {
  const pen = canvas.getContext("2d")!;
  const background = document.createElement("canvas");
  let map = firstMap;
  /** What each tower last aimed at, by spot. */
  const aims = new Map<string, Point>();
  let layout = createLayout(map, false);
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
    layout = createLayout(map, height > width);
    scale = width / layout.width;
    const backgroundPen = background.getContext("2d")!;
    backgroundPen.setTransform(scale, 0, 0, scale, 0, 0);
    drawBackground(backgroundPen, layout, map);
  }

  function drawEffect(effect: Effect, now: number) {
    const part = Math.min(1, (now - effect.start) / effect.duration);
    if (effect.kind === "healing") {
      const { x, y } = layout.place(effect.at);
      pen.globalAlpha = 1 - part;
      circle(pen, x, y, effect.radius * part, "rgb(90 210 110 / 30%)");
      pen.lineWidth = 0.07;
      pen.strokeStyle = "#3f9d52";
      pen.stroke();
      pen.globalAlpha = 1;
      return;
    }
    if (effect.kind === "explosion") {
      const { x, y } = layout.place(effect.at);
      const radius = effect.radius * (0.5 + 0.5 * Math.sqrt(part));
      pen.globalAlpha = 1 - part;
      circle(pen, x, y, radius, "#e8632c");
      circle(pen, x, y, radius * 0.7, "#f7a531");
      circle(pen, x, y, radius * 0.35, "#fff2c4");
      pen.globalAlpha = 1;
      return;
    }
    if (effect.kind !== "text") {
      const from = layout.place(effect.from);
      const to = layout.place(effect.to);
      const x = from.x + (to.x - from.x) * part;
      const y = from.y + (to.y - from.y) * part;
      if (effect.kind === "bullet") circle(pen, x, y, 0.07, INK);
      else if (effect.kind === "rope") drawRope(pen, from, { x, y });
      else drawDynamite(pen, x, y - Math.sin(part * Math.PI) * 0.9, part * 9);
      return;
    }
    const { x, y } = effect.at === "bank"
      ? { x: layout.bank.x + BANK_WIDTH / 2, y: layout.bank.y - 1.6 }
      : layout.place(effect.at);
    const top = y - 0.5 - part * 0.6;
    pen.globalAlpha = 1 - part * part;
    pen.font = "bold 0.42px Georgia, serif";
    pen.textAlign = "center";
    pen.lineWidth = 0.09;
    pen.strokeStyle = INK;
    pen.strokeText(effect.text, x, top);
    pen.fillStyle = effect.color;
    pen.fillText(effect.text, x, top);
    pen.globalAlpha = 1;
  }

  function drawRange({ x, y }: Point, range: number) {
    circle(pen, x, y, range, "rgb(255 255 255 / 16%)");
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
          aims.set(spot.id, target);
          const duration = Math.max(1, event.flightTime * STEPS_PER_SECOND);
          const kind = SHOT_LOOKS[event.effect];
          effects.push({ kind, from: spot, to: target, start, duration });
        } else if (event.kind === "exploded") {
          const { position: at, radius } = event;
          effects.push({ kind: "explosion", at, radius, start, duration: 22 });
        } else if (event.kind === "healed") {
          const { position: at, radius } = event;
          effects.push({ kind: "healing", at, radius, start, duration: 40 });
        } else if (event.kind === "banditDefeated") {
          const text = `+$${event.bounty}`;
          const at = event.position;
          effects.push({ kind: "text", at, text, color: "#ffe08a", start, duration: 50 });
        } else if (event.kind === "goldStolen") {
          const text = `-$${event.amount}`;
          effects.push({ kind: "text", at: "bank", text, color: "#ff8b70", start, duration: 70 });
        }
      }
    },

    draw({ round, partOfStep, selectedSpot, chosenRange }) {
      const now = round.step + partOfStep;
      const { place, trail } = layout;
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.drawImage(background, 0, 0);
      pen.setTransform(scale, 0, 0, scale, 0, 0);

      const selected = map.spots.find((spot) => spot.id === selectedSpot);
      if (selected) {
        const tower = round.towers.find((tower) => tower.spot === selected);
        if (tower) drawRange(place(selected), tower.stats.range);
        if (chosenRange) drawRange(place(selected), chosenRange);
      }
      for (const { at, radius, endsAt } of round.fires) {
        drawFire(pen, place(at), radius, now, Math.min(1, (endsAt - now) / 30));
      }
      for (const spot of map.spots) {
        const isFree = !round.towers.some((tower) => tower.spot === spot);
        drawSpot(pen, place(spot), isFree, spot === selected);
      }
      for (const tower of round.towers) {
        const { spot, type } = tower;
        const at = place(spot);
        const target = aims.get(spot.id);
        const aim = target ? place(target) : { x: at.x, y: at.y + 1 };
        drawTower(pen, at, type, Math.atan2(aim.y - at.y, aim.x - at.x), tower.level);
      }
      const walking = round.bandits.map((bandit) => {
        // Between two steps, the bandit is drawn where it is on its way to the next one.
        const ahead = round.phase === "wave" ? speedOf(round, bandit) * partOfStep : 0;
        const distance = bandit.distance + ahead;
        return { bandit, distance, at: positionAt(trail, distance) };
      });
      // Whoever is further down the screen stands in front.
      walking.sort((a, b) => a.at.y - b.at.y);
      for (const { bandit, distance, at } of walking) {
        const next = positionAt(trail, distance + 0.1);
        drawBandit(pen, at, bandit.type, distance, next.x < at.x);
        if (isSlowed(round, bandit)) drawCaught(pen, at);
      }
      for (const { bandit, at } of walking) {
        if (bandit.health < bandit.maxHealth || bandit.type.boss) {
          // Stays on the map, even if a tall boss does not fit.
          const top = Math.max(0.08, at.y - healthHeight(bandit.type.look.sprite));
          drawHealth(pen, at.x, top, bandit.health / bandit.maxHealth);
        }
      }
      effects = effects.filter((effect) => now < effect.start + effect.duration);
      for (const effect of effects) drawEffect(effect, now);
    },

    spotAt(clientX, clientY) {
      const box = canvas.getBoundingClientRect();
      const x = (clientX - box.left) / box.width * layout.width;
      const y = (clientY - box.top) / box.height * layout.height;
      const distance = (spot: Spot) => {
        const at = layout.place(spot);
        return Math.hypot(at.x - x, at.y - y);
      };
      const nearest = map.spots.reduce((a, b) => distance(a) <= distance(b) ? a : b);
      return distance(nearest) <= 0.75 ? nearest.id : undefined;
    },

    isInUpperHalf(id) {
      const spot = map.spots.find((s) => s.id === id);
      return spot !== undefined && layout.place(spot).y < layout.height / 2;
    },

    start(nextMap) {
      map = nextMap;
      effects = [];
      aims.clear();
      resize();
    },
  };
}

/** The same sequence of numbers from 0 to 1 every time, so that the scenery never changes. */
function fixedNumbers(seed: number): () => number {
  let value = seed;
  return () => (value = value * 48271 % 2147483647) / 2147483647;
}

function drawBackground(pen: Pen, layout: Layout, { look, spots }: GameMap) {
  const { width, height, trail, bank, place } = layout;
  box(pen, 0, 0, width, height, look.ground);
  const next = fixedNumbers(7);
  for (let i = 0; i < 260; i++) {
    const size = 0.04 + next() * 0.1;
    const color = next() < 0.5 ? "rgb(80 35 5 / 11%)" : "rgb(255 240 200 / 22%)";
    oval(pen, next() * width, next() * height, size * 2.4, size, color);
  }
  drawTrail(pen, trail.points, look.trail);

  const middle = bank.x + BANK_WIDTH / 2;
  const occupied = [{ x: middle, y: bank.y }, { x: middle, y: bank.y - 1.4 }, ...spots.map(place)];
  for (let d = 0; d < trail.length; d += 0.3) occupied.push(positionAt(trail, d));
  const things = SCENERY[look.scenery];
  for (let tries = 0, placed = 0; tries < 400 && placed < 16; tries++) {
    const at = { x: 0.4 + next() * (width - 0.8), y: 0.8 + next() * (height - 1.1) };
    if (occupied.some((other) => Math.hypot(other.x - at.x, other.y - at.y) < 1.15)) continue;
    occupied.push(at);
    things[placed++ % things.length]!(pen, at);
  }
  drawBank(pen, bank);
}

/** What stands around on each kind of map. */
const SCENERY: Record<GameMap["look"]["scenery"], ((pen: Pen, at: Point) => void)[]> = {
  prairie: [drawCactus, drawCactus, drawRock],
  railway: [drawCrate, drawCactus, drawRails, drawCrate],
  mine: [drawRock, drawCart, drawCrate],
  canyon: [drawButte, drawRock, drawCactus],
};

function drawTrail(pen: Pen, points: readonly Point[], color: string) {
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
  line(1.12, color);
  line(1.12, "rgb(80 35 5 / 24%)");
  line(0.98, color);
  line(0.5, "rgb(80 35 5 / 14%)", [0.02, 0.5]);
  line(0.42, color);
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

function drawBank(pen: Pen, { x, y }: Point) {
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

function drawSpot(pen: Pen, { x, y }: Point, isFree: boolean, isSelected: boolean) {
  oval(pen, x, y + 0.3, 1.16, 0.62, "rgb(60 30 10 / 30%)");
  oval(pen, x, y + 0.24, 1.1, 0.58, isSelected ? "#f2b632" : INK);
  oval(pen, x, y + 0.22, 0.98, 0.48, "#8a5a36");
  if (!isFree) return;
  // A plus sign invites the player to build.
  box(pen, x - 0.17, y + 0.19, 0.34, 0.07, "#f3e3c3");
  box(pen, x - 0.035, y + 0.09, 0.07, 0.27, "#f3e3c3");
}

function drawHealth(pen: Pen, x: number, y: number, share: number) {
  box(pen, x - 0.33, y, 0.66, 0.13, INK);
  const color = share > 0.5 ? "#7cc04a" : share > 0.25 ? "#f2b632" : "#e0492f";
  box(pen, x - 0.3, y + 0.03, 0.6 * share, 0.07, color);
}
