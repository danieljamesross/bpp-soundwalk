# Beckenham Place Park Soundwalk

[![CI](https://github.com/danieljamesross/bpp-soundwalk/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/danieljamesross/bpp-soundwalk/actions/workflows/ci.yml?query=branch%3Amaster)
[![Deploy](https://github.com/danieljamesross/bpp-soundwalk/actions/workflows/pages.yml/badge.svg?branch=master)](https://github.com/danieljamesross/bpp-soundwalk/actions/workflows/pages.yml)

A GPS-triggered audio walk through Beckenham Place Park, as an installable web app.
Walk the yellow route on the hand-drawn map and each stage's recording plays as
you arrive. Every stage can also be played by hand from the map or the stage list.

More about the project: [bppsoundwalk.org](http://www.bppsoundwalk.org/).

Version 1 was a PhoneGap/Cordova app for iOS and Android. Version 2 is a
static web app written in TypeScript, with no runtime dependencies, and the
same artwork, audio and route. The
Cordova project is in git history up to commit `3562b65`.

## Running locally

Requires Node 22 (the version CI uses).

```sh
npm install
npm start            # builds into dist/ and serves it on http://localhost:8080
```

While working on the code, run `npm run build:watch` in one terminal, which
rebuilds the scripts on every change, and `npm run serve` in another. Changes
to `public/` need a fresh `npm run build`.

`scripts/build.mjs` copies `public/` into `dist/` and bundles the TypeScript in
`src/` with esbuild. `scripts/serve.mjs` is a tiny static server with
byte-range support, which Safari needs before it will play audio. Any static
server with range support works.

Location needs a secure context: `localhost` is fine, but to try GPS on a phone
the site has to be served over HTTPS.

## Checks

`.github/workflows/ci.yml` runs these on every pull request. They can all be
run locally too, after `npm install`; the browser checks and Lighthouse build
the site first, and test `dist/` served by `scripts/serve.mjs`.

| Command                 | What it checks                                                                                                                                                                                                                                                                                                                                          |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run lint`          | ESLint                                                                                                                                                                                                                                                                                                                                                  |
| `npm run format:check`  | Prettier formatting (`npm run format` fixes it)                                                                                                                                                                                                                                                                                                         |
| `npm run typecheck`     | TypeScript: the app, service worker, tests and Node scripts                                                                                                                                                                                                                                                                                             |
| `npm run test:a11y`     | axe (WCAG 2.2 AA plus best practices) on the intro, the map, the player and every dialog, in phone and desktop layouts. Uses Playwright; run `npx playwright install chromium` once.                                                                                                                                                                    |
| `npm run test:browsers` | Behaviour in Chrome, Firefox and Safari (WebKit), on desktop and on Chrome and Safari phones: loading without errors or sideways overflow, the stage list and player, directions and dialogs, keyboard use, GPS triggers, and (in Chromium) opening offline. Tests are in `tests/browsers/`; run `npx playwright install chromium firefox webkit` once. |
| `npm run lighthouse`    | Lighthouse. Accessibility, best practices and SEO must score 100; performance below 90 only warns, as it is too noisy on CI to gate on.                                                                                                                                                                                                                 |

In CI:

- **Browser tests** run in every engine on Linux, macOS and Windows runners.
  On Linux and Windows each engine is its own job; macOS runs them all in one
  job, since GitHub's macOS runners are often short of capacity. A failing
  test is retried once with a trace, which is uploaded with the results.
- **Caching:** `node_modules` and Playwright's browsers are cached between
  runs (`.github/actions/`).
- **Report:** a last job gathers every job's results into one report
  (`scripts/ci-report.mjs`): a grid of browser tests by OS, accessibility,
  Lighthouse scores, and any failures with their errors. It's shown on the
  run's summary page and posted as a comment on the PR, which each push
  updates rather than adding another.

## Deploying

Pushing to `master` builds the site and publishes `dist/`
to <https://danieljamesross.github.io/bpp-soundwalk/> through
`.github/workflows/pages.yml`: a GitHub Pages project site, which GitHub serves
under the personal site's domain while the two repos deploy independently. It
needs **Settings → Pages → Source** set to "GitHub Actions".

Every path in the app is relative, so it works under any folder. Any other
HTTPS static host that supports byte ranges (which Safari needs for audio)
works too.

## How it works

| File                             | Role                                                                                            |
| -------------------------------- | ----------------------------------------------------------------------------------------------- |
| `public/index.html`              | Intro, map, stage list, player, and the help, credits and directions dialogs                    |
| `public/img/map.svg`             | The original map, with its interactive groups (`offButtN`, `onButtN`, `dirbuttN`, `compass`, …) |
| `src/app/main.ts`                | Entry point: wires up the page and the Begin button                                             |
| `src/app/stages.ts`              | Stage data: titles, coordinates, trigger radii and directions                                   |
| `src/app/state.ts`               | The change notifications each part re-renders on, and the stages reached or played this session |
| `src/app/player.ts`              | Audio: unlocking, fades, the player bar and lock-screen controls                                |
| `src/app/map.ts`                 | Loads the map SVG and turns its groups into labelled buttons                                    |
| `src/app/stage-list.ts`          | The text list repeating every map control                                                       |
| `src/app/gps.ts`                 | Location: arrival detection, status messages and the screen wake lock                           |
| `src/app/dialogs.ts`, `toast.ts` | Directions, instructions and credits; the arrival prompt                                        |
| `src/app/offline.ts`             | Saving the sounds for offline use                                                               |
| `src/worker/sw.ts`               | Service worker: caches the app shell, and serves saved audio with byte ranges                   |

- **GPS triggers.** Each stage plays once per session when you come within its
  radius (25–35 m), provided the reported accuracy is within 60 m. If another
  stage is still playing, the app asks before switching. The status line shows
  the distance to the next stage.
- **Manual triggers.** Tap a numbered stage to play or pause it, or tap a
  signpost for directions. Directions also appear when a track ends. The
  compass turns GPS on and off.
- **Phones.** One gesture-unlocked `<audio>` element lets GPS start sounds on
  its own. Media Session gives lock-screen controls. A screen wake lock is held
  while GPS is on, because browsers pause location tracking when the screen
  locks.
- **Offline.** "Save sounds for offline use" stores all ten tracks (about 19 MB)
  so the walk works without signal or in flight mode. The app shell is cached
  automatically.
- **Accessibility.** The map's controls are keyboard-focusable buttons with
  labels, ordered to follow the route. A text stage list repeats every control
  with large touch targets. The hand-lettered intro, help and credits artwork
  has full text equivalents. Arrivals and state changes are announced to screen
  readers, and motion respects `prefers-reduced-motion`.

## Rebuilding the assets

```sh
npm run build:assets
```

This regenerates `public/audio`, `public/img` and `public/icons` from the
original files in commit `3562b65`. It needs ffmpeg, cwebp and macOS `sips`.
Audio is re-encoded from 320 to 128 kbps AAC (45 MB → 19 MB). The map SVG is
lifted out of the old `index.html` and its coordinates rounded.
