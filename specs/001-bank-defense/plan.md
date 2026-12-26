# Implementation Plan: Bank Defense (First Playable Version)

**Branch**: none created yet (spec directory `001-bank-defense`) | **Date**: 2026-12-23 | **Spec**: [spec.md](./spec.md)

## Summary

A web tower defense game with one map, 10 waves and four towers, playable by touch on phones and by
mouse on desktop computers. The game rules are a plain TypeScript simulation without any browser
code. A thin web layer draws the map on a canvas and uses ordinary HTML buttons for the controls. The
result is a folder of static files that also works offline. The game ships without any third-party
runtime dependency. Reasons and alternatives are in [research.md](./research.md).

## Technical Context

**Language/Version**: TypeScript, with Deno 2.7 for type checking, tests, formatting and bundling

**Primary Dependencies**: None at runtime. Development only: `@std/assert` (tests), `@std/http`
(local file server) and `playwright` (browser tests, see section 12 of research.md).

**Storage**: None. Game content is JSON, built into the bundle. The service worker caches the game
files for offline play.

**Testing**: `deno test` for the simulation, content, clock and selection logic. Playwright
checks in Chromium and WebKit that everything has its place and size on phones. Look and feel are checked by
playing, following [quickstart.md](./quickstart.md).

**Target Platform**: Safari on iOS 17 or later, and current versions of Chrome on Android and of
Firefox, Chrome, Edge and Safari on the desktop. Smallest screen: iPhone SE (2nd and 3rd generation),
375 x 667 points, held upright or in landscape, less the height of the browser bar.

**Project Type**: Static web application

**Performance Goals**: 60 frames per second in the largest wave on the owner's PC and iPhone. Playable
map within 5 seconds on a mobile connection.

**Constraints**: Offline after the first visit, static hosting only, upright and landscape on phones, touch areas
of at least 7 mm (45 CSS pixels on the iPhone SE)

**Scale/Scope**: 1 map, 10 waves, 4 tower types, 3 bandit types, about 12 towers and up to about 60
bandits at once

## Constitution Check

*GATE: checked before research and again after design, against constitution 2.0.0.*

| Principle | Before research | After design | Evidence |
|-----------|-----------------|--------------|----------|
| I. Specs Approved Before Code | Open | Pass | The owner approved the spec on 2026-12-23, after this plan was drafted and before any implementation. |
| II. Test-First Game Rules | Pass | Pass | All rules are in `src/sim/` and testable with `deno test`. Each rule starts with a failing test. |
| III. Simulation Apart from Rendering | Pass | Pass | `src/sim/` imports nothing from `src/web/` and uses no browser API. Fixed step of 1/60 s. No randomness is needed in this version. |
| IV. Content as Data | Pass | Pass | Five JSON files with validation that names the file and the entry: [game-data.md](./contracts/game-data.md). |
| V. Smooth Performance | Pass | Pass | A measuring mode runs the largest wave. It is measured on the PC and the iPhone before the feature is done. |
| VI. Simplicity First | Pass | Pass | No engine, no UI framework and no runtime dependency. |
| Platform, Offline, Sharing | Pass | Pass | Static files, service worker, home screen icon. Browsers and smallest screen are named above. |
| Assets | Pass | Pass | All art is drawn by the project's own code. No third-party assets. |

There are no violations to justify.

## Project Structure

### Documentation (this feature)

```text
specs/001-bank-defense/
├── spec.md
├── plan.md              # This file
├── research.md          # Decisions and alternatives
├── data-model.md        # Entities, states and the order of events in a step
├── quickstart.md        # How to run and check the game
├── contracts/
│   ├── game-data.md     # Format of the JSON files
│   └── simulation.md    # Interface between simulation and web layer
├── checklists/requirements.md
└── tasks.md             # Created later by /speckit-tasks
```

### Source Code (repository root)

```text
data/
├── bandits.json
├── map.json
├── round.json           # Starting cash, vault and refund share
├── towers.json
└── waves.json
src/
├── data.ts              # Brings the JSON files into the bundle
├── sim/                 # Game rules, no browser code
│   ├── content.ts       # Content types and validation
│   ├── round.ts         # Round state, commands and the fixed step
│   └── trail.ts         # Position on the trail for a given distance
└── web/
    ├── index.html
    ├── style.css
    ├── main.ts          # Start, wiring and data error screen
    ├── clock.ts         # Real time to simulation steps, pause and speed
    ├── selection.ts     # Two-step building and selling
    ├── render.ts        # Canvas: map, towers, bandits, shots
    ├── hud.ts           # HTML: cash, vault, wave, buttons, result
    └── static/          # Icons, web app manifest, service worker template
scripts/
├── build.ts             # Bundle, copy static files, generate the service worker
└── dev.ts               # Build on changes and serve to the local network
tests/
├── sim/                 # One file per group of rules
├── web/                 # clock and selection
└── content/             # Shipped data: tower roles, balance (SC-002 to SC-004)
.github/workflows/
└── deploy.yml           # Check, test, build, publish
deno.json
```

**Structure Decision**: One project with two source folders. The folder boundary is the boundary that
Principle III asks for, and a test checks that `src/sim/` does not import from `src/web/`.

## Order of Work

Each slice leaves the game playable:

1. **US1 with touch from the start**: simulation, map, gunslinger, waves, vault, win and loss, and a
   layout that fits the iPhone SE, upright and in landscape.
2. **US5**: publishing by link, offline play, home screen, automatic pause.
3. **US2**: dynamite thrower, sharpshooter, lasso cowboy, rider and brute, then balancing.
4. **US3 and US4**: pause and double speed, selling.

US5 comes before US2 because problems with the phone are cheapest to fix while the game is small.

## Risks

| Risk | Response |
|------|----------|
| `deno bundle` is marked experimental | The Deno version is fixed in the deployment workflow. Only `scripts/build.ts` would change if esbuild had to be used directly. |
| A home screen app on iOS may not share the cache of Safari, so its first start may need a connection | Tested on the iPhone in slice 2. If it does, US5 scenario 5 needs a small spec change, with the owner's approval. |
| iOS shows only 30 frames per second in Low Power Mode | The simulation speed does not depend on the frame rate. SC-005 is measured with Low Power Mode off. |
| The browser bar makes the map small on an iPhone SE | Checked in slice 1 before further display work. Without the bar, from the home screen, there is more room. |

## Complexity Tracking

Not needed: the Constitution Check has no violations.
