# Tasks: Upgrades and New Outlaws

**Input**: [spec.md](./spec.md), [plan.md](./plan.md). Tests for game rules are written first.

## Phase 1: Foundation

- [X] T001 Failing tests for the new fields in `tests/sim/content.test.ts`, then extend `src/sim/content.ts`

## Phase 2: US1 - Upgrade and specialise towers (P1) 🎯 MVP

- [X] T002 [P] [US1] Failing tests for upgrading, specialising and their rejections in `tests/sim/upgrades.test.ts`
- [X] T003 [P] [US1] Failing tests for selling and the refund in `tests/sim/selling.test.ts` (also T049 of 001)
- [X] T004 [US1] Implement `upgrade`, `sell`, `bountyFactor` and `targets` in `src/sim/round.ts`
- [X] T005 [P] [US1] Failing tests for the options of a spot in `tests/web/options.test.ts` and for the selection in `tests/web/selection.test.ts`
- [X] T006 [US1] Implement `src/web/options.ts`, and use it in `src/web/selection.ts`, `src/web/hud.ts` and `src/web/main.ts`
- [X] T007 [US1] Show level and specialisation by shape in `src/web/figures.ts` and `src/web/render.ts`

## Phase 3: US2 to US4 - New outlaws and the gang leader (P1, P2)

- [X] T008 [US3] Failing tests for armour, healing, passengers and healers first in `tests/sim/traits.test.ts`
- [X] T009 [US3] Implement the traits in `src/sim/round.ts`
- [X] T010 [US3] Draw the new outlaws in `src/web/figures.ts`
- [X] T011 [US2] Failing tests for the order of arrival in `tests/content/order.test.ts`, then change `data/bandits.json` and `data/waves.json`
- [X] T012 [US4] Announce new outlaws and the gang leader in `src/web/hud.ts`

## Phase 4: US5 - See what is coming (P2)

- [X] T013 [US5] Failing tests in `tests/sim/preview.test.ts`, then `src/sim/preview.ts`
- [X] T014 [US5] Show the preview in `src/web/hud.ts` and `src/web/index.html`

## Phase 5: Balance and checks

- [X] T015 Balance the files in `data/` and test SC-001 to SC-005 in `tests/content/balance.test.ts`
- [X] T016 Check all screens upright and in landscape
- [ ] T017 Owner: play, and measure SC-006 and SC-007

## Dependencies

T001 comes first. US1 and the outlaws both change `src/sim/round.ts` and follow one after the other.
T015 needs everything before it.
