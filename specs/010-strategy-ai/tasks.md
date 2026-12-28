# Tasks: An AI That Shows Which Strategies Win

**Plan**: [plan.md](./plan.md). Tests come before the code they check. `[P]` can be done at the same time as others.

## Phase 1: Foundation

- [X] T001 Failing tests in `tests/ai/branch.test.ts`: copies of battles (`Branch.from` in data-model.md) and runs end like the original, and changing one leaves the other
- [X] T002 `scripts/ai/branch.ts`: copies battles and runs, and plays a run on from any point
- [X] T003 `scripts/ai/player.ts`: what every AI can do (`Player` in data-model.md), and the current AI in this form. Failing test first: it plays a run exactly as `runner.ts` does
- [X] T004 [P] Failing tests in `tests/ai/changes.test.ts`, then `scripts/ai/changes.ts`: changed game values, never written to `data/`, with the messages of the game for wrong ones

## Phase 2: User Story 1 - Understand what wins (P1), with the current AI

**Independent test**: The report exists, and the old Powder keg stands out in it.

- [X] T005 [US1] Failing tests in `tests/ai/measure.test.ts` with made-up results: finds the real effect where comparing runs with and without something would be wrong, gives its certainty, and says "too close to tell" (`Finding.verdict`)
- [X] T006 [US1] `scripts/ai/measure.ts` (`Finding` in data-model.md)
- [X] T007 [US1] `scripts/ai/experiments.ts`: gains, forks, towns, pairs, rules and strategies as groups of branches, played by `worker.ts`
- [X] T008 [US1] `scripts/ai/report.ts` and `scripts/ai/page.ts`: the page and its numbers in `reports/`
- [ ] T009 [US1] SC-003: reports with the old Powder keg, and with another upgrade made 30 percent stronger
- [X] T010 [US1] The page on a phone and on the PC, light and dark

## Phase 3: User Story 2 - One player for the whole run (P1)

**Independent test**: The current and the new AI play the same 1,000 runs.

- [X] T011 [P] [US2] Failing tests in `tests/ai/net.test.ts`: slopes like the numerically calculated ones, learns a simple rule, and the short way for one changed tower gives the same result
- [X] T012 [US2] `scripts/ai/net.ts`
- [X] T013 [P] [US2] Failing tests in `tests/ai/thinker.test.ts`: later waves, mysteries and bets do not change what the AI sees
- [X] T014 [US2] `scripts/ai/view.ts`
- [X] T015 [US2] `scripts/ai/thinker.ts`: judges every option (`Player`)
- [X] T016 [US4] Failing test: a training that goes on after an interruption keeps its state. Then `scripts/ai/night.ts` with the state and `brain.json` (`Brain` in data-model.md)
- [X] T017 [US2] Proof: one hour of training. **Decision point**: at least 40 percent and still improving
- [X] T018 [US2] Up to three nights. **Decision point**: SC-001. *Met after two nights: 82.6 against 69.1 percent of 1,000 runs, a difference of 13.5 points (±3.6)*
- [X] T019 [US1] The report with the new AI: turning points and other options in the example runs, SC-002, SC-004. *The three strongest are the same in two reports, and the estimate is right to about 5 points where the AI expects 50 percent or more*

## Phase 4: User Story 3 - Try out a change (P2)

- [ ] T020 [US3] `scripts/ai/try.ts`
- [ ] T021 [US3] Compare an answer with a full training afterwards

## Phase 5: Clean up

- [ ] T022 Remove the old AI once SC-001 is met (FR-014), and move the tests and `balance.ts` to the new one
- [ ] T023 The built game is the same as before (FR-015)
- [ ] T024 Owner: read the report (SC-006), and set the new target for difficulty

## Order

Phase 1, then 2, then 3. T020 needs only phases 1 and 2. Each phase leaves something that works by itself: the report
after phase 2, the better AI after phase 3.
