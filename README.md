# FSLRG Christmas Party - DJ screen

A calm, very dim, always-looping pixel-art screen for the DJ room (FSLRG - Fachschaft Luft- und Raumfahrt / Geodaesie, TUM).
Shows the FSLRG logo, "Christmas Party" and the DJ name. Nothing else. Static site: HTML + CSS + JS, no build step, no server code, no network access at runtime.

**Live:** https://darius17tars.github.io/fslrg-xmas-dj/
**Demo** (every animation in 2 minutes, tiny "DEMO" label): https://darius17tars.github.io/fslrg-xmas-dj/?demo
**Microphone:** on by default on the plain URL; `?mic=0` turns it off (combine demo + mic: `?demo&mic`)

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
- `brightness` is a global dimmer (default 1.5 = peak about 44 % of full brightness; 1.0 = about 29 %; allowed 0.1-1.5). Lower it if the room is very dark / the projector is bright.
- `snow`, `stars`, `trees`, `satellite`, `rocket` thin out or remove scenery.

If the DJ name is long it is wrapped / shrunk automatically.

## Planes
An airliner crosses about every 4 minutes (alternating direction and height, faint contrail, softly breathing nav lights) and an SR-71 Blackbird about every 8 minutes (faster, faint exhaust). They fly in the upper sky, behind the text. Switch them off with `airliner: false` / `sr71: false` in `config.js`.

**Head-on airliner (every 30 minutes):** once per loop a tiny dot appears at the centre of the logo and an airliner grows straight towards you, centred on the logo, through 12 hand-built pixel sprites (head-on silhouette with wings, engines and a T-tail, landing lights that gently brighten, never flash). In the last ~5 s of the ~28 s pass it climbs up and out over the top of the frame. It is drawn above the logo but never on top of the text pixels, so the DJ name stays readable. `headOnPlane: false` in `config.js` switches it off.

## Demo mode (`?demo`)
Same scene, clock runs 4x so the 150-second demo cycle (600 loop-seconds) shows the satellite (every 30 s), the rocket (every 30 s), two airliner passes, two SR-71 passes, the head-on airliner (30 s), twinkling, all snow layers, and the slow burn-in drift (sped up 60x). A tiny dim "DEMO" label sits in the top-left corner. Without `?demo` the calm production loop runs.

## Microphone reactivity (ON by default)
The plain URL asks for the microphone on load (`mic: true` in `config.js`). Add `?mic=0` to force it off. The page listens through the browser microphone (analysis only, nothing is recorded, sent or played back) and reacts very gently, heavily smoothed (0.15 s attack, 0.6 s release, so it breathes with the music and never flashes):
- bass: the ground line and the tree outlines glow, the trees lean (pixel-snapped), the ground line ripples like an equalizer, snow gusts sideways and falls faster, the DJ name hops 1 pixel on strong beats
- mids/highs: the stars brighten and bob; they also add shorter waves to the ground line
- overall level: the logo and its interior glow, a dashed halo ring around the logo breathes out and slowly turns, the satellite nudges
Everything is capped at the DJ name's colour, so the screen never gets brighter than its normal peak. When the sound stops, the scene settles back to the exact normal loop (the snow finishes its current cycle first, about a minute). The levels are auto-normalised, so it works with any mic gain. If the permission is denied, there is no microphone or no sound, the screen simply stays in normal mode (no error shown).

**Grant the mic permission once:** open the page, click the lock / tune icon left of the address bar -> Site settings -> Microphone -> Allow (or accept the prompt that appears when the page loads). Chrome remembers it for this site. Browsers may keep audio suspended until the first click or key press, the page resumes it automatically on the first click / key press, so click once after loading.
**Kiosk without prompts (Chrome / Edge):**
`chrome --kiosk --autoplay-policy=no-user-gesture-required --use-fake-ui-for-media-stream https://darius17tars.github.io/fslrg-xmas-dj/?mic`
(`--use-fake-ui-for-media-stream` auto-accepts the mic prompt for the default input device. To pick the right input (audio interface / mixer line-in / room mic) set it as the system default input.) Alternative without that flag: Chrome policy `AudioCaptureAllowedUrls`.
Use a mic or a line-in that hears the music. Don't route the mic to the speakers, the page never plays anything.

## How it works (short)
- Everything is drawn on a ~270-pixel-high canvas and scaled by an integer factor with `image-rendering: pixelated`.
- One loop = **1800 s (30 min)**. The calm scenery repeats every 120 s and is computed from the phase `u = (t mod 120) / 120` with whole numbers of cycles; the plane passes (7 airliners, 4 SR-71s, 1 head-on airliner) are fixed events inside the 1800 s window and are fully off-screen at its start and end, so the end of the loop equals the start exactly and nothing drifts or accumulates.
- Burn-in protection: logo+text, sky and trees each wander a few pixels on their own very slow Lissajous path (periods 17-31 minutes).
- Logo: `logo.png` (from fslrg.de) is redrawn into a pixel grid by `tools/make_logo_bitmap.py` -> `logo-bitmap.js`.
- Font: hand-made 5x7 bitmap font inside `main.js` (no font files).

## Debug / test parameters
`?t=SECONDS` freezes the loop at that time, `&drift=0` switches off the burn-in drift, `&run=1` lets it keep running from `t`.
`window.__renderAt(seconds)` renders a frame at any loop time (used by `tools/seam.py` to check that t=0 and t=1800 are identical). With `?demo`, `?t=` is in loop seconds of the demo schedule. `tools/planes_shots.py` captures every plane pass, `tools/mic_test.py` tests the mic with Chromium's fake audio device, `tools/make_planes.py` regenerates `planes-sprites.js`.
`tools/shoot.py` takes screenshots at several resolutions and prints peak / 99.9th-percentile / mean brightness.

## Instagram icon + handle
`instagram` in `config.js` shows a small dim pixel-art Instagram icon (rounded-square outline, lens circle, small dot top-right) followed by the handle, default `"@specific.impulse"`. The handle is drawn exactly as typed: the bitmap font now has lowercase a-z (plus `@`, `.` and `_`). Set it to `""` to hide both the icon and the handle. It is one centred line near the bottom, placed automatically between the trees and above the ground line on every aspect ratio (on 4:3 / narrow screens the letter spacing tightens a little so it fits between the inner trees). It uses the dim `mid` colour (dimmer than the DJ name) and drifts with the ground for burn-in protection.

## Calm logo area
Most snowflakes are not drawn inside a soft elliptical zone around the logo, title and DJ name, so fewer things cross the logo. Trees sway with the sound slowly (own envelope: attack 0.6 s, release 1.5 s, sway ~0.16 Hz) and are not moved by the ground ripple.
