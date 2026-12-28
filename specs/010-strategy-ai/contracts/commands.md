# Commands

All of them use at most 10 threads, need no connection and can be interrupted.

| Command | What it does |
|---|---|
| `deno task ai:night [hours]` | Trains from the last saved state, tests, and creates the report. 10 hours if nothing is given |
| `deno task ai:report [minutes]` | Creates only the report, with the best AI there is. `--player current` uses the old one |
| `deno task ai:try "towers.nitro.effect.amount=73"` | Tries out one or more changes on the same runs with and without them |

- A change names the file, the id of the entry, and the field. Unknown names and values that the game would not accept
  stop the command with the same message that the game shows for faulty data.
- `ai:try` never writes to `data/`. It prints the win rate before and after, how certain that is, which upgrades
  gained or lost, and that the answer is provisional, as the AI has not trained with the change.
- `ai:night` prints one line every 10 minutes and ends with the path of the report.
- If the game has changed since the training, all three say so first.
