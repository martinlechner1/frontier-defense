---

description: "Task list for Bank Defense (First Playable Version)"
---

# Tasks: Bank Defense (First Playable Version)

**Input**: Design documents from `/specs/001-bank-defense/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Required for all game rules (constitution, Principle II). Write each test first and see it
fail. Display and feel are checked by playing.

**Organization**: One phase per user story, in the order of plan.md: US1, US5, US2, US3, US4. Every
phase ends with a playable game.

**Change of order (2026-12-23)**: The owner found the game not fun enough yet. US2 was therefore moved
ahead of the rest of US5 (T030 to T036). Upgrades, unlocks and more outlaws follow in
`002-upgrades-and-outlaws`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can be done in parallel (different files, no dependency on an open task)
- **[Story]**: The user story in spec.md
- **Owner**: Needs the owner or their iPhone

## Phase 1: Setup

- [X] T001 Create `deno.json` with the tasks `check`, `test`, `dev` and `build`, browser types, and `@std/assert` and `@std/http` as development dependencies, and `.gitignore` with `dist/`
- [X] T002 [P] Create the page skeleton in `src/web/index.html`, `src/web/style.css` and `src/web/main.ts`: canvas, control column and a viewport that uses the area next to a notch
- [X] T003 Write `scripts/build.ts`: bundle `src/web/index.html` into `dist/` with relative paths, and for `dev` rebuild on changes and serve to the local network (depends on T001, T002)

---

## Phase 2: Foundational

**Purpose**: Content and trail, needed by every story

- [X] T004 [P] Write failing tests for every validation rule and the error format of `contracts/game-data.md` in `tests/sim/content.test.ts`
- [X] T005 [P] Write failing tests for positions on the trail (start, corners, end) in `tests/sim/trail.test.ts`
- [X] T006 Implement content types and `validateContent` in `src/sim/content.ts` for the entities TowerType, Effect, BanditType, Wave, Map and RoundSetup of `data-model.md`, with the field rules of `contracts/game-data.md` (depends on T004)
- [X] T007 Implement trail length and position in `src/sim/trail.ts` (depends on T005)
- [X] T008 [P] Write a test in `tests/sim/boundary.test.ts` that fails if a file in `src/sim/` imports from `src/web/` or uses `Math.random`, the current time or browser objects
- [X] T009 Create a first version of `data/map.json`, `data/round.json`, `data/towers.json` (gunslinger), `data/bandits.json` (bandit) and `data/waves.json` (10 waves), and a test that they are valid in `tests/content/data.test.ts` (depends on T006)

**Checkpoint**: The content loads without errors, and `deno task check` and `deno task test` pass.

---

## Phase 3: User Story 1 - Defend the bank for a full round (P1) 🎯 MVP

**Goal**: A complete round with gunslingers, playable with mouse and touch

**Independent Test**: Win one round and lose one, on the desktop and on the iPhone over the local
network.

### Tests first

- [X] T010 [P] [US1] Failing tests for `createRound`, `startWave`, arrivals and phases in `tests/sim/waves.test.ts`
- [X] T011 [P] [US1] Failing tests for `build`: price, occupied or unknown spot, too little cash, round over, in `tests/sim/building.test.ts`
- [X] T012 [P] [US1] Failing tests for range, target choice, cooldown, landing shots, a target lost in flight and a bounty paid once, in `tests/sim/combat.test.ts`
- [X] T013 [P] [US1] Failing tests for theft, an empty vault, win and loss in wave 10, in `tests/sim/bank.test.ts`
- [X] T014 [P] [US1] Failing test that the same commands at the same steps give the same final state, in `tests/sim/determinism.test.ts`
- [X] T015 [P] [US1] Failing tests for the clock at 30, 60 and 120 frames per second and after a long gap, in `tests/web/clock.test.ts`
- [X] T016 [P] [US1] Failing tests that one tap never builds, in `tests/web/selection.test.ts`

### Implementation

- [X] T017 [US1] Implement round state, phases, waves and movement in `src/sim/round.ts`, following "Order within one step" and `Round.wave` in `data-model.md` (depends on T010)
- [X] T018 [US1] Implement the `build` command in `src/sim/round.ts`, with `Round.cash` and `Tower.spot` as defined in `data-model.md` (depends on T011, T017)
- [X] T019 [US1] Implement targeting, shots with damage and bounties in `src/sim/round.ts`, with `Tower` and `Shot` as defined in `data-model.md` (depends on T012, T018)
- [X] T020 [US1] Implement theft, win and loss in `src/sim/round.ts`, with `Round.vault` as defined in `data-model.md` (depends on T013, T019; T014 passes as well)
- [X] T021 [P] [US1] Implement the clock in `src/web/clock.ts` (depends on T015)
- [X] T022 [P] [US1] Implement two-step building in `src/web/selection.ts` (depends on T016)
- [X] T023 [P] [US1] Draw map, bank, spots, gunslinger, bandit, health bars and shots in `src/web/render.ts`, with the map drawn once and reused
- [X] T024 [P] [US1] Build cash, vault, wave, build choices, wave button and result screen in `src/web/hud.ts` and `src/web/style.css`, with touch areas of at least 45 CSS pixels
- [X] T025 [US1] Connect everything in `src/web/main.ts`: pointer events, no zooming or scrolling, play again, and an error screen for faulty data (depends on T020 to T024)
- [X] T026 [US1] Adjust `data/round.json`, `data/waves.json` and `data/towers.json` so that gunslingers alone can win for now, and test this and SC-002 in `tests/content/balance.test.ts` (depends on T020)
- [X] T057 [US1] Added after the owner's first phone test: raise the minimum distance of building spots in `src/sim/content.ts` (test first), and make the game playable upright in `src/web/render.ts`, `src/web/hud.ts`, `src/web/main.ts` and `src/web/style.css`
- [X] T027 [US1] Owner: check layout and touch on the iPhone with `specs/001-bank-defense/quickstart.md`. Correct the height estimate in `specs/001-bank-defense/research.md`, section 5

**Checkpoint**: The game is complete with one tower type.

---

## Phase 4: User Story 5 - Play on the phone (P2)

**Goal**: The game opens from a link, starts from the home screen and works offline

**Independent Test**: Add it to the home screen, switch on flight mode and play a round.

- [X] T028 [P] [US5] Failing tests in `tests/web/clock.test.ts` that a paused clock runs no steps and does not catch up after resuming
- [X] T029 [US5] Add pausing to `src/web/clock.ts` (depends on T028)
- [X] T030 [US5] Pause automatically in the background, with a resume button, in `src/web/main.ts` and `src/web/hud.ts` (depends on T029)
- [X] T031 [P] [US5] Draw the icons and create the manifest, which allows both directions, in `src/web/static/manifest.webmanifest` and `src/web/static/icons/`, and link both in `src/web/index.html`
- [X] T032 [P] [US5] Write the service worker template `src/web/static/sw.js`: store one complete version, take over only after the game has been closed
- [X] T033 [US5] Extend `scripts/build.ts` to copy the static files and insert the version and file list into the service worker, and register it in the finished page, but not while developing (depends on T031, T032)
- [X] T034 [P] [US5] Write `.github/workflows/deploy.yml`: fixed Deno version, check, test, build, publish to GitHub Pages
- [X] T035 [US5] Owner: confirm the repository name, then create the public GitHub repository, push, and switch on Pages for `.github/workflows/deploy.yml` (depends on T033, T034)
- [ ] T036 [US5] Owner: run the offline, pause and loading time checks of `specs/001-bank-defense/quickstart.md` on the published page (depends on T035)

**Checkpoint**: Friends can play the simple version by link.

---

## Phase 5: User Story 2 - Combine four different towers (P2)

**Goal**: Four towers and three bandit types with clear roles

**Independent Test**: Watch each tower against each bandit type.

### Tests first

- [X] T037 [P] [US2] Failing tests for blast damage, its radius, aiming ahead, and an explosion after the target is gone, in `tests/sim/blast.test.ts`
- [X] T038 [P] [US2] Failing tests for slowing, its end, restarting without adding up, and no damage, in `tests/sim/slow.test.ts`
- [X] T039 [P] [US2] Failing tests for the "Rules for the shipped content" of `contracts/game-data.md` in `tests/content/data.test.ts`

### Implementation

- [X] T040 [US2] Implement the blast effect in `src/sim/round.ts`, with `Shot.effect` and the blast rule as defined in `data-model.md` (depends on T037)
- [X] T041 [US2] Implement the slow effect in `src/sim/round.ts`, with the slowdown fields of `Bandit` as defined in `data-model.md` (depends on T038, T040)
- [X] T042 [US2] Add the dynamite thrower, sharpshooter and lasso cowboy to `data/towers.json`, the rider and brute to `data/bandits.json`, and use them in `data/waves.json` (depends on T039, T041)
- [X] T043 [P] [US2] Draw the new towers and bandits, explosions and slowed bandits in `src/web/render.ts`, each recognisable by shape
- [X] T044 [US2] Show price, description and range before buying in `src/web/hud.ts` and `src/web/render.ts` (depends on T043)
- [X] T045 [US2] Balance the files in `data/`, and replace the gunslinger test of T026 in `tests/content/balance.test.ts` with SC-002 to SC-004: two mixed combinations win, no single tower type wins (depends on T042)

**Checkpoint**: The full tactical choice is available.

---

## Phase 6: User Story 3 - Control the pace (P3)

**Goal**: Pause and double speed under the player's control

**Independent Test**: Pause, build, resume and switch speed during a wave.

- [X] T046 [P] [US3] Failing tests in `tests/web/clock.test.ts` for double speed, and in `tests/sim/determinism.test.ts` for building without time passing
- [X] T047 [US3] Add double speed to `src/web/clock.ts` (depends on T046)
- [X] T048 [US3] Add buttons for pause and speed and a pause key in `src/web/hud.ts` and `src/web/main.ts`, with building possible while paused (depends on T047)

- [X] T057 [US3] Add 4x speed: one button goes from 1x to 2x, 4x and back, with failing tests first in `tests/web/clock.test.ts` and `tests/sim/determinism.test.ts`
- [X] T059 [US5] New versions reach an open game by themselves, but never during a battle: `src/web/static/sw.js`, `src/web/update.ts`
- [X] T060 [US5] New versions wait until a run is over or the player asks for them (FR-034), with failing tests first in `tests/web/sw.test.ts`
- [X] T058 [US3] Double all speeds: 1x is as fast as 2x was before, with failing tests first in `tests/web/clock.test.ts`

**Checkpoint**: The outcome is the same at all speeds.

---

## Phase 7: User Story 4 - Correct a mistake (P3)

**Goal**: Sell a tower and use its spot again

**Independent Test**: Build, sell, check the refund and build again.

- [X] T049 [P] [US4] Failing tests for the refund, the free spot, rejected sales, and a shot that lands after the sale, in `tests/sim/selling.test.ts`
- [X] T050 [P] [US4] Failing tests that one tap never sells, in `tests/web/selection.test.ts`
- [X] T051 [US4] Implement the `sell` command in `src/sim/round.ts`, with `RoundSetup.refundShare` and the refund rule as defined in `data-model.md` (depends on T049)
- [X] T052 [US4] Show range and refund of a selected tower and sell in two steps, in `src/web/selection.ts`, `src/web/hud.ts` and `src/web/render.ts` (depends on T050, T051)

**Checkpoint**: All user stories work.

---

## Phase 8: Polish

- [X] T053 Add the measuring mode `?perf` in `src/web/perf.ts`: start the largest wave and show the frame rate
- [X] T054 Owner: measure SC-005 on the PC and the iPhone, and optimise `src/web/render.ts` only if the target is missed (depends on T053). Measured on 2026-12-24 with `?perf`: iPhone 60 frames per second, slowest 1%: 17 ms. PC 59, slowest 1%: 17 to 33 ms. No optimisation needed
- [X] T055 [P] Write `README.md`: what the game is, how to run it and how to change the data
- [ ] T056 Owner: go through all of `specs/001-bank-defense/quickstart.md`, including round length (SC-001), a win on the phone (SC-008) and a friend's first minute (SC-006)

---

## Dependencies & Execution Order

```text
Setup → Foundational → US1 → US5 → US2 → US3 → US4 → Polish
```

- US1 needs the foundation. All other stories need US1.
- US2, US3 and US4 do not need each other. US3 needs the pausing of T029.
- US5 comes second by choice, to find problems with the phone early. T027 comes before it.
- T035 publishes the project. It starts only when the owner gives the go-ahead at that point.

## Parallel Examples

- **Foundational**: T004, T005 and T008
- **US1**: all tests T010 to T016. Later T021 to T024, beside the simulation tasks T017 to T020.
- **US5**: T031, T032 and T034
- **US2**: T037, T038 and T039

Tasks that change `src/sim/round.ts` always run one after the other.

## Implementation Strategy

1. **MVP**: Phases 1 to 3, tasks T001 to T027. Then stop and play. If it is not fun with one tower,
   change that before adding more.
2. **Share**: Phase 4 puts the simple version online.
3. **Extend**: Phases 5 to 7, each followed by a new published version.
4. **Finish**: Phase 8 measures and checks everything.
