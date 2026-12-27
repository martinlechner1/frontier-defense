# Implementation Plan: Four New Maps

**Spec**: [spec.md](./spec.md) | **Date**: 2026-12-27

## Approach

Maps are data, so the rules of the game do not change. Four entries in `data/maps.json` and four new sceneries in
`src/web/scenery.ts` are enough. Everything else already takes the maps from the data.

| File | What it does |
|------|--------------|
| `data/maps.json` | The four maps |
| `src/sim/content.ts` | Accepts the sceneries `snow`, `swamp`, `street` and `ranch` |
| `src/web/scenery.ts` | Draws them |
| `src/web/render.ts` | The range circle gets a dark edge, as white alone cannot be seen on snow (FR-006) |
| `tests/content/map.test.ts` | FR-002, and crossings of trails that do not run along the axes |

## Finding fair spots

How hard a map is mostly depends on how much trail all its spots reach together. The old maps have 58 to 66 map
units. Spots are searched by the rules of the spec with this sum in mind. The trained player then fights the same
battles on every candidate and on the old maps, and the closest one is checked again on 300 runs that were not used
for the search (SC-001).

## Constitution Check

| Principle | |
|-----------|---|
| I. Spec approved | Yes, on 2026-12-27 |
| II. Test-first | The rules for spots are tests on the data, changed before the maps |
| III. Simulation apart | No change to the simulation |
| IV. Content as data | Trails, spots and colors are data |
| V. Performance | Scenery is drawn once per battle, not in every frame |
| VI. Simplicity | No new dependency |
