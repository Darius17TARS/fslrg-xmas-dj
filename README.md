# FSLRG Christmas Party - DJ screen

A calm, very dim, always-looping pixel-art screen for the DJ room (FSLRG - Fachschaft Luft- und Raumfahrt / Geodaesie, TUM).
Shows the FSLRG logo, "Christmas Party" and the DJ name. Nothing else. Static site: HTML + CSS + JS, no build step, no server code, no network access at runtime.

**Live:** https://darius17tars.github.io/fslrg-xmas-dj/

## Run it on the TV / projector
1. Open the live URL (or open `index.html` locally) in Chrome/Edge/Firefox on the machine that drives the screen.
2. Press **F11** (browser fullscreen), or press **F**, or double-click / click the page. Esc leaves fullscreen.
3. Kiosk mode (recommended, survives all night, hides all browser UI):
   - Chrome / Edge: `chrome --kiosk --autoplay-policy=no-user-gesture-required https://darius17tars.github.io/fslrg-xmas-dj/`
   - Disable the OS screensaver / sleep. The page also asks the browser for a screen wake lock.
4. The page loads once and then makes **no** network requests, so wifi dropping out does not matter. A tiny service worker also caches the files so a reload offline still works.

The mouse cursor is hidden. The picture adapts to any resolution and aspect ratio (1366x768, 1920x1080, 4K, 4:3, 16:10, 21:9, portrait) and always draws at an integer pixel scale, so pixels stay sharp.

## Edit the texts
Open **`config.js`** (the only file you need to touch), change `djName`, `title` or the colours, save, reload the page.
- `brightness` is a global dimmer (default 1.0, peak is about 29 % of full brightness). Lower it if the room is very dark / the projector is bright.
- `snow`, `stars`, `trees`, `satellite`, `rocket` thin out or remove scenery.

If the DJ name is long it is wrapped / shrunk automatically.

## How it works (short)
- Everything is drawn on a ~270-pixel-high canvas and scaled by an integer factor with `image-rendering: pixelated`.
- One loop = **120 s**. Every moving thing is computed from the loop phase `u = (t mod 120) / 120` with whole numbers of cycles, so the end of the loop equals the start exactly and nothing drifts or accumulates.
- Burn-in protection: logo+text, sky and trees each wander a few pixels on their own very slow Lissajous path (periods 17-31 minutes).
- Logo: `logo.png` (from fslrg.de) is redrawn into a pixel grid by `tools/make_logo_bitmap.py` -> `logo-bitmap.js`.
- Font: hand-made 5x7 bitmap font inside `main.js` (no font files).

## Debug / test parameters
`?t=SECONDS` freezes the loop at that time, `&drift=0` switches off the burn-in drift, `&run=1` lets it keep running from `t`.
`window.__renderAt(seconds)` renders a frame at any loop time (used by `tools/seam.py` to check that t=0 and t=120 are identical).
`tools/shoot.py` takes screenshots at several resolutions and prints peak / 99.9th-percentile / mean brightness.
