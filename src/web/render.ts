/** Draws the round on the canvas. Reads the state and never changes it. */

import type { GameMap, Spot } from "../sim/content.ts";
import {
  bossTrail,
  type GameEvent,
  isSlowed,
  type Round,
  speedOf,
  STEPS_PER_SECOND,
} from "../sim/round.ts";
import { drawRiver, drawSignpost, fixedNumbers, isFree, scatter } from "./scenery.ts";
import { type Point, positionAt, type Trail, trailsOf } from "../sim/trail.ts";
import {
  box,
  type BuffLook,
  circle,
  drawBadge,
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
import type { Rect } from "./bubble.ts";
import type { MapTarget } from "./guide.ts";
import { lookOf } from "./rewards.ts";

export interface View {
  round: Round;
  /** How much of the next step has already passed, from 0 to 1. */
  partOfStep: number;
  selectedSpot: string | undefined;
  /** The range that the chosen option would give the selected spot. */
  chosenRange: number | undefined;
  /** Shows where the outlaws ride, with arrows that move along with these seconds. */
  way?: number | undefined;
}

export interface Renderer {
  /** Remembers what happened, to show it as an effect. */
  show(events: GameEvent[], round: Round): void;
  draw(view: View): void;
  /** Returns the building spot at a point of the page, if there is one. */
  spotAt(clientX: number, clientY: number): string | undefined;
  /** Whether a spot is currently shown in the upper half of the map. */
  isInUpperHalf(spot: string | undefined): boolean;
  /** Where something is on the page. Of the trail, only its start. */
  placeOf(target: MapTarget): Rect;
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
  trails: Trail[];
  /** The lower left corner of the bank. */
  bank: Point;
}

function createLayout(map: GameMap, isUpright: boolean): Layout {
  const { width, height, trail, secondTrail } = map;
  if (isUpright) {
    const turned = (points: [number, number][]) => points.map(([x, y]) => [y, x] as const);
    const trails = trailsOf({
      trail: turned(trail),
      ...(secondTrail && { secondTrail: turned(secondTrail) }),
    });
    const end = trails[0]!.points.at(-1)!;
    const bank = { x: end.x - BANK_WIDTH / 2, y: end.y + 1.55 };
    const place = ({ x, y }: Point) => ({ x: y, y: x });
    return { width: height, height: width, place, trails, bank };
  }
  const trails = trailsOf(map);
  const end = trails[0]!.points.at(-1)!;
  const bank = { x: end.x + 0.1, y: end.y + 0.45 };
  return { width, height, place: (point) => point, trails, bank };
}

export function createRenderer(canvas: HTMLCanvasElement, firstMap: GameMap): Renderer {
  const pen = canvas.getContext("2d")!;
  const background = document.createElement("canvas");
  let map = firstMap;
  let drawnMap: GameMap | undefined;
  /** What each tower last aimed at, by spot. */
  const aims = new Map<string, Point>();
  const buffLooks = new Map<string, BuffLook[]>();
  let layout = createLayout(map, false);
  let effects: Effect[] = [];
  let scale = 1;

  new ResizeObserver(resize).observe(canvas);
  resize();

  function resize() {
    const ratio = Math.min(devicePixelRatio, MAX_PIXEL_RATIO);
    const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
    const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
    // A new size clears the canvas, even if it is the same one.
    if (map === drawnMap && width === canvas.width && height === canvas.height) return;
    drawnMap = map;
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

  /** The kinds of buffs that count for this type in the battle. */
  function looksFor({ content, battle }: Round, type: string): BuffLook[] {
    let looks = buffLooks.get(type);
    if (!looks) {
      const own = battle.buffs.filter(({ tower }) => tower === type);
      looks = [...new Set(own.map(({ buff }) => lookOf(content, buff)))];
      buffLooks.set(type, looks);
    }
    return looks;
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

    draw({ round, partOfStep, selectedSpot, chosenRange, way }) {
      const now = round.step + partOfStep;
      const { place, trails } = layout;
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.drawImage(background, 0, 0);
      pen.setTransform(scale, 0, 0, scale, 0, 0);

      const selected = map.spots.find((spot) => spot.id === selectedSpot);
      if (selected) {
        const tower = round.towers.find((tower) => tower.spot === selected);
        if (tower) drawRange(pen, place(selected), tower.stats.range);
        if (chosenRange) drawRange(pen, place(selected), chosenRange);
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
        // Next to his shoulder, one below the other.
        looksFor(round, type.id).forEach((look, i) =>
          drawBadge(pen, at.x - 0.48, at.y - 0.42 + i * 0.36, 0.38, look)
        );
      }
      const walking = round.bandits.map((bandit) => {
        // Between two steps, the bandit is drawn where it is on its way to the next one.
        const ahead = round.phase === "wave" ? speedOf(round, bandit) * partOfStep : 0;
        const distance = bandit.distance + ahead;
        const trail = trails[bandit.trail]!;
        return { bandit, trail, distance, at: positionAt(trail, distance) };
      });
      // Whoever is further down the screen stands in front.
      walking.sort((a, b) => a.at.y - b.at.y);
      for (const { bandit, trail, distance, at } of walking) {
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
      if (way !== undefined) { for (const trail of trails) drawWay(pen, trail, way); }
      const boss = bossTrail(round);
      if (boss !== undefined) {
        // A little lower, so that it covers no building spot next to the trail.
        const { x, y } = positionAt(trails[boss]!, 1.3);
        drawBossSign(pen, { x, y: y + 0.35 });
      }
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

    placeOf(target) {
      const box = canvas.getBoundingClientRect();
      const unit = box.width / layout.width;
      const spot = target.kind !== "trail" && map.spots.find(({ id }) => id === target.spot);
      const { x, y } = spot ? layout.place(spot) : positionAt(layout.trails[0]!, 1.6);
      // Spots are drawn a little below their place, and a tower stands on top of his.
      const top = y - (target.kind === "tower" ? 0.75 : spot ? 0.25 : 0.6);
      const bottom = y + (spot ? 0.7 : 0.6);
      return {
        left: box.left + (x - 0.65) * unit,
        top: box.top + top * unit,
        width: 1.3 * unit,
        height: (bottom - top) * unit,
      };
    },

    isInUpperHalf(id) {
      const spot = map.spots.find((s) => s.id === id);
      return spot !== undefined && layout.place(spot).y < layout.height / 2;
    },

    start(nextMap) {
      map = nextMap;
      effects = [];
      aims.clear();
      buffLooks.clear();
      resize();
    },
  };
}

function drawBackground(pen: Pen, layout: Layout, { look, spots }: GameMap) {
  const { width, height, trails, bank, place } = layout;
  box(pen, 0, 0, width, height, look.ground);
  const next = fixedNumbers(7);
  for (let i = 0; i < 260; i++) {
    const size = 0.04 + next() * 0.1;
    const color = next() < 0.5 ? "rgb(80 35 5 / 11%)" : "rgb(255 240 200 / 22%)";
    oval(pen, next() * width, next() * height, size * 2.4, size, color);
  }
  const river = look.scenery === "valley" ? drawRiver(pen, place) : [];
  drawTrails(pen, trails.map(({ points }) => points), look.trail);

  const middle = bank.x + BANK_WIDTH / 2;
  const occupied = [
    { x: middle, y: bank.y },
    { x: middle, y: bank.y - 1.4 },
    ...spots.map(place),
    ...river,
  ];
  for (const trail of trails) {
    for (let d = 0; d < trail.length; d += 0.3) occupied.push(positionAt(trail, d));
  }
  const meeting = meetingOf(trails);
  if (meeting) {
    const at = freePlaceNear(meeting, occupied);
    occupied.push(at);
    drawSignpost(pen, at);
  }
  scatter(pen, look.scenery, width, height, occupied, next);
  drawBank(pen, bank);
}

export function drawRange(pen: Pen, { x, y }: Point, range: number) {
  circle(pen, x, y, range, "rgb(255 255 255 / 16%)");
  // The dark edge shows it on snow.
  for (
    const [width, color] of [[0.1, "rgb(43 26 16 / 35%)"], [
      0.05,
      "rgb(255 255 255 / 80%)",
    ]] as const
  ) {
    pen.strokeStyle = color;
    pen.lineWidth = width;
    pen.stroke();
  }
}

/** Where two trails become one. */
function meetingOf([first, second]: Trail[]): Point | undefined {
  return second &&
    first!.points.find(({ x, y }) => second.points.some((other) => other.x === x && other.y === y));
}

function freePlaceNear({ x, y }: Point, occupied: Point[]): Point {
  for (let distance = 1; distance < 4; distance += 0.1) {
    for (let turn = 0; turn < 24; turn++) {
      const angle = turn * Math.PI / 12;
      const at = { x: x + Math.cos(angle) * distance, y: y + Math.sin(angle) * distance };
      if (isFree(at, occupied)) return at;
    }
  }
  return { x, y };
}

export const drawTrail = (pen: Pen, points: readonly Point[], color: string) =>
  drawTrails(pen, [points], color);

/** All together, so that there is no edge where two of them meet. */
function drawTrails(pen: Pen, trails: (readonly Point[])[], color: string) {
  pen.lineJoin = "round";
  pen.lineCap = "round";
  const line = (width: number, color: string, dash: number[] = []) => {
    pen.beginPath();
    for (const points of trails) {
      points.forEach(({ x, y }, i) => i === 0 ? pen.moveTo(x, y) : pen.lineTo(x, y));
    }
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

/** Shows from which side the boss of the next wave comes. */
function drawBossSign(pen: Pen, { x, y }: Point) {
  oval(pen, x, y + 0.3, 0.7, 0.2, "rgb(60 30 10 / 30%)");
  box(pen, x - 0.06, y - 0.3, 0.12, 0.62, INK);
  box(pen, x - 0.68, y - 0.8, 1.36, 0.62, INK);
  box(pen, x - 0.62, y - 0.74, 1.24, 0.5, "#b8362b");
  pen.fillStyle = "#fff6e0";
  pen.font = "bold 0.38px Georgia, serif";
  pen.textAlign = "center";
  pen.fillText("BOSS", x, y - 0.36);
}

/** Arrows from the start of the trail to the bank. */
function drawWay(pen: Pen, trail: Trail, seconds: number) {
  const DISTANCE = 1.7;
  pen.lineCap = pen.lineJoin = "round";
  for (let d = (seconds * 1.5) % DISTANCE; d < trail.length; d += DISTANCE) {
    const { x, y } = positionAt(trail, d);
    const next = positionAt(trail, d + 0.1);
    pen.save();
    pen.translate(x, y);
    pen.rotate(Math.atan2(next.y - y, next.x - x));
    pen.beginPath();
    pen.moveTo(-0.16, -0.26);
    pen.lineTo(0.14, 0);
    pen.lineTo(-0.16, 0.26);
    for (const [width, color] of [[0.24, INK], [0.13, "#f2b632"]] as const) {
      pen.lineWidth = width;
      pen.strokeStyle = color;
      pen.stroke();
    }
    pen.restore();
  }
}

export function drawBank(pen: Pen, { x, y }: Point) {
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

export function drawSpot(pen: Pen, { x, y }: Point, isFree: boolean, isSelected: boolean) {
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
