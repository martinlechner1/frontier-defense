# Research: Bank Defense (First Playable Version)

**Date**: 2026-12-23 | **Plan**: [plan.md](./plan.md)

## 1. Game engine or plain canvas

- **Decision**: No engine. The map is drawn with the browser's Canvas 2D, and the controls are HTML.
- **Rationale**: The game draws fewer than 100 simple moving shapes. An engine would mainly add
  physics, scenes and asset loading that the spec does not need. HTML buttons bring touch handling
  and text layout for free.
- **Alternatives considered**: *Phaser* is proven for this kind of game, but it is a large dependency
  whose own game loop would have to be kept away from the simulation. *PixiJS* draws faster, which is
  not needed at this scale. It remains the fallback if SC-005 is missed. *Godot web export* has a much
  larger download, which works against SC-007.

## 2. Toolchain

- **Decision**: Deno for everything: type checking, tests, formatting and `deno bundle`.
- **Rationale**: Deno 2.7.14 is installed, while Node and npm are not. A trial on 2026-12-23 showed
  that it can type-check browser code, run tests and bundle an HTML page with JSON data.
- **Alternatives considered**: *Vite with Node* is the common choice, but adds a second runtime and
  many packages. *No bundler* would mean many small downloads and separate handling of the data files.

## 3. Time and determinism

- **Decision**: The simulation advances in steps of 1/60 s. The web layer collects elapsed time and
  runs as many steps as are due: 120 per second at 1x speed, two or four times as many at 2x and 4x,
  none while paused. At most 0.25 s is made up per frame. Seconds in the game data are therefore half a
  second on the screen at 1x.
- **Rationale**: The result depends only on the content and on which command was given at which step.
  A higher speed and 30 or 120 frames per second therefore cannot change the outcome.
- **Details**: Waves are fully defined by data, so no random source is built. If one is ever needed, it
  has to be seeded (Principle III). The simulation uses only basic arithmetic and square roots, which
  give the same result in every browser.
- **Alternatives considered**: *Variable time steps* are simpler but make results depend on the frame
  rate.

## 4. Shots

- **Decision**: Every tower type has a fixed flight time. A single shot takes effect on its target if
  the target is still there on landing. Dynamite is aimed at the point the target will have reached on
  landing at its current speed.
- **Rationale**: This covers the edge cases of the spec without collision detection. Aiming ahead is
  easy because the trail is fixed, and without it dynamite would always land behind riders.
- **Alternatives considered**: *Flying projectiles with collision* cost more code and add nothing the
  player would notice.

## 5. Screen layout

- **Decision**: The map measures 16 x 9 units and is always fully visible. In landscape, a narrow
  column of controls stands beside it. On an upright screen, x and y are swapped, so that the map
  measures 9 x 16 units, and the controls form a row below it. Figures and texts are never turned. Space next to a notch is left free.
- **Rationale**: In Safari on an iPhone SE, roughly 320 of the 375 points of height remain. The map is
  then about 569 points wide, which leaves about 98 for the controls. One map unit is about 35 points.
  Upright, about 550 of 667 points of height remain, which gives about 30 points per unit. A touch
  area of 45 points then equals 1.5 units, so the validation requires building spots to be at least
  1.5 units apart.
- **Alternatives considered**: *Landscape only, with a request to turn the phone* was the first plan.
  The owner's first test on a phone was upright, and friends will likely do the same. *The landscape
  map on an upright screen* is too small to tap.
- **Checked**: The owner confirmed on 2026-12-23 that the layout and the taps work on their iPhone. In
  Brave, held upright, the page there measures about 393 x 642 points. The heights for the iPhone SE
  remain estimates, as no such device was available.

## 6. Touch behaviour

- **Decision**: Pointer events for mouse and touch alike. Browser gestures are switched off on the
  game area. Selecting a spot only opens the choices, and a second tap on a clearly separate button
  buys or sells.
- **Rationale**: One code path for both kinds of input, and FR-028 follows from the flow itself.

