# Implementation Plan: Guided Practice Battle

**Spec**: [spec.md](./spec.md) | **Date**: 2026-12-26

## Approach

The guide only reads the battle and what the player has selected, and says which hint fits now. It never sends a
command, so the battle cannot change because of it (FR-008).

| File | What it does |
|------|--------------|
| `src/sim/reach.ts` | How much of the trail a spot reaches. Moved from the tests, as the hints need it now |
| `src/web/guide.ts` | The practice battle, and which hint comes next. No page, so it can be tested |
| `src/web/bubble.ts` | Shows a hint next to its target. `placeBubble` finds the place and can be tested |
| `src/web/render.ts` | Tells where a spot is on the screen, and draws the arrows along the trail for hint 1 |
| `src/web/howto.ts`, `main.ts` | One page for new players, practice and all pages behind "?" |

## Decisions

- **The state decides, not a list of steps.** In every frame, the guide looks at towers, cash, wave and selection.
  So it does not matter in which order or where the player builds, a sold tower brings its hint back, and a hint that
  makes no sense is left out (FR-001). Only one thing has to be remembered: that the first hint was read.
- **"Next" on the first hint.** A tap anywhere closes it, but somebody new would look for a button, and "Skip" must
  not be the only one.
- **Taps go through the bubble**, except for its buttons (FR-003). The bubble prefers the side of its target where it
  covers the least of the target, the open panel and the news (FR-004).
- **Places in percent of the game.** Phones that show the desktop site are zoomed, and browsers disagree about pixels
  there.
- **The practice is a battle without a run.** It uses the same rules and the same screen, but its end never reaches
  `finishBattle`, and nothing of it is saved (FR-008). It is a real first battle, always the same one, with two waves.
  It is on the prairie, against ordinary bandits. Both are set by name, as a new map or gang changes what every run
  draws.

## Constitution Check

| Principle | |
|-----------|---|
| I. Spec approved | Yes, on 2026-12-26 |
| II. Test-first | The order of the hints and the place of the bubble. The rules of the game do not change |
| III. Simulation apart | `reach.ts` is pure geometry. The guide is part of the web code |
| IV. Content as data | No new values. The hints name the first tower of the game data |
| V. Performance | The hints measure a few elements per frame, only in the practice. Checked with SC-004 |
| VI. Simplicity | No new dependency |

## Checks

- A simulated player who does exactly what the hints say loses nothing (SC-001).
- In both browser engines, on phones in both directions and a PC: every hint is visible and covers nothing it points at
  (FR-004). Following and skipping the practice needs no more taps than SC-002 allows, and leaves the run unchanged.
