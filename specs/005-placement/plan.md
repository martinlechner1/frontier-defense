# Implementation Plan: Placement That Matters

**Branch**: `001-bank-defense` (continued) | **Date**: 2026-12-24 | **Spec**: [spec.md](./spec.md)

## Summary

A new trail with a hairpin in `data/map.json`. Only data and tests change, no code of the game.

## Constitution Check

All six principles hold: the spec is approved, the measurements are tested first, the map is data, and
nothing is added to the simulation, the display or the dependencies.

## Design

- The trail runs along the top, turns back below itself and turns once more towards the bank. The two
  upper lanes are 2.5 units apart, so that spots between them are 1.25 from both. A range of 2.1, the
  shortest in the game, covers 3.4 units of each.
- `stretches(map, spot, range)` in `tests/content/play.ts` measures the trail in range, separately for
  each stretch. Tests check FR-001 to FR-003 for the shipped map and later for every battle map.
- Balancing happens together with `004-interest` (T005 there).
