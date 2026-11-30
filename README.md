# Beckenham Place Park Soundwalk

A GPS-triggered audio walk through Beckenham Place Park, as an installable web app.
Walk the yellow route on the hand-drawn map and each stage's recording plays as
you arrive. Every stage can also be played by hand from the map or the stage list.

More about the project: [bppsoundwalk.org](http://www.bppsoundwalk.org/).

Version 1 was a PhoneGap/Cordova app for iOS and Android. Version 2 is a
dependency-free static web app with the same artwork, audio and route. The
Cordova project is in git history up to commit `3562b65`.

## Running locally

```sh
npm start            # http://localhost:8080
```

`scripts/serve.mjs` is a tiny static server with byte-range support, which Safari
needs before it will play audio. Any static server with range support works.

Location needs a secure context: `localhost` is fine, but to try GPS on a phone
the site has to be served over HTTPS.

## Deploying

`public/` is the whole site, with no build step. Pushing to `master` deploys it
to GitHub Pages through `.github/workflows/pages.yml`. To use it, set
**Settings → Pages → Source** to "GitHub Actions". Any HTTPS static host works too.

## How it works

| File                 | Role                                                                                                 |
| -------------------- | ---------------------------------------------------------------------------------------------------- |
| `public/index.html`  | Intro, map, stage list, player, and the help, credits and directions dialogs                         |
| `public/js/app.js`   | Stage data (titles, coordinates, trigger radii, directions), map wiring, player, GPS, offline saving |
| `public/sw.js`       | Service worker: caches the app shell, and serves saved audio with byte ranges                        |
| `public/img/map.svg` | The original map, with its interactive groups (`offButtN`, `onButtN`, `dirbuttN`, `compass`, …)      |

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
