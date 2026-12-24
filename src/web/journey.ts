/** The overworld screen: where the player is, where the trails lead and what waits there. */

import { type BanditType, type Content, STOPS } from "../sim/content.ts";
import { LANES, type Stop, wavesOf } from "../sim/overworld.ts";
import { currentStop, reachable, type Run } from "../sim/run.ts";
import { drawCamp, drawMystery, drawPortrait, drawTown } from "./figures.ts";
import { dollars, element, nuggets } from "./page.ts";
import { buffChips } from "./buffs.ts";
import { rewardName } from "./rewards.ts";

export interface JourneyActions {
  ride(stop: number): void;
  giveUp(): void;
  explain(): void;
}

export interface Journey {
  show(run: Run): void;
  hide(): void;
}

const KIND_NAMES = {
  skirmish: "Skirmish",
  wanted: "Wanted gang",
  town: "Town",
  camp: "Camp",
  mystery: "Mystery",
  hideout: "Hideout",
};
/** What to expect, but not what there is to get. */
const NOTES = {
  skirmish: "",
  wanted: "Much tougher than a skirmish, and led by a boss.",
  town: "A shop. You pay with nuggets, not with gold from the vault.",
  camp: "A quiet place to rest.",
  mystery: "Nobody knows what waits there. It may be an ambush.",
  hideout: "The gang leader. Keep your vault, and the run is won.",
};
const BEGINNING = { column: -1, row: (LANES - 1) / 2 };
const SVG = "http://www.w3.org/2000/svg";

