# Data Model: An AI That Shows Which Strategies Win

## Player

What every AI can do. The report and all measurements use only this (FR-010).

| Part | Meaning |
|---|---|
| `travel(run)` | The next stop |
| `decide(run)` | A choice at the current stop, with a tower type if one is needed, or riding on |
| `buy(round, run)` | The next purchase in battle, or keeping the money |
| `chance(run, round?)` | The estimate from 0 to 1. The current AI only has one on the overworld |

## Branch

| Field | Meaning |
|---|---|
| `from` | A copy of a run, and of its battle if one is under way |
| `change` | The one thing that differs: an action, a gain, or a rule for the rest of the run |
| `result` | Won or not, vault, stop reached, towers by damage |

Branches of a group have the same `from`. Copies MUST NOT share anything that changes.

## Brain (`brain.json`)

| Field | Meaning |
|---|---|
| `game` | Fingerprint of `data/` and `src/sim/`. If it differs from the game, every answer says so |
| `inputs` | Names of all inputs. An AI only plays a game with exactly the same ones. The training carries over what it knows |
| `weights` | Rounded, about 150 KB |
| `trained` | Hours, runs, branches and the win rate on the test runs |

A training state (`training/state.json`, not in the repository) holds this and the state of the learner. The examples
are not saved, as new ones take only a few minutes. It is written to a new file first and then renamed, so that an
interruption never leaves half a file.

## Finding

| Field | Meaning |
|---|---|
| `about` | Tower, buff, bonus, pair, kind of stop, or rule |
| `when` | Early (stops 1 to 7) or late (8 to 15) |
| `effect` | Change of the chance of winning in percentage points |
| `certainty` | Range that contains the real value in 95 of 100 cases |
| `pairs` | How many pairs of runs it comes from |
| `kind` | `measured` or `estimated` |
| `verdict` | `stands out`, `normal` or `too close to tell` |

Only `measured` findings may stand out (FR-008).

## Seeds

Training, test runs, and the runs of the report use separate ranges, so that no result comes from known runs.
