# Implementation Plan: Longer Battles and Wanted Bosses

**Branch**: `main` | **Date**: 2026-12-24 | **Spec**: [spec.md](./spec.md)

## Summary

Mostly data: more waves for each gang in `data/gangs.json`, and seven bosses in `data/bandits.json`. Two
small rules are new: groups that join the last wave of a wanted gang, and health that grows with the stop.

## Constitution Check

| Principle | Result |
|-----------|--------|
| I. Approved specs | Approved on 2026-12-24 |
| II. Test-first rules | Tests for joining the last wave, health and validation come first |
| III. Simulation apart | Rules in `src/sim/`, figures and poster in `src/web/` |
| IV. Content as data | Waves, bosses and their health are data |
| V. Performance | `?perf` measures the new largest wave |
| VI. Simplicity | Bosses are ordinary bandit types with the traits that already exist |

## Design

- **`wanted` of a gang**: groups like those of a wave. They join the last wave if the gang is wanted. One
  of them is the boss, others can be his escort.
- **`bossHealth` of a stop**: multiplies the health of wanted bosses. The gang leader does not need it, as
  he waits only at the hideout.
- **Health of a single bandit**: `Bandit.maxHealth`, as it is no longer the same for a whole type. The
  health bar and doctors use it.
- **Saved runs**: a run whose battles have other numbers of waves than the game data does not fit.
- **Figures**: a boss is the larger figure of his kind with his own hat, clothes and colours.

## Balance

Same method and target as in `003-overworld`: 35 to 55 percent of the simulated runs win.

Measured on 2026-12-24 with the shipped values:

- 38 percent of 330 simulated runs win (29 to 43 percent per series). Most lost runs end at the hideout.
- None of the eight single lines of upgrades wins at the hideout.
- The waves of a won run take 27 to 30 minutes at 1x speed. Building time comes on top.
- The largest wave has 149 outlaws, up to 56 of them at once: 59 frames per second on the PC.

To get there, the bounty hunter, the nitro and the tunnel blaster became weaker, the starting cash of the
first five stops higher, and wanted gangs and towns give $100 more for the vault.
