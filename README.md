# Frontier Defense

A tower defense game in the wild west, for the browser on phones and PCs. Ride from stop to stop,
defend the banks along the way and unlock better gunmen, until you face the gang leader at his hideout.

## Run it

You need [Deno](https://deno.com) 2.

| Command | What it does |
|---------|--------------|
| `deno task dev` | Serves the game on port 5180 and rebuilds it after changes |
| `deno task check` | Checks format, lint rules and types |
| `deno task test` | Runs all tests, including simulated runs for the balance |
| `deno task test:browser` | Plays the game in Chromium and WebKit, the engine of iPhones, at the sizes of several phones |
| `deno task browsers` | Downloads both browsers. Needed once before the browser tests. |
| `deno task build` | Builds the game into `dist/` |

Add `?perf` to the address to measure the frame rate during the largest wave. Every push to `main` tests
the game and publishes it to GitHub Pages, where it can be added to the home screen and played offline.

## Where things are

| Folder | Content |
|--------|---------|
| `data/` | Towers, outlaws, gangs, maps, events and the values of a run. Change these to balance the game. |
| `src/sim/` | The rules of the game, without any graphics |
| `src/web/` | Drawing and controls |
| `specs/` | What the game should do and why, one folder per feature |
