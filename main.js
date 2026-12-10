/* FSLRG Christmas Party - DJ screen. Pure canvas pixel art, no dependencies, no network.
   Loop: every animated thing is a function of u = (t mod LOOP) / LOOP, using only INTEGER cycle counts,
   so frame(u=0) === frame(u=1) and nothing ever accumulates. Burn-in drift is a separate, very slow Lissajous. */
(function () {
  'use strict';

  var LOOP = 120;                         // seconds, one seamless loop
  var TAU = Math.PI * 2;
  var TARGET_ROWS = 270;                  // logical canvas is ~270 px on its short side
  var FRAME_MS = 45;                      // ~22 fps is plenty for slow pixel art

  /* ---------- config ---------- */
  var DEFAULTS = {
    djName: 'Specific Impulse', title: 'Christmas Party', brightness: 1,
    colors: { ice: '#304a4b', accent: '#4a2c28', bg: '#020304' },
    snow: 1, stars: 1, trees: true, satellite: true, rocket: true
  };
  var CFG = (function () {
    var u = (typeof window.FSLRG_CONFIG === 'object' && window.FSLRG_CONFIG) || {};
    var c = {}, k;
    for (k in DEFAULTS) c[k] = (u[k] === undefined || u[k] === null) ? DEFAULTS[k] : u[k];
    c.colors = {};
    for (k in DEFAULTS.colors) c.colors[k] = (u.colors && u.colors[k]) || DEFAULTS.colors[k];
    c.djName = String(c.djName); c.title = String(c.title);
    c.brightness = Math.max(0.1, Math.min(1.5, Number(c.brightness) || 1));
    c.snow = Math.max(0, Math.min(3, Number(c.snow))); if (isNaN(c.snow)) c.snow = 1;
    c.stars = Math.max(0, Math.min(3, Number(c.stars))); if (isNaN(c.stars)) c.stars = 1;
    return c;
  })();

  /* ---------- url params (debug / verification only) ---------- */
  var params = (function () {
    var o = {};
    try { new URLSearchParams(location.search).forEach(function (v, k) { o[k] = v; }); } catch (e) {}
    return o;
  })();
  var T_OVERRIDE = (params.t !== undefined && params.t !== '' && isFinite(Number(params.t))) ? Number(params.t) : null;
  var NO_DRIFT = params.drift === '0';

  /* ---------- colours (ABGR packed for Uint32 little endian) ---------- */
  function hex(h, fb) {
    var m = /^#?([0-9a-f]{6})$/i.exec(String(h).trim());
    if (!m) m = /^#?([0-9a-f]{6})$/i.exec(fb);
    var n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function pack(rgb, f) {
    f = (f === undefined ? 1 : f) * CFG.brightness;
    var r = Math.min(255, Math.round(rgb[0] * f)), g = Math.min(255, Math.round(rgb[1] * f)), b = Math.min(255, Math.round(rgb[2] * f));
    return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
  }
  var ICE = hex(CFG.colors.ice, DEFAULTS.colors.ice), ACC = hex(CFG.colors.accent, DEFAULTS.colors.accent), BGc = hex(CFG.colors.bg, DEFAULTS.colors.bg);
  var C = {
    bg: ((255 << 24) | (BGc[2] << 16) | (BGc[1] << 8) | BGc[0]) >>> 0,
    ice: pack(ICE, 1), hi: pack(ICE, 0.82), mid: pack(ICE, 0.6), low: pack(ICE, 0.36), faint: pack(ICE, 0.2), ghost: pack(ICE, 0.12),
    acc: pack(ACC, 1), accMid: pack(ACC, 0.68), accLow: pack(ACC, 0.42)
  };

  /* ---------- 5x7 bitmap font (hand made) ---------- */
  var FONT_SRC = {
    'A': ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
    'B': ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
    'C': ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
    'D': ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
    'E': ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
    'F': ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
    'G': ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.####'],
    'H': ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
    'I': ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
    'J': ['..###', '....#', '....#', '....#', '....#', '#...#', '.###.'],
    'K': ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
    'L': ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
    'M': ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
    'N': ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
    'O': ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    'P': ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
    'Q': ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
    'R': ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
    'S': ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
    'T': ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
    'U': ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    'V': ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
    'W': ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
    'X': ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
    'Y': ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
    'Z': ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
    '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
    '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
    '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
    '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
    '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
    '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
    '6': ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
    '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
    '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
    '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
    '.': ['.....', '.....', '.....', '.....', '.....', '.##..', '.##..'],
    ',': ['.....', '.....', '.....', '.....', '.##..', '..#..', '.#...'],
    '-': ['.....', '.....', '.....', '.###.', '.....', '.....', '.....'],
    '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
    '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
    "'": ['..#..', '..#..', '.#...', '.....', '.....', '.....', '.....'],
    ':': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.....'],
    '/': ['....#', '....#', '...#.', '..#..', '.#...', '#....', '#....'],
    '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
    '&': ['.##..', '#..#.', '#.#..', '.#...', '#.#.#', '#..#.', '.##.#']
  };
  var FONT = {};
  Object.keys(FONT_SRC).forEach(function (ch) {
    var rows = FONT_SRC[ch], lo = 9, hi = -1, y, x;
    for (y = 0; y < 7; y++) for (x = 0; x < 5; x++) if (rows[y].charAt(x) === '#') { if (x < lo) lo = x; if (x > hi) hi = x; }
    FONT[ch] = { rows: rows, lo: lo, w: hi - lo + 1 };
  });
  function glyph(ch) {
    var u = String(ch).toUpperCase();
    if (u === ' ') return null;
    return FONT[u] || FONT['?'];
  }
  function textWidth(s, sc, tr) {
    var w = 0, i, g;
    for (i = 0; i < s.length; i++) {
      g = glyph(s.charAt(i));
      w += (g ? g.w * sc : 3 * sc);
      if (i < s.length - 1) w += tr;
    }
    return w;
  }
  function fitLines(text, maxW, tries) {
    // tries: [{sc,tr}] best first. Returns {lines, sc, tr}
    var t, words, lines, i, cur, ok;
    for (t = 0; t < tries.length; t++) {
      var sc = tries[t].sc, tr = tries[t].tr;
      if (textWidth(text, sc, tr) <= maxW) return { lines: [text], sc: sc, tr: tr };
      words = text.split(/\s+/).filter(Boolean);
      lines = []; cur = '';
      for (i = 0; i < words.length; i++) {
        var cand = cur ? cur + ' ' + words[i] : words[i];
        if (textWidth(cand, sc, tr) <= maxW || !cur) cur = cand; else { lines.push(cur); cur = words[i]; }
      }
      if (cur) lines.push(cur);
      ok = lines.every(function (l) { return textWidth(l, sc, tr) <= maxW; });
      if (ok) return { lines: lines, sc: sc, tr: tr };
    }
    var last = tries[tries.length - 1];
    return { lines: [text], sc: last.sc, tr: last.tr };
  }

  /* ---------- state ---------- */
  var canvas = document.getElementById('c');
  var ctx = null, img = null, buf = null;
  var W = 480, H = 270, S = 4, DPR = 1, VW = 0, VH = 0;
  var L = null;            // layout
  var stars = [], flakes = [], pr = null;

  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function frac(x) { return x - Math.floor(x); }
  function px(x, y, c) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    buf[y * W + x] = c;
  }
  function hline(x0, x1, y, c) { var x; for (x = x0; x <= x1; x++) px(x, y, c); }
  function sprite(rows, map, x0, y0) {
    var y, x, ch;
    for (y = 0; y < rows.length; y++) for (x = 0; x < rows[y].length; x++) {
      ch = rows[y].charAt(x);
      if (ch !== '.' && map[ch] !== undefined) px(x0 + x, y0 + y, map[ch]);
    }
  }
  function drawText(s, x, y, sc, tr, c) {
    var i, g, cx = x, r, col, row;
    for (i = 0; i < s.length; i++) {
      g = glyph(s.charAt(i));
      if (!g) { cx += 3 * sc + tr; continue; }
      for (r = 0; r < 7; r++) {
        row = g.rows[r];
        for (col = 0; col < g.w; col++) {
          if (row.charAt(col + g.lo) === '#') {
            var a, b;
            for (a = 0; a < sc; a++) for (b = 0; b < sc; b++) px(cx + col * sc + a, y + r * sc + b, c);
          }
        }
      }
      cx += g.w * sc + tr;
    }
  }

  /* ---------- logo ---------- */
  function logoBitmap(size) {
    try { var all = window.FSLRG_LOGOS; return all && all[String(size)] || null; } catch (e) { return null; }
  }
  function drawLogo(rows, x0, y0) {
    var y, x, ch;
    for (y = 0; y < rows.length; y++) for (x = 0; x < rows[y].length; x++) {
      ch = rows[y].charAt(x);
      if (ch === '1') px(x0 + x, y0 + y, C.hi); else if (ch === '2') px(x0 + x, y0 + y, C.faint);
    }
  }

  /* ---------- layout + scenery (rebuilt on resize) ---------- */
  function buildLayout() {
    var logoSize = (Math.min(W, H) >= 250 && H >= 220) ? 72 : 48;
    var rows = logoBitmap(logoSize);
    var lh = rows ? logoSize : 0;
    var maxW = W - 24;
    var title = fitLines(CFG.title, maxW, [{ sc: 1, tr: 3 }, { sc: 1, tr: 2 }, { sc: 1, tr: 1 }]);
    var name = fitLines(CFG.djName, maxW, [{ sc: 2, tr: 2 }, { sc: 2, tr: 1 }, { sc: 1, tr: 2 }, { sc: 1, tr: 1 }]);
    var gap1 = lh ? Math.round(H * 0.05) : 0, gap2 = Math.round(H * 0.035);
    var titleH = CFG.title ? title.lines.length * 7 + (title.lines.length - 1) * 4 : 0;
    var nameLineH = 7 * name.sc;
    var nameH = CFG.djName ? name.lines.length * nameLineH + (name.lines.length - 1) * 5 : 0;
    var total = lh + (lh && (titleH || nameH) ? gap1 : 0) + titleH + (titleH && nameH ? gap2 : 0) + nameH;
    var top = Math.round(H * 0.5 - total / 2 - H * 0.02);
    var y = top, cx = Math.floor(W / 2), minX = cx, maxX = cx, i;
    var out = { logo: null, title: [], name: [], top: top, bottom: top + total, total: total };
    if (rows) { out.logo = { rows: rows, x: cx - Math.floor(logoSize / 2), y: y }; minX = Math.min(minX, out.logo.x); maxX = Math.max(maxX, out.logo.x + logoSize); y += lh + (titleH || nameH ? gap1 : 0); }
    for (i = 0; i < (CFG.title ? title.lines.length : 0); i++) {
      var tw = textWidth(title.lines[i], title.sc, title.tr);
      out.title.push({ s: title.lines[i], x: cx - Math.floor(tw / 2), y: y, sc: title.sc, tr: title.tr });
      minX = Math.min(minX, cx - Math.floor(tw / 2)); maxX = Math.max(maxX, cx - Math.floor(tw / 2) + tw);
      y += 7 + 4;
    }
    if (titleH) y += gap2 - 4;
    for (i = 0; i < (CFG.djName ? name.lines.length : 0); i++) {
      var nw = textWidth(name.lines[i], name.sc, name.tr);
      out.name.push({ s: name.lines[i], x: cx - Math.floor(nw / 2), y: y, sc: name.sc, tr: name.tr });
      minX = Math.min(minX, cx - Math.floor(nw / 2)); maxX = Math.max(maxX, cx - Math.floor(nw / 2) + nw);
      y += nameLineH + 5;
    }
    out.bbox = { x0: minX, x1: maxX, y0: top, y1: top + total };
    return out;
  }

  function buildScenery() {
    var r, i, n, b = L.bbox, M = 10;
    // stars (field is bigger than the screen so it can drift)
    stars = [];
    r = rng(1234567);
    n = Math.round((W + 24) * (H + 24) / 1150 * CFG.stars);
    for (i = 0; i < n; i++) {
      var sx = Math.floor(r() * (W + 24)) - 12, sy = Math.floor(r() * (H + 24)) - 12;
      var kind = r() < 0.09 ? 1 : 0;
      var s = { x: sx, y: sy, k: 3 + Math.floor(r() * 5), ph: r(), kind: kind };
      if (sx > b.x0 - M && sx < b.x1 + M && sy > b.y0 - M && sy < b.y1 + M) continue;
      stars.push(s);
    }
    // snow: far / mid / near
    flakes = [];
    r = rng(7654321);
    var layers = [
      { n: Math.round(W * H / 1900 * CFG.snow), cyc: 2, col: 'low', plus: false },
      { n: Math.round(W * H / 2800 * CFG.snow), cyc: 3, col: 'mid', plus: false },
      { n: Math.round(W * H / 6500 * CFG.snow), cyc: 5, col: 'hi', plus: true }
    ];
    layers.forEach(function (ly) {
      for (i = 0; i < ly.n; i++) {
        flakes.push({ x: r() * W, y: r(), cyc: ly.cyc, sk: 3 + Math.floor(r() * 5), sa: 1.5 + r() * 2.5, sp: r(), col: C[ly.col], plus: ly.plus });
      }
    });
    // arc for the satellite (follows the orbit)
    var y0 = Math.round(H * 0.075), sag = H * 0.30, half = W / 2;
    var R = (half * half + sag * sag) / (2 * sag);
    R = Math.max(R, (half + 30) * 1.12);
    pr = { y0: y0, R: R };
  }

  function relayout() {
    var dpr = window.devicePixelRatio || 1;
    var vw = Math.max(1, window.innerWidth || document.documentElement.clientWidth || 1280);
    var vh = Math.max(1, window.innerHeight || document.documentElement.clientHeight || 720);
    DPR = dpr; VW = vw; VH = vh;
    var dw = Math.max(1, Math.round(vw * dpr)), dh = Math.max(1, Math.round(vh * dpr));
    S = Math.max(1, Math.round(Math.min(dw, dh) / TARGET_ROWS));
    W = Math.max(64, Math.ceil(dw / S)); H = Math.max(64, Math.ceil(dh / S));
    canvas.width = W; canvas.height = H;
    canvas.style.width = (W * S / dpr) + 'px';
    canvas.style.height = (H * S / dpr) + 'px';
    ctx = canvas.getContext('2d', { alpha: false });
    ctx.imageSmoothingEnabled = false;
    img = ctx.createImageData(W, H);
    buf = new Uint32Array(img.data.buffer);
    L = buildLayout();
    buildScenery();
    lastDraw = 0;
    draw(currentTime());
  }

  /* ---------- drawing ---------- */
  function lissa(d, perX, perY, phX, phY, axp, ayp) {
    if (NO_DRIFT) return [0, 0];
    return [Math.round(axp * Math.sin(TAU * ((d % perX) / perX + phX))), Math.round(ayp * Math.sin(TAU * ((d % perY) / perY + phY)))];
  }
  function groundY(x, gdx) {
    var xx = x - gdx;
    return Math.round(H - 11 + 2.2 * Math.sin(xx / 29) + 1.5 * Math.sin(xx / 11 + 1));
  }
  function tri(cx, ya, yb, hwb, c, fillC) {
    var y, prev = 0, hw, x;
    for (y = ya; y <= yb; y++) {
      hw = Math.round(hwb * (y - ya) / Math.max(1, yb - ya));
      if (fillC !== undefined) hline(cx - hw, cx + hw, y, fillC);
      if (y === yb) hline(cx - hw, cx + hw, y, c);
      else { hline(cx - hw, cx - prev, y, c); hline(cx + prev, cx + hw, y, c); }
      prev = hw;
    }
  }
  function drawTree(cx, base, h, tiers, u, seed) {
    var step = h / (tiers + 1), i, trunk = 3, bottom = base - trunk, top = bottom - h;
    // trunk
    px(cx - 1, base - 1, C.low); px(cx + 1, base - 1, C.low); px(cx - 1, base - 2, C.low); px(cx + 1, base - 2, C.low); px(cx, base, C.low);
    hline(cx - 1, cx + 1, base - 3, C.low);
    var ya, yb, hwb;
    for (i = tiers - 1; i >= 0; i--) {
      ya = Math.round(top + i * step * 0.92);
      yb = Math.round(ya + step * 2.05);
      hwb = Math.round(step * (0.55 + 0.42 * i));
      tri(cx, ya, yb, hwb, C.mid, C.bg);
      // ornaments on the tier edge, slow 3-step breathing (period 20-40 s)
      var oy = Math.round(ya + (yb - ya) * 0.62), ohw = Math.round(hwb * 0.62);
      var q1 = 0.5 + 0.5 * Math.sin(TAU * ((3 + ((i + seed) % 3)) * u + 0.31 * i + 0.17 * seed));
      var q2 = 0.5 + 0.5 * Math.sin(TAU * ((4 + ((i + seed + 1) % 3)) * u + 0.53 * i + 0.41 * seed));
      px(cx - ohw + 1, oy, q1 < 0.34 ? C.accLow : (q1 < 0.67 ? C.accMid : C.acc));
      px(cx + ohw - 1, oy, q2 < 0.34 ? C.accLow : (q2 < 0.67 ? C.accMid : C.acc));
    }
    // topper star
    var ty = Math.round(top) - 3;
    px(cx, ty, C.acc); px(cx - 1, ty + 1, C.accMid); px(cx + 1, ty + 1, C.accMid); px(cx, ty + 2, C.accMid); px(cx, ty + 1, C.acc);
    px(cx - 1, ty, C.accLow); px(cx + 1, ty, C.accLow);
  }

  var SAT = [
    '.......+.......',
    '.......+.......',
    '####..###..####',
    '#++#++#a#++#++#',
    '####..###..####'
  ];
  var ROCKET = [
    '..#..',
    '.#+#.',
    '.#+#.',
    '.#a#.',
    '.#+#.',
    '.#+#.',
    '##+##',
    '#.#.#',
    '..f..'
  ];

  function draw(t) {
    if (!buf) return;
    var u = frac(t / LOOP);                 // periodic: u(t=LOOP) wraps to exactly 0
    var dtime = (T_OVERRIDE !== null ? T_OVERRIDE : Date.now() / 1000);
    var dC = lissa(dtime, 1020, 1560, 0.10, 0.62, 6, 4);   // logo + text
    var dS = lissa(dtime, 1380, 1860, 0.45, 0.20, 4, 3);   // sky
    var dT = lissa(dtime, 1740, 1140, 0.80, 0.35, 5, 2);   // ground + trees
    var i, n, k, c, x, y;
    buf.fill(C.bg);

    // --- orbit arc (dotted, very faint) ---
    var cxm = W / 2 + dS[0], arcY0 = pr.y0 + dS[1];
    var span = W / 2 + 30;
    function arcY(dx) { return arcY0 + pr.R - Math.sqrt(Math.max(0, pr.R * pr.R - dx * dx)); }
    for (x = -span; x <= span; x += 4) px(cxm + x, arcY(x), C.ghost);

    // --- stars ---
    for (i = 0; i < stars.length; i++) {
      var st = stars[i];
      var q = 0.5 + 0.5 * Math.sin(TAU * (st.k * u + st.ph));
      var lv = q < 0.34 ? 0 : (q < 0.67 ? 1 : 2);
      var sx = st.x + dS[0], sy = st.y + dS[1];
      if (st.kind === 1) {
        c = lv === 2 ? C.hi : (lv === 1 ? C.mid : C.low);
        px(sx, sy, c);
        var arm = lv === 2 ? C.low : C.faint;
        px(sx - 1, sy, arm); px(sx + 1, sy, arm); px(sx, sy - 1, arm); px(sx, sy + 1, arm);
      } else {
        px(sx, sy, lv === 0 ? C.faint : (lv === 1 ? C.low : C.mid));
      }
    }

    // --- rocket (rises slowly on the right, once per loop) ---
    if (CFG.rocket) {
      var v = frac(u + 0.55);
      var ry = Math.round(H + 24 - v * (H + 56));
      var rx = Math.round(W * 0.905 + 2 * Math.sin(TAU * (2 * u + 0.2)) + dS[0]);
      for (k = 1; k <= 9; k++) {
        var tx = rx + 2 + Math.round(1.6 * Math.sin(TAU * (6 * u) - k * 0.9));
        var ty2 = ry + 9 + k * 4;
        px(tx, ty2, k < 4 ? C.low : (k < 7 ? C.faint : C.ghost));
      }
      sprite(ROCKET, { '#': C.mid, '+': C.low, 'a': C.accMid, 'f': C.acc }, rx - 2, ry);
    }

    // --- satellite follows the orbit arc, once per loop ---
    if (CFG.satellite) {
      var s = frac(u + 0.18);
      var sdx = (s - 0.5) * (2 * span);
      var sxp = Math.round(cxm + sdx - 7), syp = Math.round(arcY(sdx) - 5);
      var bl = 0.5 + 0.5 * Math.sin(TAU * (5 * u));
      var lightC = bl < 0.5 ? C.accMid : C.acc;
      sprite(SAT, { '#': C.mid, '+': C.low, 'a': lightC }, sxp, syp);
    }

    // --- snow (behind text) ---
    for (i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      var fy = frac(f.y + f.cyc * u) * (H + 8) - 4;
      var fx = f.x + f.sa * Math.sin(TAU * (f.sk * u + f.sp));
      if (f.plus) {
        px(fx, fy, f.col); px(fx - 1, fy, C.low); px(fx + 1, fy, C.low); px(fx, fy - 1, C.low); px(fx, fy + 1, C.low);
      } else px(fx, fy, f.col);
    }

    // --- ground + trees ---
    var gdx = dT[0], gdy = dT[1];
    for (x = -2; x < W + 2; x++) px(x, groundY(x, gdx) + gdy, C.faint);
    if (CFG.trees) {
      var narrow = W < 400;
      var big = Math.round(Math.min(H * 0.27, W * (narrow ? 0.25 : 0.30))), small = Math.round(big * 0.66);
      var defs = narrow ? [
        [0.14, big, 4, 1], [0.34, small, 3, 2],
        [0.66, small, 3, 3], [0.86, big, 4, 4]
      ] : [
        [0.085, big, 4, 1], [0.175, small, 3, 2],
        [0.825, small, 3, 3], [0.915, big, 4, 4]
      ];
      for (i = 0; i < defs.length; i++) {
        var tcx = Math.round(W * defs[i][0]) + gdx;
        drawTree(tcx, groundY(tcx, gdx) + gdy + 1, defs[i][1], defs[i][2], u, defs[i][3]);
      }
    }

    // --- logo + text (always on top) ---
    var ox = dC[0], oy = dC[1];
    if (L.logo) drawLogo(L.logo.rows, L.logo.x + ox, L.logo.y + oy);
    for (i = 0; i < L.title.length; i++) drawText(L.title[i].s, L.title[i].x + ox, L.title[i].y + oy, L.title[i].sc, L.title[i].tr, C.accMid);
    for (i = 0; i < L.name.length; i++) drawText(L.name[i].s, L.name[i].x + ox, L.name[i].y + oy, L.name[i].sc, L.name[i].tr, C.ice);

    ctx.putImageData(img, 0, 0);
  }

  /* ---------- time + loop ---------- */
  var lastDraw = 0, lastFrameAt = 0, errs = 0, raf = 0;
  function currentTime() {
    var t = (T_OVERRIDE !== null ? T_OVERRIDE : Date.now() / 1000);
    return (T_OVERRIDE !== null && params.raw === '1') ? t : (((t % LOOP) + LOOP) % LOOP);
  }
  function frame(ts) {
    raf = window.requestAnimationFrame(frame);
    lastFrameAt = Date.now();
    try {
      if (ts - lastDraw < FRAME_MS) return;      // fixed ~22 fps cap; time is absolute so no dt integration to drift
      lastDraw = ts;
      if (Math.abs((window.innerWidth || 0) - VW) > 0 || Math.abs((window.innerHeight || 0) - VH) > 0 || (window.devicePixelRatio || 1) !== DPR) { relayout(); return; }
      if (T_OVERRIDE !== null && params.run !== '1') { if (frame.drawn) return; frame.drawn = true; }
      draw(currentTime());
      errs = 0;
    } catch (e) {
      errs++;
      if (errs > 30) { errs = 0; try { relayout(); } catch (e2) {} }
    }
  }
  function startLoop() {
    try { if (raf) window.cancelAnimationFrame(raf); } catch (e) {}
    raf = window.requestAnimationFrame(frame);
  }

  /* ---------- fullscreen, wake lock, resilience ---------- */
  function toggleFs() {
    try {
      var d = document, el = d.documentElement;
      if (d.fullscreenElement || d.webkitFullscreenElement) { (d.exitFullscreen || d.webkitExitFullscreen).call(d); }
      else { (el.requestFullscreen || el.webkitRequestFullscreen).call(el); }
    } catch (e) {}
  }
  window.addEventListener('keydown', function (e) { if (e.key === 'f' || e.key === 'F') toggleFs(); });
  window.addEventListener('dblclick', toggleFs);
  window.addEventListener('click', function () {
    try { if (!document.fullscreenElement && !document.webkitFullscreenElement) toggleFs(); } catch (e) {}
  });
  window.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  var wl = null;
  function wake() {
    try {
      if (navigator.wakeLock && document.visibilityState === 'visible') {
        navigator.wakeLock.request('screen').then(function (l) { wl = l; l.addEventListener('release', function () { wl = null; }); }, function () {});
      }
    } catch (e) {}
  }
  function safeRelayout() { try { relayout(); } catch (e) {} }
  window.addEventListener('resize', safeRelayout);
  window.addEventListener('orientationchange', safeRelayout);
  document.addEventListener('fullscreenchange', safeRelayout);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') { safeRelayout(); startLoop(); wake(); }
  });
  window.addEventListener('error', function (e) { try { e.preventDefault(); } catch (x) {} });
  window.addEventListener('unhandledrejection', function (e) { try { e.preventDefault(); } catch (x) {} });
  setInterval(function () {            // watchdog: restart the loop if the browser stopped delivering frames
    try {
      if (document.visibilityState === 'visible' && Date.now() - lastFrameAt > 3000) startLoop();
      if (!wl) wake();
    } catch (e) {}
  }, 5000);

  // Debug / verification hook: render the loop at time t seconds (no mod), return nothing.
  window.__renderAt = function (t) { draw(t); };
  window.__info = function () { return { W: W, H: H, S: S, loop: LOOP }; };

  try { relayout(); } catch (e) { try { buf = null; canvas.getContext('2d').fillStyle = '#020304'; canvas.getContext('2d').fillRect(0, 0, canvas.width, canvas.height); } catch (e2) {} }
  startLoop();
  wake();

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    try { navigator.serviceWorker.register('sw.js').catch(function () {}); } catch (e) {}
  }
})();
