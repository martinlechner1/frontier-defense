# Implementation Plan: Branching Overworld

**Date**: 2026-12-24 | **Spec**: [spec.md](./spec.md)

## Constitution Check

| Principle             | Result                                                                         |
| --------------------- | ------------------------------------------------------------------------------ |
| I. Approved specs     | Approved on 2026-12-24                                                         |
| II. Test-first rules  | `overworld`, `run` and `content` tests come before the code                    |
| III. Simulation apart | Rules in `src/sim/`, the scrolling map and its figures in `src/web/`           |
| IV. Content as data   | Events in `data/events.json`, prices, gold and frequencies in `data/run.json`  |
| V. Performance        | The overworld is HTML and SVG and only drawn after a tap                       |
| VI. Simplicity        | No new dependency. One kind of choice serves battles, towns, camps and events  |

## Creating the overworld (`src/sim/overworld.ts`)

1. **Trails**: five routes walk from the first row to the last towns on 5 lanes. Each step goes straight on or
   to a neighbouring lane, but never across an existing trail. The first three routes start on different
   lanes. Where routes share a stop, trails meet and split.
2. **Kinds**: drawn at random with the frequencies from the data. Then stops that break a rule (FR-004 to
   FR-006 and FR-025) are drawn again until every trail follows all rules. For the number of battles it is enough to
   know the shortest and the longest way through each stop, so not every trail has to be looked at.
3. **Offers**: drawn until the guarantees hold (FR-007). The check follows a player who always takes the
   first offer of a battle. What they own is reduced to how often each upgrade of the second row was
   offered, so there are few different states per stop.

Each battle takes a map that was not used by the last battle on any way there, and one that the row has used
least. So two battles in a row, and two battles after a split, are never on the same one. Gangs take turns
within a row.

## Choices (`src/sim/run.ts`)

`choicesAt` lists what can be taken at a stop, `choose` takes one of them. A choice has a cost in vault
gold, gains, and maybe a bet. A town stays open until the player leaves it. Every other stop ends with one
choice. A cost must be smaller than the vault.

After a battle and in a camp there are always two choices. If one is already owned, another upgrade steps
in, then a bonus, then gold.

## Wanted gangs (change on 2026-12-24)

- `wantedStrength` multiplies the health instead of the number of outlaws. More outlaws would also bring
  more bounties, which makes a battle hardly harder.
- `Run.buffs` lists pairs of a tower type and a buff from `data/run.json`. `statsIn` applies them, so shots,
  options and the panel all use the same numbers. The luck of the stop decides, so closing the game changes
  nothing.
- `skirmishStrength` does the same for skirmishes and ambushes. It was added when the owner found normal
  waves too easy. More health for all outlaws would have hit the hideout as well.
- `waveGrowth` makes outlaws tougher during a battle. Without it, a player who buys well lost nothing after
  the third wave of a skirmish: more outlaws also bring more bounties, which pay for the next tower. It
  covers the whole battle instead of each wave, so that 8 waves and 15 waves end equally tough.
- `finale` changes only the last waves (FR-029). It is multiplied with the fourth power of the progress, so half
  way through a battle a sixteenth of it counts. Changing `waveGrowth` for each kind of battle made the
  middle waves harder as well: the trained player won 47 to 55 percent of runs instead of about 70.

## Display (`src/web/`)

- The map is larger than the screen, scrolls along the way and opens at the player's place.
- Stops out of reach are faded, those within reach are clear, and the next ones are highlighted.
- Camps and mysteries get their own figures. A mystery shows what it was once the player has been there.

## Balance

15 entries for cash and strength, one per row. The simulated players choose trails, purchases and events
at random but sensibly. Targets: SC-003 and SC-004.

Fewer outlaws hardly make a battle easier, as they also bring fewer bounties. So the outlaws got about a
tenth less health instead, and the hideout became stronger than the rows before it.
