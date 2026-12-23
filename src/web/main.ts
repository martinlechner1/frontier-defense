import { files } from "../data.ts";
import { type Content, validateContent } from "../sim/content.ts";
import { apply, createRound, step } from "../sim/round.ts";
import { createClock } from "./clock.ts";
import { createHud, element } from "./hud.ts";
import { createRenderer } from "./render.ts";
import { createSelection } from "./selection.ts";

function showErrors(errors: string[]) {
  const section = element("data-errors");
  section.querySelector("ul")!.replaceChildren(...errors.map((error) => {
    const item = document.createElement("li");
    item.textContent = error;
    return item;
  }));
  section.hidden = false;
}

function startGame(content: Content) {
  element("game").hidden = false;
  const canvas = element<HTMLCanvasElement>("map");
  const renderer = createRenderer(canvas, content);
  const clock = createClock();
  const selection = createSelection();
  let round = createRound(content);

  const hud = createHud(content, {
    startWave: () => apply(round, { kind: "startWave" }),
    chooseTower: (tower) => selection.chooseTower(tower),
    build() {
      const command = selection.confirmBuild();
      if (command) apply(round, command);
    },
    close: () => selection.tapSpot(undefined),
    playAgain() {
      round = createRound(content);
      selection.tapSpot(undefined);
      renderer.reset();
    },
  });

  canvas.addEventListener("click", (event) => {
    selection.tapSpot(renderer.spotAt(event.clientX, event.clientY));
  });
  // Safari zooms with two fingers even where the style sheet forbids it.
  document.addEventListener("gesturestart", (event) => event.preventDefault());

  function frame(now: number) {
    for (let due = clock.advance(now); due > 0; due--) renderer.show(step(round), round);
    renderer.draw({
      round,
      partOfStep: clock.partOfStep,
      selectedSpot: selection.spot,
      chosenTower: selection.tower,
    });
    // On the other half of the map, so that the spot stays visible.
    hud.update(round, selection, renderer.isInUpperHalf(selection.spot));
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

const result = validateContent(files);
if ("errors" in result) showErrors(result.errors);
else startGame(result.content);
