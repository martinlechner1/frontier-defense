# Quickstart: Running and Checking the Game

The commands work. Checks for stories that are still open in [tasks.md](./tasks.md) do not work yet.
Expected behaviour is defined in [spec.md](./spec.md).

## Requirements

- Deno 2.7
- For the phone checks: an iPhone in the same network as the PC

## Commands

| Command | Result |
|---------|--------|
| `deno task check` | Formatting, lint and types are correct |
| `deno task test` | All tests pass, including content and balance |
| `deno task dev` | Builds on every change, serves the game on port 5180 and prints the address for the phone |
| `deno task build` | Writes the finished game to `dist/` |

## Checks on the desktop

1. **Win and loss (US1)**: Start a round, build nothing and start waves until the vault is empty. The
   loss shows the wave reached. Play again and win with a mix of towers. The win shows the gold saved.
2. **Towers (US2)**: Build each tower and watch it against each bandit type.
3. **Pace (US3)**: Pause with the key, build a tower, resume, and switch to double speed.
4. **Selling (US4)**: Sell a tower and build another on the same spot. The refund is 70 percent.
5. **Data error (FR-027)**: Set a tower's range to -3 in `data/towers.json`. Tests and build fail and
   name the file and the entry. With `deno task dev`, the game shows the error. Undo the change.

## Checks on the iPhone

Over the local network, everything except offline play can be checked. Offline play needs HTTPS and
therefore the published page.

1. **Layout**: Upright and in landscape, the whole map and all controls are visible in Safari without
   scrolling. Turn the phone during a wave. The round continues unchanged.
2. **Touch**: Play a full round. Tap quickly and with two fingers. Nothing zooms, and nothing is bought
   or sold by accident (SC-008).
3. **Pause**: Lock the phone during a wave, then switch to another app. The game is paused each time
   and continues only when told to.
4. **Offline (published page)**: Add the game to the home screen, switch on flight mode and start it.
   Then repeat after having started it from the home screen once with a connection. Note whether the
   first attempt already works (see the risks in [plan.md](./plan.md)).
5. **Loading time**: Switch off Wi-Fi and open the link in a private tab. The map is playable within
   5 seconds (SC-007).

## Measuring performance (SC-005)

Open the game with `?perf` on the PC and on the iPhone, with Low Power Mode off. The largest wave
starts by itself. The average is 60 frames per second and there is no visible stutter. Record the
result, device and date in the pull request or commit message.

## Check with a friend

Send the link without an explanation. The first tower is built and the first wave started within one
minute (SC-006).
