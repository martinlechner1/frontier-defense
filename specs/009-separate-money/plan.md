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

`scripts/ai/balance.ts` lets the trained player play 1,000 runs, changes the health of late stops and the
bounties in the hideout, trains the player again, and repeats this until all targets are met and 1,000 other runs
confirm it. On 2026-12-24, after the first playtest:

| | Before the playtest | Target | Now (two sets of 1,000 runs, 7 maps) |
|---|---|---|---|
| Trained player wins | 91 percent | 75 (72 to 78) | 73 and 73 |
| Late skirmishes without a loss | 97 | none, follows from the others | 95 and 95 |
| Late wanted gangs without a loss | 96 | 75 (70 to 80) | 76 and 74 |
| Hideout without a loss | 94 | 80 (75 to 85) | 82 and 82 |
| Cash left before the last wave of the hideout | $2,700 | $350 (250 to 450) | $287 and $306 |

After that, the overworld became more varied, an eighth map came, and the last waves changed (FR-025 to FR-029 of
008). 525 runs with the same trained player, `wantedStrength` 1.32 instead of the final 1.33:

| | Before the last waves changed (152 runs) | Now |
|---|---|---|
| Trained player wins | 71 percent (±7) | 70 (±4) |
| Stolen in a skirmish, early / middle / late | $54 / $66 / $20 | $70 / $74 / $40 |
| Stolen by a wanted gang, early / middle / late | $350 / $177 / $79 | $247 / $135 / $57 |

The owner then found the wanted gang at stop 9 too strong. Three gangs that first appear around stop 8 had sudden
jumps in waves 5 to 10, just when the health of all outlaws rose as well. Those waves are now smoother (fewer brutes,
doctors and coaches, a few more bandits at the beginning), and health at stops 8 to 10 rises more slowly. Wanted
gangs at stop 9, every possible gang against the same towns:

| | Before | Now |
|---|---|---|
| Stolen, trained player | $189 (120 battles) | $68 (105) |
| Stolen, trained player with random upgrades | $341 (110) | $200 (70) |
| Vault emptied, with random upgrades | 16 percent | 7 |
| Trained player wins the run | 70 (±4) | 76 (±6, 217 runs) |

On 2026-12-25 the owner found the Powder keg "over powered quite a bit". Average gold left in the vault after the same
192 battles, with the lasso and one more upgrade: Shotgun Pete $502, Powder keg $476, Nitro $252. Its damage is now
42 instead of 45 and its radius 1.5 instead of 1.6, which leaves $416. The trained player, which relies on it more than
on any other upgrade, now wins 68 percent (±6, 259 runs) and thus about what SC-002 asks for or slightly less. A damage of
40 with a radius of 1.45 led to 56 percent (±6, 271 runs), also after more training.

- A first attempt with 88 percent for skirmishes and 65 for wanted gangs did not converge in 8 rounds. Late
  battles that hard only leave about 60 percent of won runs.
- Bounties that shrink from the first stop on made the beginning harder: 44 instead of 33 percent of random runs
  ended by the third stop. So they only shrink from the fourth stop on.
- With the luck of a run drawn anew part by part, the offered upgrades and the gangs decide most, maps and
  events little.
- The waves of a won run take 42 minutes on average (204 runs), as it now has 10 battles instead of 9. The test
  allows 45, so that 20 of the 65 minutes of SC-003 of 008 remain for building and choosing. How long people
  really take for that has not been measured.
- A player arrives in town with about 195 nuggets, and everything there costs about 425 (SC-001).
