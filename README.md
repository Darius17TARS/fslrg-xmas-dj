# FSLRG Christmas Party - DJ screen

A calm, very dim, always-looping pixel-art screen for the DJ room (FSLRG - Fachschaft Luft- und Raumfahrt / Geodaesie, TUM).
Shows the FSLRG logo, "Christmas Party" and the DJ name. Nothing else. Static site: HTML + CSS + JS, no build step, no server code, no network access at runtime.

**Live:** https://darius17tars.github.io/fslrg-xmas-dj/
**Demo** (every animation in 2 minutes, tiny "DEMO" label): https://darius17tars.github.io/fslrg-xmas-dj/?demo
**With microphone reactivity:** https://darius17tars.github.io/fslrg-xmas-dj/?mic (can be combined: `?demo&mic`)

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

## Planes
An airliner crosses about every 4 minutes (alternating direction and height, faint contrail, softly breathing nav lights) and an SR-71 Blackbird about every 8 minutes (faster, faint exhaust). They fly in the upper sky, behind the text. Switch them off with `airliner: false` / `sr71: false` in `config.js`.

## Demo mode (`?demo`)
Same scene, clock runs 4x so the 2-minute demo cycle shows the satellite (every 30 s), the rocket (every 30 s), two airliner passes, two SR-71 passes, twinkling, all snow layers, and the slow burn-in drift (sped up 60x). A tiny dim "DEMO" label sits in the top-left corner. Without `?demo` the calm production loop runs.

## Microphone reactivity (optional, off by default)
Enable with `?mic` in the URL or `mic: true` in `config.js` (`?mic=0` forces it off). The page listens through the browser microphone (analysis only, nothing is recorded, sent or played back) and reacts very gently, heavily smoothed (0.35 s attack, 1 s release, so it breathes with the music and never flashes):
- bass: the ground line and the tree outlines glow a little, snow drifts up to ~50 % faster
- mids/highs: the stars brighten a little; overall level: the logo ring brightens a little
Everything is capped at the normal peak brightness (the same colours as the DJ name), so the screen never gets brighter than in normal mode. The levels are auto-normalised, so it works with any mic gain. If the permission is denied, there is no microphone or no sound, the screen simply stays in normal mode (no error shown).

**Grant the mic permission once:** open the page, click the lock / tune icon left of the address bar -> Site settings -> Microphone -> Allow (or accept the prompt that appears when the page loads). Chrome remembers it for this site. Browsers may keep audio suspended until the first click or key press, the page resumes it automatically on the first click / key press, so click once after loading.
**Kiosk without prompts (Chrome / Edge):**
`chrome --kiosk --autoplay-policy=no-user-gesture-required --use-fake-ui-for-media-stream https://darius17tars.github.io/fslrg-xmas-dj/?mic`
(`--use-fake-ui-for-media-stream` auto-accepts the mic prompt for the default input device. To pick the right input (audio interface / mixer line-in / room mic) set it as the system default input.) Alternative without that flag: Chrome policy `AudioCaptureAllowedUrls`.
Use a mic or a line-in that hears the music. Don't route the mic to the speakers, the page never plays anything.

## How it works (short)
- Everything is drawn on a ~270-pixel-high canvas and scaled by an integer factor with `image-rendering: pixelated`.
- One loop = **480 s (8 min)**. The calm scenery repeats every 120 s and is computed from the phase `u = (t mod 120) / 120` with whole numbers of cycles; the plane passes are fixed events inside the 480 s window and are fully off-screen at its start and end, so the end of the loop equals the start exactly and nothing drifts or accumulates.
- Burn-in protection: logo+text, sky and trees each wander a few pixels on their own very slow Lissajous path (periods 17-31 minutes).
- Logo: `logo.png` (from fslrg.de) is redrawn into a pixel grid by `tools/make_logo_bitmap.py` -> `logo-bitmap.js`.
- Font: hand-made 5x7 bitmap font inside `main.js` (no font files).

## Debug / test parameters
`?t=SECONDS` freezes the loop at that time, `&drift=0` switches off the burn-in drift, `&run=1` lets it keep running from `t`.
`window.__renderAt(seconds)` renders a frame at any loop time (used by `tools/seam.py` to check that t=0 and t=480 are identical). With `?demo`, `?t=` is in loop seconds of the demo schedule. `tools/planes_shots.py` captures every plane pass, `tools/mic_test.py` tests the mic with Chromium's fake audio device, `tools/make_planes.py` regenerates `planes-sprites.js`.
`tools/shoot.py` takes screenshots at several resolutions and prints peak / 99.9th-percentile / mean brightness.
