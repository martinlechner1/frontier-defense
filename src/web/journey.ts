/** The overworld screen: where the player is, where the trails lead and what waits there. */

import { type BanditType, type Content, STOPS } from "../sim/content.ts";
import { type Stop, wavesOf } from "../sim/overworld.ts";
import { currentStop, reachable, type Reward, rewardsAt, type Run } from "../sim/run.ts";
import { drawPortrait, drawTown } from "./figures.ts";
import { dollars, element } from "./page.ts";
import { rewardName } from "./rewards.ts";

export interface JourneyActions {
  ride(stop: number): void;
  giveUp(): void;
}

export interface Journey {
  show(run: Run): void;
  hide(): void;
}

const KIND_NAMES = {
  skirmish: "Skirmish",
  wanted: "Wanted gang",
  town: "Town",
  hideout: "Hideout",
};
const SVG = "http://www.w3.org/2000/svg";

export function createJourney(content: Content, actions: JourneyActions): Journey {
  const screen = element("overworld");
  const frontier = element("frontier");
  const trails = document.getElementById("trails")!;
  const ride = element<HTMLButtonElement>("ride");
  const start = document.createElement("span");
  start.id = "start-of-run";
  start.textContent = "Start";
  const upright = matchMedia("(orientation: portrait)");
  let run: Run | undefined;
  let selected: number | undefined;

  ride.addEventListener("click", () => {
    if (selected !== undefined) actions.ride(selected);
  });
  element("give-up").addEventListener("click", actions.giveUp);
  upright.addEventListener("change", () => run && draw(run));

  /** In percent of the map. The way leads to the right, or down on an upright screen. */
  function place(column: number, row: number, rows: number): { left: number; top: number } {
    const along = 5 + (column + 1) * 90 / (STOPS + 0.35);
    const across = rows === 1 ? 50 : 18 + row * 64 / (rows - 1);
    return upright.matches ? { left: across, top: along } : { left: along, top: across };
  }

  const placeOf = (stops: Stop[], { column, row }: Stop) =>
    place(column, row, stops.filter((stop) => stop.column === column).length);

  function draw(run: Run) {
    const { stops, path } = run;
    const open = new Set(reachable(run).map((stop) => stop.id));
    const here = currentStop(run)?.id;
    const beginning = place(-1, 0, 1);
    const lines = stops.flatMap((stop) => {
      const from = placeOf(stops, stop);
      return stop.next.map((id) => {
        const isTravelled = path.includes(stop.id) && path.includes(id);
        const isOpen = stop.id === here && open.has(id);
        return drawLine(from, placeOf(stops, stops[id]!), isTravelled, isOpen);
      });
    });
    for (const stop of stops.filter((stop) => stop.column === 0)) {
      const isTravelled = path[0] === stop.id;
      lines.push(drawLine(beginning, placeOf(stops, stop), isTravelled, open.has(stop.id)));
    }
    trails.replaceChildren(...lines);
    start.style.left = `${beginning.left}%`;
    start.style.top = `${beginning.top}%`;
    const buttons = stops.map((stop) => {
      const isTravelled = path.includes(stop.id);
      const state = stop.id === here
        ? "travelled here"
        : isTravelled
        ? "travelled"
        : open.has(stop.id)
        ? "open"
        : "far";
      return drawStop(stop, state, placeOf(stops, stop));
    });
    frontier.replaceChildren(trails, start, ...buttons);
    describe(run);
  }

  function drawStop(stop: Stop, state: string, { left, top }: { left: number; top: number }) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `stop ${stop.kind} ${state}`;
    button.style.left = `${left}%`;
    button.style.top = `${top}%`;
    button.ariaPressed = String(stop.id === selected);
    button.ariaLabel = `Stop ${stop.column + 1}: ${KIND_NAMES[stop.kind]}`;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    if (stop.kind === "town") drawTown(canvas);
    else drawPortrait(canvas, outlawsAt(stop)[0]!);
    if (stop.kind === "wanted") writeWanted(canvas);
    button.append(canvas);
    button.addEventListener("click", () => {
      selected = stop.id;
      if (run) draw(run);
    });
    return button;
  }

  /** The most special ones first. */
  function outlawsAt(stop: Stop): BanditType[] {
    const ids = new Set(wavesOf(content, stop).flat().map((group) => group.bandit));
    return content.bandits.filter((bandit) => ids.has(bandit.id)).toReversed();
  }

  function describe(run: Run) {
    const stop = selected === undefined ? undefined : run.stops[selected];
    const state = document.createElement("strong");
    state.textContent = dollars(run.vault);
    element("run-state").replaceChildren(
      state,
      ` in the vault, ${run.path.length} of ${STOPS} stops`,
    );
    const outlaws = element("stop-outlaws");
    const canRide = stop !== undefined && reachable(run).includes(stop);
    ride.disabled = !canRide;
    if (!stop) {
      element("stop-title").textContent = "Where to?";
      element("stop-place").textContent = "Tap a stop to see what waits there.";
      outlaws.replaceChildren();
      element("stop-reward").textContent = describeUnlocks(run);
      return;
    }
    const gang = content.gangs.find((gang) => gang.id === stop.battle?.gang);
    const map = content.maps.find((map) => map.id === stop.battle?.map);
    // The poster names the boss, and the line below his gang.
    const boss = stop.kind === "wanted" && outlawsAt(stop).find((type) => type.boss);
    element("stop-title").textContent = boss
      ? `Wanted: ${boss.name}`
      : gang
      ? `${KIND_NAMES[stop.kind]}: ${gang.name}`
      : KIND_NAMES[stop.kind];
    element("stop-place").textContent = map
      ? `${stop.battle!.waves} waves at ${map.name}${boss ? ` against the ${gang!.name}` : ""}`
      : "No battle, just a good trade.";
    outlaws.replaceChildren(
      ...outlawsAt(stop).map((type) => {
        const portrait = document.createElement("canvas");
        portrait.width = portrait.height = 72;
        portrait.title = type.name;
        portrait.role = "img";
        portrait.ariaLabel = type.name;
        drawPortrait(portrait, type);
        return portrait;
      }),
    );
    element("stop-reward").textContent = describeReward(stop, rewardsAt(content, run, stop));
  }

  function describeReward(stop: Stop, rewards: Reward[]): string {
    if (stop.kind === "hideout") return "The gang leader. Keep your vault, and the run is won.";
    const names = rewards.map((reward) => rewardName(content, reward)).join(" or ");
    return `Reward: ${names}${stop.gold > 0 ? `, and ${dollars(stop.gold)} for the vault` : ""}`;
  }

  function describeUnlocks(run: Run): string {
    const names = [
      ...run.unlocked.map((tower) => rewardName(content, { kind: "upgrade", tower })),
      ...run.bonuses.map((bonus) => rewardName(content, { kind: "bonus", bonus })),
    ];
    return names.length > 0 ? `You have: ${names.join(", ")}` : "You have no upgrades yet.";
  }

  return {
    show(next) {
      if (next !== run || selected === undefined || next.path.includes(selected)) {
        selected = undefined;
      }
      run = next;
      screen.hidden = false;
      draw(next);
    },
    hide() {
      screen.hidden = true;
    },
  };
}

function drawLine(
  from: { left: number; top: number },
  to: { left: number; top: number },
  isTravelled: boolean,
  isOpen: boolean,
) {
  const line = document.createElementNS(SVG, "line");
  line.setAttribute("x1", String(from.left));
  line.setAttribute("y1", String(from.top));
  line.setAttribute("x2", String(to.left));
  line.setAttribute("y2", String(to.top));
  line.setAttribute("class", isTravelled ? "travelled" : isOpen ? "open" : "");
  return line;
}

function writeWanted(canvas: HTMLCanvasElement) {
  const pen = canvas.getContext("2d")!;
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.fillStyle = "#b5402b";
  pen.fillRect(0, 0, 128, 32);
  pen.fillStyle = "#fff6e0";
  pen.font = "bold 25px Georgia, serif";
  pen.textAlign = "center";
  pen.fillText("WANTED", 64, 25, 118);
}