export function createJourney(content: Content, actions: JourneyActions): Journey {
  const screen = element("overworld");
  const frontier = element("frontier");
  const map = element("frontier-map");
  const trails = document.getElementById("trails")!;
  const ride = element<HTMLButtonElement>("ride");
  const start = document.createElement("span");
  start.id = "start-of-run";
  start.textContent = "Start";
  let run: Run | undefined;
  let selected: number | undefined;

  ride.addEventListener("click", () => {
    if (selected !== undefined) actions.ride(selected);
  });
  element("give-up").addEventListener("click", actions.giveUp);
  element("explain").addEventListener("click", actions.explain);
  // After turning the phone, the player would otherwise be out of sight.
  matchMedia("(orientation: portrait)").addEventListener("change", () => {
    if (run && !screen.hidden) scrollToPlayer(run);
  });

  /** In percent of the map. The way always leads to the right. */
  function place({ column, row }: { column: number; row: number }) {
    return { left: (column + 1.6) * 100 / (STOPS + 1.2), top: (row + 0.5) * 100 / LANES };
  }

  /** All stops that can still be visited. */
  function withinReach(run: Run): Set<number> {
    const found = new Set(reachable(run).map((stop) => stop.id));
    // While there is something to choose, the way on is not open yet, but known.
    for (const id of currentStop(run)?.next ?? []) found.add(id);
    // The stops are in the order of their rows. A set also goes through what is added on the way.
    for (const id of found) run.stops[id]!.next.forEach((next) => found.add(next));
    return found;
  }

  function scrollToPlayer(run: Run) {
    const { left } = place(currentStop(run) ?? BEGINNING);
    // The player at a quarter of the way, so that most of what is visible lies ahead.
    frontier.scrollTo(map.clientWidth * left / 100 - frontier.clientWidth / 4, 0);
  }

  function draw(run: Run) {
    const { stops, path } = run;
    const open = new Set(reachable(run).map((stop) => stop.id));
    const here = currentStop(run)?.id;
    const within = withinReach(run);
    const beginning = place(BEGINNING);
    const lines = stops.flatMap((stop) => {
      const from = place(stop);
      return stop.next.map((id) => {
        const state = path.includes(stop.id) && path.includes(id)
          ? "travelled"
          : stop.id === here && open.has(id)
          ? "open"
          : stop.id === here || within.has(stop.id)
          ? ""
          : "lost";
        return drawLine(from, place(stops[id]!), state);
      });
    });
    for (const stop of stops.filter((stop) => stop.column === 0)) {
      const state = path[0] === stop.id ? "travelled" : open.has(stop.id) ? "open" : "lost";
      lines.push(drawLine(beginning, place(stop), state));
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
        : within.has(stop.id)
        ? ""
        : "lost";
      return drawStop(run, stop, state);
    });
    map.replaceChildren(trails, start, ...buttons);
    describe(run);
  }

  function drawStop(run: Run, stop: Stop, state: string) {
    const { left, top } = place(stop);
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
    else if (stop.kind === "camp") drawCamp(canvas);
    else if (isUnknown(run, stop) || !stop.battle) drawMystery(canvas);
    else if (stop.kind === "wanted") drawPortrait(canvas, outlawsAt(stop)[0]!);
    else drawPortrait(canvas, gangAt(stop)!);
    // The ground shows on which map they fight.
    if (stop.kind === "skirmish") button.style.background = mapAt(stop)!.look.ground;
    if (stop.kind === "wanted") writeWanted(canvas);
    button.append(canvas);
    button.addEventListener("click", () => {
      selected = stop.id;
      draw(run);
    });
    return button;
  }

  const isUnknown = (run: Run, stop: Stop) =>
    stop.kind === "mystery" && !run.path.includes(stop.id);

  const gangAt = ({ battle }: Stop) => content.gangs.find((gang) => gang.id === battle?.gang);
  const mapAt = ({ battle }: Stop) => content.maps.find((map) => map.id === battle?.map);

  /** The most special ones first. */
  function outlawsAt(stop: Stop): BanditType[] {
    const ids = new Set(wavesOf(content, stop).flat().map((group) => group.bandit));
    return content.bandits.filter((bandit) => ids.has(bandit.id)).toReversed();
  }

  function describe(run: Run) {
    const stop = selected === undefined ? undefined : run.stops[selected];
    const strong = (text: string) => {
      const part = document.createElement("strong");
      part.textContent = text;
      return part;
    };
    element("run-state").replaceChildren(
      strong(dollars(run.vault)),
      " in the vault, ",
      strong(nuggets(run.nuggets)),
      run.path.length === 0
        ? ` nuggets, ${STOPS} stops to go`
        : ` nuggets, stop ${run.path.length} of ${STOPS}`,
    );
    const outlaws = element("stop-outlaws");
    const canRide = stop !== undefined && reachable(run).includes(stop);
    ride.disabled = !canRide;
    element("run-buffs").replaceChildren(...stop ? [] : buffChips(content, run.buffs, true));
    if (!stop) {
      element("stop-title").textContent = "Where to?";
      element("stop-place").textContent = "Tap a stop to see what waits there.";
      outlaws.replaceChildren();
      element("stop-note").textContent = describeUnlocks(run);
      return;
    }
    // Once the player has been at a mystery, its name says what it was.
    element("stop-note").textContent = run.path.includes(stop.id) ? "" : NOTES[stop.kind];
    if (isUnknown(run, stop) || !stop.battle) {
      element("stop-title").textContent = titleOf(run, stop);
      element("stop-place").textContent = "";
      outlaws.replaceChildren();
      return;
    }
    const gang = gangAt(stop);
    const battleMap = mapAt(stop)!;
    // The poster names the boss, and the line below his gang.
    const boss = stop.kind === "wanted" && outlawsAt(stop).find((type) => type.boss);
    element("stop-title").textContent = boss
      ? `Wanted: ${boss.name}`
      : gang
      ? `${KIND_NAMES[stop.kind]}: ${gang.name}`
      : KIND_NAMES[stop.kind];
    const against = boss ? ` against the ${gang!.name}` : "";
    element("stop-place").textContent = `${stop.battle.waves} waves at ${battleMap.name}${against}`;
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
  }

  function titleOf(run: Run, stop: Stop): string {
    const event = content.events.find((event) => event.id === stop.event);
    return event && !isUnknown(run, stop) ? event.name : KIND_NAMES[stop.kind];
  }

  function describeUnlocks(run: Run): string {
    const names = [
      ...run.unlocked.map((tower) => rewardName(content, { kind: "upgrade", tower })),
      ...run.bonuses.map((bonus) => rewardName(content, { kind: "bonus", bonus })),
    ];
    return names.length > 0 ? `You have: ${names.join(", ")}.` : "You have no upgrades yet.";
  }

  return {
    show(next) {
      if (next !== run || selected === undefined || next.path.includes(selected)) {
        selected = undefined;
      }
      run = next;
      screen.hidden = false;
      draw(next);
      scrollToPlayer(next);
    },
    hide() {
      screen.hidden = true;
    },
  };
}

function drawLine(
  from: { left: number; top: number },
  to: { left: number; top: number },
  state: string,
) {
  const line = document.createElementNS(SVG, "line");
  line.setAttribute("x1", String(from.left));
  line.setAttribute("y1", String(from.top));
  line.setAttribute("x2", String(to.left));
  line.setAttribute("y2", String(to.top));
  line.setAttribute("class", state);
  return line;
}

export function writeWanted(canvas: HTMLCanvasElement) {
  const pen = canvas.getContext("2d")!;
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.fillStyle = "#b5402b";
  pen.fillRect(0, 0, 128, 32);
  pen.fillStyle = "#fff6e0";
  pen.font = "bold 25px Georgia, serif";
  pen.textAlign = "center";
  pen.fillText("WANTED", 64, 25, 118);
}
