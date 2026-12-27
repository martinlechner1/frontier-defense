# Implementation Plan: Twin Forks

**Spec**: [spec.md](./spec.md) | **Date**: 2026-12-27

## Approach

A map may have a `secondTrail`. It is as long as the first one and ends at the same point, which the game checks when it
loads its data. So "furthest along" still means "closest to the bank", and aiming needs no new rule.

| File | What it does |
|------|--------------|
| `src/sim/content.ts` | `secondTrail`, with its checks |
| `src/sim/trail.ts` | `trailsOf(map)`: one or two trails |
| `src/sim/round.ts` | Every outlaw knows its trail. They take turns, counted over the whole battle. `bossTrail` tells the next one of a boss |
| `src/sim/reach.ts` | With two trails, the average of both, as each outlaw only rides along one |
| `src/web/render.ts` | Draws both trails as one, the sign for the boss and the signpost |
| `src/web/scenery.ts` | The river valley |
| `scripts/ai/view.ts` | The AI sees how much of both trails a tower reaches |

## Finding a fair layout

With long forks and a short shared stretch, twice to three times as much gold was stolen as on the other maps: early
in a battle, every tower sees only half of the outlaws. Therefore the trails meet after about a third of the way, and
the strong spots are at the shared stretch.

## Constitution Check

| Principle | |
|-----------|---|
| I. Spec approved | Yes, on 2026-12-27 |
| II. Test-first | `tests/sim/two_trails.test.ts`, before the rules |
| III. Simulation apart | The rules know nothing about drawing. The same battle always goes the same way |
| IV. Content as data | The second trail is data |
| V. Performance | Trails are drawn once per battle. Per frame, only the sign is new |
| VI. Simplicity | At most two trails, of the same length. No new dependency |
