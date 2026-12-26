import { files } from "../data.ts";
import { type Content, STOPS, validateContent } from "../sim/content.ts";
import { apply, type Battle, createRound, isOver, type Round, step } from "../sim/round.ts";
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
import { createBubble } from "./bubble.ts";
import { createCelebration, drawCaught } from "./celebration.ts";
import { createClock, nextSpeed } from "./clock.ts";
import { createDialog, type Extras } from "./dialog.ts";
import { drawBuff, drawTowerPortrait } from "./figures.ts";
import { createGuide, type Guide, practiceBattle } from "./guide.ts";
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
  runReport,
  unlockedTower,
  victoryReport,
} from "./rewards.ts";
import { isNewPlayer, openStore, readRun, rememberPlayer, writeRun } from "./save.ts";
import { watchForUpdates } from "./update.ts";
import { keepNormalSize } from "./zoom.ts";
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
  const showHint = createBubble({ tap: () => guide?.tap(), skip: () => goOn() });
  const celebration = createCelebration(element<HTMLCanvasElement>("celebration"), content);
  const saved = readRun(store, content);
  let run = saved.run ?? newRun();
  /** The battle on the screen. It stays there until the player goes on. */
  let round: Round | undefined;
  /** Only in the practice battle, which has nothing to do with the run. */
  let guide: Guide | undefined;
  const isBeforeRun = () => run.path.length === 0;
  const updates = watchForUpdates({
    isFree: () => isBeforeRun() && !guide,
    offer: () => element("update").hidden = false,
  });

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
    explain: help,
  });

  /** For new players, before their first stop. */
  function welcome() {
    const { title, text, draw } = howToPlay(content)[0]!;
    dialog.open(title, text, [
      { name: "Show me how", choose: startPractice },
      {
        name: "Skip",
        isQuiet: true,
        choose() {
          rememberPlayer(store);
          goOn();
        },
      },
    ], { picture: draw });
  }

  /** What players find behind the "?". */
  function help() {
    dialog.open("How to play", "", [
      {
        name: "Practice battle",
        description: "Shows you step by step what to tap. Your run stays as it is.",
        choose: startPractice,
      },
      {
        name: "Read how it works",
        description: "Towers, cash, interest, and the way to the hideout.",
        choose: () => explain(),
      },
      { name: "Back", choose: goOn },
    ]);
  }

  /** Page by page. The player can leave on every page. */
  function explain(index = 0) {
    const pages = howToPlay(content);
    const { title, text, draw } = pages[index]!;
    const choices = index === pages.length - 1 ? [{ name: "Let's ride", choose: goOn }] : [
      { name: `Next (${index + 1} of ${pages.length})`, choose: () => explain(index + 1) },
      { name: "Skip", isQuiet: true, choose: goOn },
    ];
    dialog.open(title, text, choices, { picture: draw });
  }

  function startPractice() {
    const battle = practiceBattle(content);
    guide = createGuide(content, battle);
    showBattlefield(battle);
  }

  function endPractice() {
    round = undefined;
    dialog.open(
      "You are ready",
      "Build, start the wave, train your towers. More about the game is behind the question mark.",
      [{ name: isBeforeRun() ? "Start your run" : "Back to your run", choose: goOn }],
    );
  }

  function showBattlefield(battle: Battle) {
    game.hidden = false;
    journey.hide();
    round = createRound(content, battle);
    selection.tapSpot(undefined);
    renderer.start(battle.map);
    hud.start();
  }

  /** A run keeps its version until its end, unless the player wants the new one earlier. */
  function offerUpdate() {
    dialog.open(
      "A new version is ready",
      "It comes by itself after this run. If you update now, your run goes on, unless it does not fit " +
        "the new version. Then a new run begins.",
      [
        { name: "After this run", choose: goOn },
        { name: "Update now", isQuiet: true, choose: updates.apply },
      ],
    );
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
    if (guide) {
      rememberPlayer(store);
      // The outlaws of the practice are new in the run.
      hud.forget();
      guide = undefined;
    }
    if (isBeforeRun()) updates.apply();
    clock.resume();
    game.hidden = run.phase !== "battle";
    if (run.phase === "battle") {
      showBattlefield(battleOf(content, run));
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

  /** What the player achieved, for the end of a run. */
  function numbersOfRun(): Extras {
    const numbers = runReport(content, run);
    if (!numbers) return {};
    const { lines, best } = numbers;
    const prize = best && {
      heading: "Best gunman of the run",
      title: best.type.name,
      text: `${best.share}% of all damage`,
      draw: (canvas: HTMLCanvasElement) => drawTowerPortrait(canvas, best.type),
    };
    return { report: { lines, ...(prize && { prize }) } };
  }

  function startAgain() {
    celebration.stop();
    run = newRun();
    hud.forget();
    goOn();
  }

  /** The run is over and no longer saved, so this is the only time the player sees it. */
  function celebrate({ towers }: Round) {
    round = undefined;
    clock.resume();
    game.hidden = true;
    const { rank, stars, bosses } = victoryReport(content, run);
    celebration.start(towers, stars.filter((star) => star.isEarned).length);
    const posters = bosses.map((boss) => ({
      name: boss.name,
      draw: (canvas: HTMLCanvasElement) => drawCaught(canvas, boss),
    }));
    // The fireworks go on until the next run, however long the player watches them.
    const showNumbers = () =>
      dialog.open("Your run in numbers", "", [{ name: "New run", choose: startAgain }], {
        stars,
        ...numbersOfRun(),
      });
    dialog.open("The frontier is safe!", "", [{ name: "Continue", choose: showNumbers }], {
      party: { rank, stars, posters },
    });
  }

  function showEnd() {
    const names = run.unlocked.map((tower) => rewardName(content, { kind: "upgrade", tower }));
    const unlocks = names.length > 0 ? ` You had unlocked ${names.join(", ")}.` : "";
    const text = `You reached stop ${run.path.length} of ${STOPS}.${unlocks}`;
    dialog.open(
      "This run is over",
      text,
      [{ name: "New run", choose: startAgain }],
      numbersOfRun(),
    );
  }

  /** Ends the battle in the run at once, so that closing the game does not undo it. */
  function endBattle(battle: Round) {
    const { vault } = battle;
    const before = run.vault;
    const pay = finishBattle(content, run, vault, battle.tally);
    writeRun(store, run);
    if (run.phase === "won") return celebrate(battle);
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

  element("update").addEventListener("click", offerUpdate);
  canvas.addEventListener("click", (event) => {
    selection.tapSpot(renderer.spotAt(event.clientX, event.clientY));
  });
  game.addEventListener("click", () => guide?.tap());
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
    if (round) showBattle(round, due, now);
    requestAnimationFrame(frame);
  }

  function showBattle(round: Round, due: number, now: number) {
    const wasOver = isOver(round);
    for (let i = 0; i < due; i++) {
      const events = step(round);
      renderer.show(events, round);
      hud.show(events);
    }
    const options = optionsFor(round, selection.spot);
    const hint = guide?.next(round, selection);
    const isStill = matchMedia("(prefers-reduced-motion: reduce)").matches;
    renderer.draw({
      round,
      partOfStep: clock.partOfStep,
      selectedSpot: selection.spot,
      chosenRange: options.find((option) => option.id === selection.choice)?.stats?.range,
      way: hint?.target.kind === "trail" ? (isStill ? 0 : now / 1000) : undefined,
    });
    // On the other half of the map, so that the spot stays visible.
    const panelAtBottom = renderer.isInUpperHalf(selection.spot);
    const { isPaused, speed } = clock;
    hud.update({ round, selection, options, panelAtBottom, isPaused, speed });
    showHint(hint, renderer.placeOf);
    if (guide && !hint) endPractice();
    else if (!guide && isOver(round) && !wasOver) endBattle(round);
  }

  // Also after a reload before the first stop, as the run is saved at once.
  const isNew = isNewPlayer(store) && run.path.length === 0 && !saved.isOutdated;
  goOn();
  if (isNew) welcome();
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

keepNormalSize();
const result = validateContent(files);
if ("errors" in result) showErrors(result.errors);
else if (new URLSearchParams(location.search).has("perf")) {
  watchForUpdates({ isFree: () => true, offer: () => {} });
  measureFrames(result.content);
} else startGame(result.content);