## 7. Turning the phone

- **Decision**: Both directions are supported, and the web app manifest allows any. Only the display
  changes. The simulation does not know how the phone is held.
- **Rationale**: Compatibility tables list `screen.orientation.lock()` as unsupported in Safari on iOS,
  so the game could not enforce one direction anyway.
- **Sources**: [caniuse](https://caniuse.com/wf-screen-orientation-lock),
  [web features explorer](https://web-platform-dx.github.io/web-features-explorer/features/screen-orientation-lock/)

## 8. Offline play and updates

- **Decision**: A small hand-written service worker stores all files of one version on the first visit
  and serves them from there. A new version is loaded in the background and waits there. The page
  changes to it by itself only before the first stop of a run. During a run, the overworld offers it with a
  button. The service worker remembers which version is in use, as browsers would otherwise change to the new
  one as soon as the game is closed, which phones do by themselves. The first solution, waiting until the game
  has been closed, kept old versions on phones for days. The second one reloaded the page between battles.
- **Rationale**: Code and data always come from the same version, and no run is interrupted, changes its
  balance halfway, or is lost because it does not fit a new version.
- **Known limits**: Safari deletes stored data of websites that are not used for seven days. Home
  screen apps are meant to be exempt, although some developers reported losses in 2021 and 2022. The
  worst case is that the game needs a connection once more.
- **Sources**: [WebKit bug 232302](https://bugs.webkit.org/show_bug.cgi?id=232302),
  [WebKit bug 237350](https://bugs.webkit.org/show_bug.cgi?id=237350),
  [WebKit storage policy](https://webkit.org/?p=14403)

## 9. Frame rate on the iPhone

- **Decision**: The canvas is drawn at no more than twice the CSS resolution. The unchanging map is
  drawn once and reused. A measuring mode (`?perf`) starts the largest wave and shows the frame rate.
- **Rationale**: These are the two cheapest and most effective measures. Anything further needs a
  measurement first (Principle V).
- **Known limits**: iOS deliberately limits pages to 30 frames per second in Low Power Mode, and to
  about 60 by default on 120 Hz screens.
- **Source**: [WebKit bug 215745](https://bugs.webkit.org/show_bug.cgi?id=215745)

## 10. Hosting

- **Decision**: GitHub Pages, published by a GitHub Actions workflow after all tests pass. All paths in
  the game are relative because the page is served from a subfolder.
- **Rationale**: Free, with a fixed HTTPS address, which offline play requires.
- **Condition**: On GitHub's free plan the repository has to be **public**. The owner agreed to this on
  2026-12-23.
- **Alternatives considered**: *Cloudflare Pages* and *Netlify* can publish from a private repository
  but need another account. Only the deployment workflow would differ.
- **Source**: [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)

## 11. Checking the balance

- **Decision**: Tests play whole rounds without graphics, using scripted strategies: no towers, one
  tower type only, and several mixed combinations.
- **Rationale**: SC-002 and SC-003 can be proven this way.
- **Known limit**: SC-004 cannot be proven completely, because not every order of building can be
  tried. The test builds the single tower type on the best spots as early as the cash allows. A player
  might still find a better way.

## 12. Tests in real browsers

- **Decision**: Playwright plays the finished game in Chromium and WebKit at the sizes of several phones, before
  every release. The tests run with `deno test`, like all others. The owner agreed to this on 2026-12-26.
- **Rationale**: Three bugs reached players although all tests passed, as they only exist in a browser: a battle map
  that vanished at certain heights, wrong sizes after turning the phone, and prices of another tower in the panel.
  The tests fail in the published versions that had these bugs.
- **Why a new dependency**: Deno has no browser. WebKit is the engine of all browsers on iPhones, and there is no
  other way to test it without a Mac.
- **Known limit**: They are the engines, not the phones. The bars of the browser, its translation and the updates of
  a game that is already installed still have to be checked on a phone.
- **Alternatives considered**: *Remote control of an installed Chrome* needs no dependency but cannot test WebKit.
