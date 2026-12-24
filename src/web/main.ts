import { files } from "../data.ts";
import { type Content, STOPS, validateContent } from "../sim/content.ts";
import { apply, createRound, isOver, type Round, step } from "../sim/round.ts";
import {
  battleOf,
  type Choice,
  choicesAt,
  choose,
  createRun,
  currentStop,
  finishBattle,
  giveUp,
  leave,
  obstacleTo,
  type Run,
  travel,
} from "../sim/run.ts";
import { createClock, nextSpeed } from "./clock.ts";
import { createDialog } from "./dialog.ts";
import { drawBuff, drawTowerPortrait } from "./figures.ts";
import { howToPlay } from "./howto.ts";
import { createHud } from "./hud.ts";
import { createJourney } from "./journey.ts";
import { optionsFor } from "./options.ts";
import { dollars, element, nuggets } from "./page.ts";
import { measureFrames } from "./perf.ts";
import { createRenderer } from "./render.ts";
import {
  battleReport,
  buffReport,
  buffTargets,
  choiceDescription,
  choiceName,
  lookOf,
  rewardName,
  unlockedTower,
} from "./rewards.ts";
import { isNewPlayer, openStore, readRun, rememberPlayer, writeRun } from "./save.ts";
import { watchForUpdates } from "./update.ts";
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
  const store = openStore();
  const game = element("game");
  const canvas = element<HTMLCanvasElement>("map");
  const renderer = createRenderer(canvas, content.maps[0]!);
  const clock = createClock();
  const selection = createSelection();
  const dialog = createDialog();
  const saved = readRun(store, content);
  let run = saved.run ?? newRun();
  /** The battle on the screen. It stays there until the player goes on. */
  let round: Round | undefined;
  const updates = watchForUpdates(() => round === undefined);

  const hud = createHud(content, {
    startWave: () => round && apply(round, { kind: "startWave" }),
    togglePause: () => clock.isPaused ? clock.resume() : pause(),
    changeSpeed: () => clock.speed = nextSpeed(clock.speed),
    choose: (option) => selection.choose(option),
    confirm() {
      if (!round) return;
      const command = selection.confirm(optionsFor(round, selection.spot));
      if (command) apply(round, command);
    },
    close: () => selection.tapSpot(undefined),
  });
  const journey = createJourney(content, {
    ride(stop) {
      travel(run, stop);
      goOn();
    },
    giveUp() {
      dialog.open("Give up this run?", "Your path and everything you unlocked will be gone.", [
        // Shows again what there was to choose, if the player had not done so yet.
        { name: "Keep riding", choose: goOn },
        {
          name: "Give up",
          choose() {
            giveUp(run);
            goOn();
          },
        },
      ]);
    },
    explain: () => explain(),
  });

  /** Page by page. The player can leave on every page and find it again on the overworld. */
  function explain(index = 0) {
    const pages = howToPlay(content);
    const { title, text, draw } = pages[index]!;
    const leave = () => {
      rememberPlayer(store);
      goOn();
    };
    const choices = index === pages.length - 1 ? [{ name: "Let's ride", choose: leave }] : [
      { name: `Next (${index + 1} of ${pages.length})`, choose: () => explain(index + 1) },
      { name: "Skip", isQuiet: true, choose: leave },
    ];
    dialog.open(title, text, choices, { picture: draw });
  }

  /** Between waves nothing moves, so only a wave can be paused. */
  function pause() {
    if (round?.phase === "wave") clock.pause();
  }

  function newRun(): Run {
    return createRun(content, Math.floor(Math.random() * 1e9));
  }

  /** Saves the run and shows what comes next in it. */
  function goOn() {
    writeRun(store, run);
    round = undefined;
    if (run.phase !== "battle" && updates.apply()) return;
    clock.resume();
    game.hidden = run.phase !== "battle";
    if (run.phase === "battle") {
      journey.hide();
      const battle = battleOf(content, run);
      round = createRound(content, battle);
      selection.tapSpot(undefined);
      renderer.start(battle.map);
      hud.start();
      return;
    }
    journey.show(run);
    if (run.phase === "reward") offerChoices();
    else if (run.phase !== "travelling") showEnd();
  }

  /** Shows what a battle, a town, a camp or an event has to offer. */
  function offerChoices() {
    const stop = currentStop(run)!;
    const choices = choicesAt(content, run, stop);
    const event = content.events.find((event) => event.id === stop.event);
    const owned = `You have ${nuggets(run.nuggets)} nuggets, and the vault holds ${
      dollars(run.vault)
    }.`;
    const [title, text] = event
      ? [event.name, `${event.text} ${owned}`]
      : stop.kind === "town"
      ? ["Welcome to town", owned]
      : stop.kind === "camp"
      ? ["A quiet night", owned]
      : [choices.length > 1 ? "Choose your reward" : "Your reward", ""];
    const buttons = choices.map((choice, i) => {
      const [first] = choice.gains;
      const tower = first && unlockedTower(content, first)?.type;
      return {
        name: choiceName(content, choice),
        description: choiceDescription(content, choice),
        isDisabled: obstacleTo(content, run, choice) !== undefined,
        ...(tower && { draw: (canvas: HTMLCanvasElement) => drawTowerPortrait(canvas, tower) }),
        ...(first?.kind === "buff" && {
          draw: (canvas: HTMLCanvasElement) => drawBuff(canvas, lookOf(content, first.buff)),
        }),
        choose: () => take(choice, i),
      };
    });
    if (stop.kind !== "town") return dialog.open(title, text, buttons);
    const rideOn = () => {
      leave(run);
      goOn();
    };
    dialog.open(title, text, [...buttons, { name: "Ride on", choose: rideOn }]);
  }

  /** The gunsmith asks for a tower type first. */
  function askForTower({ gains: [gain], towers = [] }: Choice, index: number) {
    if (gain?.kind !== "buff") return;
    const targets = buffTargets(content, gain.buff, towers).map(({ type, name, description }) => ({
      name,
      description,
      draw: (canvas: HTMLCanvasElement) => drawBuff(canvas, lookOf(content, gain.buff), type),
      choose() {
        choose(content, run, index, type.id);
        goOn();
      },
    }));
    dialog.open(
      `${rewardName(content, gain)} for which tower?`,
      "It counts for all of this type.",
      [
        ...targets,
        { name: "Back", choose: offerChoices },
      ],
    );
  }

  function take(choice: Choice, index: number) {
    if (choice.towers) return askForTower(choice, index);
    const { bet } = choice;
    const result = choose(content, run, index);
    if (!result.ok || !bet || !("isWon" in result)) return goOn();
    // Saved at once, so that closing the game does not undo it.
    writeRun(store, run);
    dialog.open(
      result.isWon ? "You won!" : "No luck this time",
      result.isWon ? `You get ${nuggets(bet.nuggets)} nuggets.` : "You leave with nothing.",
      [{ name: "Ride on", choose: goOn }],
    );
  }

  function showEnd() {
    const isWon = run.phase === "won";
    const names = run.unlocked.map((tower) => rewardName(content, { kind: "upgrade", tower }));
    const unlocks = names.length > 0 ? ` You had unlocked ${names.join(", ")}.` : "";
    const text = isWon
      ? `The gang is beaten, and ${dollars(run.vault)} of the gold is safe.${unlocks}`
      : `You reached stop ${run.path.length} of ${STOPS}.${unlocks}`;
    dialog.open(isWon ? "The frontier is safe!" : "This run is over", text, [{
      name: "New run",
      choose() {
        run = newRun();
        hud.forget();
        goOn();
      },
    }]);
  }

  /** Ends the battle in the run at once, so that closing the game does not undo it. */
  function endBattle({ vault }: Round) {
    const before = run.vault;
    const pay = finishBattle(content, run, vault);
    writeRun(store, run);
    const stolen = before - vault;
    const isLost = run.phase === "lost";
    const choices = [{ name: "Continue", choose: goOn }];
    if (isLost) return dialog.open("The vault is empty", "The bandits took all the gold.", choices);
    const buff = currentStop(run)!.kind === "wanted" && run.buffs.at(-1);
    const prize = buff && buffReport(content, buff);
    dialog.open("The bank is safe!", "", choices, {
      report: {
        lines: battleReport({ stolen, vault, pay }),
        ...(prize && {
          prize: {
            heading: "For the rest of this run",
            title: prize.title,
            text: prize.text,
            draw: (canvas: HTMLCanvasElement) => drawBuff(canvas, prize.look, prize.type),
          },
        }),
      },
    });
  }

  canvas.addEventListener("click", (event) => {
    selection.tapSpot(renderer.spotAt(event.clientX, event.clientY));
  });
  // Safari zooms with two fingers even where the style sheet forbids it.
  document.addEventListener("gesturestart", (event) => event.preventDefault());

  // Only the player resumes, so that nothing is stolen while they are still finding their way back.
  document.addEventListener("visibilitychange", () => document.hidden && pause());
  addEventListener("blur", pause);
  addEventListener("keydown", (event) => {
    if (event.key.toLowerCase() !== "p" || event.repeat || event.ctrlKey || event.metaKey) return;
    if (clock.isPaused) clock.resume();
    else pause();
  });

  function frame(now: number) {
    const due = clock.advance(now);
    if (round) showBattle(round, due);
    requestAnimationFrame(frame);
  }

  function showBattle(round: Round, due: number) {
    const wasOver = isOver(round);
    for (let i = 0; i < due; i++) {
      const events = step(round);
      renderer.show(events, round);
      hud.show(events);
    }
    const options = optionsFor(round, selection.spot);
    renderer.draw({
      round,
      partOfStep: clock.partOfStep,
      selectedSpot: selection.spot,
      chosenRange: options.find((option) => option.id === selection.choice)?.stats?.range,
    });
    // On the other half of the map, so that the spot stays visible.
    const panelAtBottom = renderer.isInUpperHalf(selection.spot);
    const { isPaused, speed } = clock;
    hud.update({ round, selection, options, panelAtBottom, isPaused, speed });
    if (isOver(round) && !wasOver) endBattle(round);
  }

  // Also after a reload before the first stop, as the run is saved at once.
  const isNew = isNewPlayer(store) && run.path.length === 0 && !saved.isOutdated;
  goOn();
  if (isNew) explain();
  else rememberPlayer(store);
  if (saved.isOutdated) {
    dialog.open(
      "A new version of the game",
      "Your last run does not fit it any more, so a new one begins.",
      [{ name: "Ride out", choose: () => {} }],
    );
  }
  requestAnimationFrame(frame);
}

const result = validateContent(files);
if ("errors" in result) showErrors(result.errors);
else if (new URLSearchParams(location.search).has("perf")) {
  watchForUpdates(() => true);
  measureFrames(result.content);
} else startGame(result.content);
