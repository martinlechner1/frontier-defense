# Implementation Plan: An AI That Shows Which Strategies Win

**Spec**: [spec.md](./spec.md) | **Date**: 2026-12-25 | **Research**: [research.md](./research.md)

## Summary

A small neural network estimates the chance of winning the run. For every decision, the AI looks at what the game
would be like after each possible action and takes the one with the highest estimate. It learns from its own runs, and
above all from **branches**: a run is copied in the middle, goes on in several ways, and the results are compared. The
report uses the same branches to measure what every upgrade, buff and decision is worth. It is built first and works
with the current AI as well.

## Technical Context

- **Language**: TypeScript with Deno 2.7, as the rest of the project
- **New dependencies**: none (research 4)
- **Storage**: files. The trained AI is in the repository, training states and reports are not
- **Tests**: `deno task test`, plus measurements for the success criteria
- **Runs on**: the owner's PC (6 cores, 12 threads, 15 GB of memory, no usable graphics card), without a connection
- **Speed today**: about 4 runs per second with 10 threads

## Constitution Check

| Principle | Result |
|---|---|
| I. Specs approved before code | Approved on 2026-12-25 |
| II. Test-first game rules | No rule changes. Copying a battle or run is written test-first, as every result depends on it |
| III. Simulation apart from rendering | Everything uses only `src/sim/`. The same seed leads to the same run (FR-005) |
| IV. Content as data | Changes to try out are given as data and never written to `data/` (FR-012) |
| V. Smooth performance | Nothing of this is part of the game (FR-015). A test compares the built files |
| VI. Simplicity first | No dependency. The current AI is removed when the new one is better (FR-014) |

No violations, before and after the design.

## How it works

**One estimate, asked at two places.** The *run part* sees the overworld: vault, nuggets, unlocks, buffs, bonuses and
the way ahead. The *battle part* sees the same and in addition the map, all towers, cash, wave and the next wave. Both
answer the same question, the chance of winning the run, and the battle part learns from what the run part says about
the situation after the battle. That is how a purchase in wave 3 is judged by its effect on the whole run (FR-001).

**Decisions.** Overworld choices are carried out on a copy and judged there. A bet counts with its odds. In battle the
AI decides before every wave, and during a wave whenever something new becomes affordable. The options are every
building, upgrade, training and sale that it can pay for, and keeping the money.

**Learning.** Nine threads play, one learns:

1. Play a run with the newest state. Now and then, pursue a random goal and save for it, so that expensive plans are
   tried as well.
2. In moments that are not decided yet, copy the battle or run, try up to six options, and play each to its end.
3. Learn the chance of winning from the results, and from each group of branches which option was how much better.
4. Every 10 minutes, save the state (US4). Every 30 minutes, play 300 fixed test runs. The best state is kept.

## Structure

```text
scripts/ai/
├── branch.ts      copies battles and runs and plays them on
├── player.ts      what every AI can do (FR-010), and the current AI in this form
├── view.ts        what a player can see, as numbers (FR-002, FR-003)
├── net.ts         the network and how it learns
├── thinker.ts     the new AI: judges every option with the network
├── night.ts       trains, tests and creates the report (US4)
├── try.ts         tries out a change (US3)
├── measure.ts     what something is worth, from branches (FR-007, FR-008)
├── report.ts      collects the findings (replaces the current report.ts)
├── page.ts        writes the page
└── brain.json     the trained AI, with the version of the game it knows
reports/           pages and their numbers, not in the repository
tests/ai/          branch, view, net, measure, report
```

`pool.ts`, `worker.ts`, `battles.ts`, `variations.ts` and `balance.ts` stay. When SC-001 is met, `fighter.ts`,
`train.ts`, `train-runs.ts`, `habits.json`, `values.json`, `luck.ts`, `variance.ts` and the scripts that compare the
old players are removed, unless something else still needs them.

## What the report measures

| Part | How |
|---|---|
| Upgrades, buffs, bonuses | At random moments of random runs, early and late: the same run goes on once with it and once with another choice that is possible there |
| Combinations | The network names the most striking pairs. Four branches each (neither, one, the other, both) confirm them |
| Strategies | Won runs are grouped by the towers that did most of the damage. Each group is then played on purpose on the same runs, which gives its real win rate |
| Route and nuggets | Branches at every fork and town, sorted by vault, nuggets and stop |
| Battles | Branches with other purchases, and whole runs in which the AI may not save, train, sell or gets no interest |
| Turning points | Decisions with the largest distance between the best and the second-best option, and the stops where the chance falls most |
| Example runs | Three wins with different strategies, one narrow win and one loss |

Something stands out if it is confirmed by complete runs and lies far from its alternatives: too strong, hardly ever
worth it, or without it hardly any run is won. Findings that are too close to call are listed as such.

## Time for one night (10 hours)

| Hours | What |
|---|---|
| 7 | Training: about 2 million branches of battles or about 90,000 runs, or a mix of both |
| 0.5 | 1,000 test runs for the new AI and the current one |
| 2.5 | Report: about 70,000 branches of runs. Most go to the findings, so that these get certain |

With 600 pairs of runs, a difference is certain to about 5 percentage points, with 1,500 to about 3.

## Order and decision points

1. **Report with the current AI.** Includes the test with the old Powder keg (SC-003). *Useful at once.*
2. **Proof**, one hour of training. It goes on only if the new AI, which starts from nothing, wins at least 40 percent
   and is still getting better. The current one wins about 70, a player who learned nothing 2. Otherwise the owner
   hears what was tried, and what I suggest.
3. **Nights**, at most three. After each, the owner gets the report and the comparison (SC-001).
4. **Trying out changes** (US3), then removing the old AI and setting the new target for difficulty with the owner.

## Risks

| Risk | What helps |
|---|---|
| Single purchases have small effects and get lost in the luck of a run | Branches differ only in this one decision, so the rest of the luck cancels out |
| Most battles are decided early, and branches then teach nothing (69 percent in the test) | Branches start where the estimate is between 5 and 95 percent |
| The AI never finds plans that need saving | Random goals with saving |
| It gets worse while it learns | The best state is kept, measured on fixed test runs |
| Judging many options takes too long | Only one tower changes per option, so most of the calculation is shared |
| It forgets how to play from bad situations | A part of the runs starts with random upgrades and a damaged vault |
