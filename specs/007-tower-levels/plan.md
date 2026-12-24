# Implementation Plan: Tower Levels and Visible Stats

**Branch**: `main` | **Date**: 2026-12-24 | **Spec**: [spec.md](./spec.md)

## Summary

A new command `train` raises the level of a tower. What a tower can do is calculated from its type and
its level in one place, `src/sim/levels.ts`. The panel shows the result as numbers.

## Constitution Check

| Principle | Result |
|-----------|--------|
| I. Approved specs | Approved on 2026-12-24 |
| II. Test-first rules | Tests for training, validation, options and stats came first |
| III. Simulation apart | Rules in `src/sim/`, stats as text and stars in `src/web/` |
| IV. Content as data | Prices per type in `towers.json`, gains for all types in `run.json` |
| V. Performance | Stats are calculated only when a tower changes |
| VI. Simplicity | No new dependency. One list of gains instead of separate values for 15 types |

## Design

- **`training` of a tower type**: the prices of level 2 and 3.
- **`levels` in `run.json`**: factors for damage (or the duration of slowing) and range.
- **`Tower.stats`**: range, cooldown and effect at the current level. Shooting uses only these.
- **Shots per second** are shown at 1x speed, which runs two seconds of the game data per second.
- **Upright phones**: the panel is as wide as the screen, as the map is often narrower.

## Balance

Same method and target as in `006-longer-battles`. The simulated players now train towers that cannot
become another type. Measured on 2026-12-24:

- About 38 percent of 480 simulated runs win. Without training it would be 20 percent.
- None of the eight single lines of upgrades wins at the hideout, trained or not, and neither does a
  base tower alone.
- About $220 stays unspent at the hideout. Before, it was about $1,400.

To get there, all stops have more outlaws, the gang leader has more health, and the double barrel, fan
shooter and fire wagon do less damage at level 1.
