# Tasks: Interest on Saved Cash

**Input**: [spec.md](./spec.md), [plan.md](./plan.md). Tests for game rules are written first.

- [X] T001 [US1] Failing tests for the rule in `tests/sim/interest.test.ts` and for its values in `tests/sim/content.test.ts`
- [X] T002 [US1] Implement the rule in `src/sim/content.ts` and `src/sim/round.ts`, with values in `data/round.json`
- [X] T003 [US2] Failing tests for `interestLost` in `tests/web/options.test.ts`, then `src/web/options.ts`
- [X] T004 [US2] Show the next payment, the cost of a purchase and the payment in `src/web/hud.ts`
- [X] T005 [US3] Balance `data/` and test SC-001 to SC-005 in `tests/content/balance.test.ts`, measure SC-007
- [X] T006 Check all screens upright and in landscape
- [ ] T007 Owner: play and judge SC-006
