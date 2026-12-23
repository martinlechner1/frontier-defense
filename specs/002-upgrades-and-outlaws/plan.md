# Implementation Plan: Upgrades and New Outlaws

**Branch**: `001-bank-defense` (continued) | **Date**: 2026-12-23 | **Spec**: [spec.md](./spec.md)

## Summary

Towers get levels and specialisations, bandits get optional traits, and the player gets a preview of
the next wave. All of it extends the existing simulation, data files and controls. Selling (US4 of
`001-bank-defense`) is built along the way, because the refund has to include upgrades.

## Technical Context

Unchanged from [001-bank-defense](../001-bank-defense/plan.md): TypeScript, Deno 2.7, no runtime
dependency, Canvas 2D and HTML, Safari on iOS 17 or later, iPhone SE as the smallest screen, 60 frames
per second. There are no open questions.

## Decisions

| Decision | Rationale | Alternative considered |
|----------|-----------|------------------------|
| Each level lists its complete values in `towers.json` | Easy to read and to balance | Factors per level: shorter, but hard to picture |
| Traits are optional fields of a bandit type: `armour`, `healing`, `passengers`, `boss` | New mixtures need no code | One class per outlaw |
| Bounty hunter and rodeo star are optional fields of an effect: `bountyFactor`, `targets` | Reuses the existing effects | Two new kinds of effect |
| The sharpshooter has `"healersFirst": true` | No further controls for the player | Choosing targets by hand, which is out of scope |
| Building, upgrading and selling share one panel, fed by one list of options | One flow for all two-step actions | A second panel for towers |
| Healing happens after shots have landed | A bandit without health is never saved (edge case) | |

## Constitution Check

*Checked before and after design, against constitution 2.0.0.*

| Principle | Result | Evidence |
|-----------|--------|----------|
| I. Specs Approved Before Code | Pass | Approved by the owner on 2026-12-23 |
| II. Test-First Game Rules | Pass | Tests for every rule and edge case come first |
| III. Simulation Apart from Rendering | Pass | Rules only in `src/sim/`. The boundary test stays. |
| IV. Content as Data | Pass | Levels and traits are data and are validated |
| V. Smooth Performance | Pass | More bandits than before in wave 10. Measured with SC-006. |
| VI. Simplicity First | Pass | No dependency, no new screen besides the preview |

## Project Structure

New files: `src/sim/preview.ts`, `src/web/options.ts`, `src/web/figures.ts` (figures, moved out of
`render.ts`), and tests beside the existing ones. Everything else extends existing files.

## Data Model

Additions to the [data model](../001-bank-defense/data-model.md):

- **TowerType**: `upgrade` (level 2) and `specialisations` (exactly two, with id and name). Each holds
  price, description, range, cooldown, flightTime and effect. Optional `healersFirst`.
- **Tower**: `level` (1 to 3), `specialisation`, `stats` (the values in force) and `paid`.
- **BanditType**: `description`. Optional `armour`, `healing` (amount, interval, radius),
  `passengers` (bandit, count) and `boss`. Passengers cannot have passengers themselves.
- **Commands**: `upgrade` (spot, and at level 2 the specialisation) and `sell` (spot).
- **Events**: `healed` (position, radius) and `bossAppeared` (name).

Order within one step: after shots have landed, doctors heal. Then towers shoot.
