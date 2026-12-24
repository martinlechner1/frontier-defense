# Implementation Plan: Overworld

**Branch**: `001-bank-defense` (continued) | **Date**: 2026-12-24 | **Spec**: [spec.md](./spec.md)

## Summary

Built in two parts, as agreed with the owner:

1. **Tower tree** (User Story 2): the two base towers and everything they can become, inside the
   current round with all upgrades available. The owner can try the towers before the overworld
   exists.
2. **Overworld** (all other stories): stops, unlocks, the travelling vault, the saved run and
   further battle maps.

## Technical Context

Unchanged from `001-bank-defense`: TypeScript, Deno, Canvas 2D and HTML, no new dependency.

## Constitution Check

| Principle             | Result                                                                            |
| --------------------- | --------------------------------------------------------------------------------- |
| I. Approved specs     | Approved on 2026-12-24, including the tower tree                                  |
| II. Test-first rules  | `upgrades`, `multi_hit`, `fire` and `content` tests come first                    |
| III. Simulation apart | Rules in `src/sim/`, figures and panel in `src/web/`                              |
| IV. Content as data   | The whole tree is in `data/towers.json`                                           |
| V. Performance        | Fires are few and checked twice per second. Measured with the last wave in part 2 |
| VI. Simplicity        | One recursive type replaces the type, its level 2 and its two specialisations     |

## Design of part 1

- **Tree**: every tower may have a list `upgrades` of further towers, each with all its values. The
  outer list of `data/towers.json` holds the towers that can be built. As the tree is nested, every
  path begins at a base tower (FR-022), and there can be no loops. Ids are unique in the whole tree.
- **Rules**: `{ kind: "upgrade", spot, tower }` replaces the type of a built tower. `Tower.type`
  holds all current values, so `stats` and `specialisation` disappear. `level` counts the steps from
  the base.
- **Several hits** (FR-023): `targets` on `damage`, as it already exists on `slow`. Each bandit
  takes the full damage.
- **Fire wagon**: `fire: { amount, interval, duration }` on `blast`. The ground burns within the
  radius of the blast. Every hit of the fire counts as a hit, so armour works against it. Fires go
  out when the wave ends.
- **Tunnel blaster**: `ignoresArmour` on `blast`.
- **Display**: every tower gets its own figure or colour. The sign shows level 2 or level 3.
- **Balance**: the target stays the one the owner approved: 5 to 15 percent of random build orders
  win, and no defence of a single line of the tree does. It is only a first version, as part 2
  splits the 10 waves into short battles.

## Design of part 2

### Data

`data/waves.json`, `data/map.json` and `data/round.json` are replaced:

| File         | Content                                                                                                                                              |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `maps.json`  | At least four battle maps: `id`, `name`, colours, trail and spots. All keep the rules of `005-placement`.                                            |
| `gangs.json` | Who attacks: `name`, five waves, and the stops `from` and `to` at which the gang appears.                                                            |
| `run.json`   | Vault, refund, interest, and for each of the 6 stops the starting cash and the strength. Also the number of waves, the gold rewards and the bonuses. |

The number of outlaws in a wave is multiplied by the strength of the stop, except for bosses. So the
difficulty of the whole run is set with few numbers (FR-006, FR-018).

### Rules (`src/sim/`)

- **Battle**: `createRound(content, battle)`. A battle has a map, waves, cash, vault, interest and
  the unlocked upgrades. The rest of the round rules stay as they are. A locked upgrade is rejected.
- **Overworld** (`overworld.ts`): `createOverworld(content, seed)` gives the stops in 6 columns of
  two or three, the last one with only the hideout. The same seed always gives the same overworld
  (FR-005). It draws again until all rules hold on **every** path: at least three battles, at least
  two upgrades of level 2 and one of level 3 on offer, and an answer to armour before the first
  armoured outlaw (FR-003, FR-009, FR-021). All stops of a column share a map, so two battles in a
  row never do.
- **Run** (`run.ts`): the path, the vault, the unlocks and what the player can do next. Commands:
  travel, finish a battle, take a reward, give up.
- **Rewards**: a stop offers one or more **lines** of the tree, for example Marksman and then
  Buffalo hunter. The player gets the next step of the line that is still locked. So an upgrade of
  level 3 is only ever offered when its level 2 is unlocked, whatever the path (acceptance scenario
  4 of US2).

| Stop        | Reward                                               |
| ----------- | ---------------------------------------------------- |
| Skirmish    | One unlock: the next step of a line, or a bonus      |
| Wanted gang | The choice between two lines, and gold for the vault |
| Town        | The choice between gold for the vault and one unlock |

If everything on offer is already unlocked, the stop gives gold instead.

### Web layer (`src/web/`)

- **Overworld screen**: trails as SVG, stops as buttons, so that touch, mouse and keyboard all work.
  It runs from left to right, also on upright screens (since `008-branching-overworld`).
- **Saved run** (`save.ts`): one entry in `localStorage`, written after every step and deleted when
  the run ends (FR-013, FR-014). When it is read, all names in it are checked against the game data.
- The battle screen stays. Its result leads to the reward and back to the overworld.

### Balance

A run is simulated with random paths, rewards and build orders (`tests/content/player.ts`). Target: such
a player wins 35 to 55 percent of all runs, no matter whether they prefer wanted gangs, avoid them or
choose freely (SC-004). Reached: 45 percent of 374 runs.

The first version reached 17 percent. After playing it on 2026-12-24, the owner found it "very hard" and
the armoured outlaws far too strong. Three things changed:

- **Armour**: 20 took 90 percent off a gunslinger's shot, so that paths without a hard hitter had no
  answer. It is now 5, and a test limits it to half of such a shot. Only the boss keeps 20.
- **Boss**: he steals 500 instead of 800, so that a vault that is not quite full survives one mistake.
- **Cash and strength**: more starting cash and fewer outlaws at the first stops. Fewer outlaws alone
  hardly help, as they also bring fewer bounties.
