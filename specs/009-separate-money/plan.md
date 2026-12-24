# Implementation Plan: Money Apart from the Vault

**Spec**: [spec.md](./spec.md)

## Rules (`src/sim/`)

- `Run.nuggets` is the money for towns and events. `Run.vault` is only the life of the run.
- `finishBattle` pays the player and returns what it paid, so that the dialog after a battle shows exactly
  that. A battle is clean if the vault holds as much as before.
- A `Choice` has a `cost` in nuggets. Some events also take gold (`fromVault`). `obstacleTo` tells why a
  choice cannot be taken, and is used by the rules, the screen and the simulated players alike.
- The gunsmith's offer is a `buff` without a tower. `Choice.towers` lists the possible types, and `choose`
  needs one of them.
- `brokenRules` in `overworld.ts` counts the towns on the way to and from each stop, so that every trail
  passes at least one (FR-007).

## Screen (`src/web/`)

- Nuggets are written as ◆120, vault gold and cash as $120. The overworld always shows both the vault and the
  nuggets.
- The gunsmith opens a second dialog with all tower types and a way back.
- Lists with four or more entries use two columns in landscape.

## Data

`run.json` has `gold` (what fills the vault), `nuggets` (what is earned) and `prices`. In `events.json`, a
choice can have `nuggets` and `gold`. Bets always pay nuggets.

## Saved runs

A run without nuggets does not fit any more. The player is told, and a new run starts.

## Balance

Measured with `scripts/ai` on runs that no training used:

- The trained player wins 91 percent (545 runs), the random one 8 percent (878 runs).
- With the luck of a run drawn anew part by part, the offered upgrades and the gangs decide most, maps and
  events little. More than a third of all losses came from wanted gangs at the third stop. They now start at
  the fourth.
- A player arrives in town with about 210 nuggets, and everything there costs about 440 (SC-001). The trained
  player buys upgrades in 29 percent of its visits, a bonus in 34, a buff in 53 and the doctor in 20 (SC-003).
