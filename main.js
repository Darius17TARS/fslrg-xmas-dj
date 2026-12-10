/* FSLRG Christmas Party - DJ screen. Pure canvas pixel art, no dependencies, no network.
   Loop: LOOP = 1800 s (30 min). Calm scenery repeats every 120 s (u = frac(t/120), INTEGER cycle counts only); the plane passes
   (airliner x7, SR-71 x4, head-on airliner x1) are fixed events inside the 1800 s window and are all off-screen at t=0 and t=1800,
   so frame(0) === frame(1800) and nothing accumulates. Demo mode (?demo) uses a 600 s loop that runs 4x faster. Burn-in drift is a separate, very slow Lissajous. */
(function () {
  'use strict';

  var LOOP = 1800;                        // seconds, one seamless loop (30 min = 15 x 120 s scenery); demo mode uses a 600 s loop
  var BASE = 120;                         // period of the calm scenery
  var TAU = Math.PI * 2;
  var TARGET_ROWS = 270;                  // logical canvas is ~270 px on its short side
  var FRAME_MS = 45;                      // ~22 fps is plenty for slow pixel art

  /* ---------- config ---------- */
  var DEFAULTS = {
    djName: 'Specific Impulse', title: 'Christmas Party', brightness: 1.5,
    colors: { ice: '#304a4b', accent: '#4a2c28', bg: '#020304' },
    snow: 1, stars: 1, trees: true, satellite: true, rocket: true, airliner: true, sr71: true, headOnPlane: true, mic: true, instagram: "@specific.impulse"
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
  var DEMO = params.demo !== undefined && params.demo !== '0' && params.demo !== 'false';
  var DEMO_SPEED = 4, DEMO_T0 = Date.now();
  if (DEMO) LOOP = 600;                   // demo: 600 loop-seconds / 4 = a 150 s demo cycle
  var MIC_WANTED = (params.mic !== undefined) ? (params.mic !== '0' && params.mic !== 'false') : (CFG.mic === true);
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
    '&': ['.##..', '#..#.', '#.#..', '.#...', '#.#.#', '#..#.', '.##.#'],
    '@': ['.###.', '#...#', '#.###', '#.#.#', '#.###', '#....', '.###.'],
    '_': ['.....', '.....', '.....', '.....', '.....', '.....', '#####'],
    'a': ['.....', '.....', '.###.', '....#', '.####', '#...#', '.####', '.....', '.....'],
    'b': ['#....', '#....', '####.', '#...#', '#...#', '#...#', '####.', '.....', '.....'],
    'c': ['.....', '.....', '.###.', '#...#', '#....', '#...#', '.###.', '.....', '.....'],
    'd': ['....#', '....#', '.####', '#...#', '#...#', '#...#', '.####', '.....', '.....'],
    'e': ['.....', '.....', '.###.', '#...#', '#####', '#....', '.###.', '.....', '.....'],
    'f': ['..##.', '.#...', '.#...', '###..', '.#...', '.#...', '.#...', '.....', '.....'],
    'g': ['.....', '.....', '.####', '#...#', '#...#', '#...#', '.####', '....#', '.###.'],
    'h': ['#....', '#....', '####.', '#...#', '#...#', '#...#', '#...#', '.....', '.....'],
    'i': ['..#..', '.....', '..#..', '..#..', '..#..', '..#..', '..#..', '.....', '.....'],
    'j': ['...#.', '.....', '...#.', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
    'k': ['#....', '#....', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '.....', '.....'],
    'l': ['.#...', '.#...', '.#...', '.#...', '.#...', '.#...', '.##..', '.....', '.....'],
    'm': ['.....', '.....', '.##.#', '#.#.#', '#.#.#', '#.#.#', '#.#.#', '.....', '.....'],
    'n': ['.....', '.....', '####.', '#...#', '#...#', '#...#', '#...#', '.....', '.....'],
    'o': ['.....', '.....', '.###.', '#...#', '#...#', '#...#', '.###.', '.....', '.....'],
    'p': ['.....', '.....', '####.', '#...#', '#...#', '#...#', '####.', '#....', '#....'],
    'q': ['.....', '.....', '.####', '#...#', '#...#', '#...#', '.####', '....#', '....#'],
    'r': ['.....', '.....', '.#.##', '.##..', '.#...', '.#...', '.#...', '.....', '.....'],
    's': ['.....', '.....', '.###.', '#....', '.###.', '....#', '.###.', '.....', '.....'],
    't': ['.#...', '.#...', '###..', '.#...', '.#...', '.#..#', '..##.', '.....', '.....'],
    'u': ['.....', '.....', '#...#', '#...#', '#...#', '#..##', '.##.#', '.....', '.....'],
    'v': ['.....', '.....', '#...#', '#...#', '#...#', '.#.#.', '..#..', '.....', '.....'],
    'w': ['.....', '.....', '#...#', '#...#', '#.#.#', '#.#.#', '.#.#.', '.....', '.....'],
    'x': ['.....', '.....', '.#.#.', '.#.#.', '..#..', '.#.#.', '.#.#.', '.....', '.....'],
    'y': ['.....', '.....', '#...#', '#...#', '#...#', '#...#', '.####', '....#', '.###.'],
    'z': ['.....', '.....', '#####', '...#.', '..#..', '.#...', '#####', '.....', '.....']
  };
  var FONT = {};
  Object.keys(FONT_SRC).forEach(function (ch) {
    var rows = FONT_SRC[ch], lo = 9, hi = -1, y, x;
    for (y = 0; y < rows.length; y++) for (x = 0; x < 5; x++) if (rows[y].charAt(x) === '#') { if (x < lo) lo = x; if (x > hi) hi = x; }
    FONT[ch] = { rows: rows, lo: lo, w: hi - lo + 1 };
  });
  var KEEP_CASE = false;           // true only while drawing the Instagram handle (lowercase letters as typed)
  function glyph(ch) {
    if (ch === ' ') return null;
    if (KEEP_CASE && FONT[ch]) return FONT[ch];    // exact case (lowercase letters exist)
    var u = String(ch).toUpperCase();
    return FONT[u] || FONT['?'];
  }
  function normText(s) {           // bitmap font is upper-case only (keep '_' so handles stay readable)
    return String(s).replace(/_/g, '\u0001').toUpperCase().replace(/\u0001/g, '_');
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
  var L = null, textMask = null;   // layout + mask of text pixels (title, DJ name, instagram line) that the head-on plane must not cover
  function markText(s, x, y, sc, tr) {
    var i, g, cx = x, r, col, row, a, b, X, Y;
    for (i = 0; i < s.length; i++) {
      g = glyph(s.charAt(i));
      if (!g) { cx += 3 * sc + tr; continue; }
      for (r = 0; r < g.rows.length; r++) {
        row = g.rows[r];
        for (col = 0; col < g.w; col++) if (row.charAt(col + g.lo) === '#') for (a = -1; a <= sc; a++) for (b = -1; b <= sc; b++) {
          X = cx + col * sc + a; Y = y + r * sc + b;
          if (X >= 0 && Y >= 0 && X < W && Y < H) textMask[Y * W + X] = 1;
        }
      }
      cx += g.w * sc + tr;
    }
  }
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
      for (r = 0; r < g.rows.length; r++) {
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

  function markIcon(rows, xL, y) {
    var r, c, a, b, X, Y;
    for (r = 0; r < rows.length; r++) for (c = 0; c < rows[r].length; c++) if (rows[r].charAt(c) === '#') for (a = -1; a <= 1; a++) for (b = -1; b <= 1; b++) {
      X = Math.round(xL + c) + a; Y = Math.round(y + r) + b;
      if (X >= 0 && Y >= 0 && X < W && Y < H) textMask[Y * W + X] = 1;
    }
  }

  /* ---------- logo ---------- */
  function logoBitmap(size) {
    try { var all = window.FSLRG_LOGOS; return all && all[String(size)] || null; } catch (e) { return null; }
  }
  var textDx = 0, textDy = 0;
  function drawSprTop(rows, map, xL, y) {          // like drawSpr but never touches text pixels (the DJ name / title stay fully readable)
    var r, c, ch, w = rows[0].length, X, Y;
    for (r = 0; r < rows.length; r++) for (c = 0; c < w; c++) {
      ch = rows[r].charAt(c);
      if (ch !== '.' && map[ch] !== undefined) {
        X = Math.round(xL + c); Y = Math.round(y + r);
        if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
        var MX = X - textDx, MY = Y - textDy;
        if (MX >= 0 && MY >= 0 && MX < W && MY < H && textMask[MY * W + MX]) continue;
        buf[Y * W + X] = map[ch];
      }
    }
  }
  function drawLogo(rows, x0, y0, c1, c2) {
    var y, x, ch;
    for (y = 0; y < rows.length; y++) for (x = 0; x < rows[y].length; x++) {
      ch = rows[y].charAt(x);
      if (ch === '1') px(x0 + x, y0 + y, c1); else if (ch === '2') px(x0 + x, y0 + y, c2);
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
    out.inst = null;
    if (CFG.instagram) {
      var minG = H, gx;
      for (gx = 0; gx < W; gx += 2) minG = Math.min(minG, groundY(gx, 0));      // highest point of the ground line
      var nb = top + total;
      var lineH = 7, igap = 3;
      // trees (same numbers as the drawing code) -> horizontal span of each tree at a given row
      var narrowT = W < 400;
      var bigT = Math.round(Math.min(H * 0.27, W * (narrowT ? 0.25 : 0.30))), smallT = Math.round(bigT * 0.66);
      var tdefs = narrowT ? [[0.14, bigT, 4], [0.34, smallT, 3], [0.66, smallT, 3], [0.86, bigT, 4]]
                          : [[0.085, bigT, 4], [0.175, smallT, 3], [0.825, smallT, 3], [0.915, bigT, 4]];
      var treeSpans = function (y) { 
        var spans = [], q, tcx, base, step, top, i, ya, yb, hwb, hw;
        for (q = 0; q < tdefs.length; q++) {
          tcx = Math.round(W * tdefs[q][0]); base = groundY(tcx, 0) + 1;
          step = tdefs[q][1] / (tdefs[q][2] + 1); top = base - 3 - tdefs[q][1];
          if (y >= Math.round(top) - 4 && y <= base + 1) { spans.push([tcx - 2, tcx + 2]); }
          for (i = tdefs[q][2] - 1; i >= 0; i--) {
            ya = Math.round(top + i * step * 0.92); yb = Math.round(ya + step * 2.05);
            if (y < ya || y > yb) continue;
            hwb = Math.round(step * (0.55 + 0.42 * i));
            hw = Math.round(hwb * (y - ya) / Math.max(1, yb - ya));
            spans.push([tcx - hw - 1, tcx + hw + 1]);
          }
        }
        return spans;
      };
      var hitsTree = function (x0, x1, yTop, yBot) {
        var y, sp, k, MX = 3, MY = 2;                   // margins for burn-in drift of text (+-6/4) and trees (+-5/2)
        for (y = yTop - MY; y <= yBot + MY; y++) {
          sp = treeSpans(y);
          for (k = 0; k < sp.length; k++) if (x0 - MX <= sp[k][1] && x1 + MX >= sp[k][0]) return true;
        }
        return false;
      };
      var ins = String(CFG.instagram).trim();               // shown exactly as typed (lowercase kept)
      KEEP_CASE = true;
      var IG = ['.#######.', '#.......#', '#.....#.#', '#..###..#', '#.#...#.#', '#.#...#.#', '#..###..#', '#.......#', '.#######.'];
      var igW = 9, igGap = 3, tr = 1;
      var tw = textWidth(ins, 1, tr);
      if (tw > W - 16 - igW - igGap) tr = 0;
      tw = textWidth(ins, 1, tr);
      var totW = igW + igGap + tw;
      var best = null, y;
      if (totW <= W - 16) {
        var bx0 = cx - Math.floor(totW / 2), bx1 = bx0 + totW;
        var yLow = minG - 10 - 3 - 9;                     // lowest allowed text top (above ground, drift head-room; 9-row handle incl. descenders)
        var yHigh = nb + 5;                               // highest allowed: just below the DJ name (4:3 screens: the inner trees leave a wide gap up here)
        for (y = yLow; y >= yHigh; y--) {
          if (!hitsTree(bx0, bx1, y - 1, y + 8)) { best = y; break; }
        }
        if (best === null && tr === 1) {                  // retry with tighter letter spacing (4:3 screens)
          tr = 0; tw = textWidth(ins, 1, tr); totW = igW + igGap + tw;
          bx0 = cx - Math.floor(totW / 2); bx1 = bx0 + totW;
          for (y = yLow; y >= yHigh; y--) {
            if (!hitsTree(bx0, bx1, y - 1, y + 8)) { best = y; break; }
          }
        }
        if (best === null) {                              // fallback: the strip below the ground line
          var maxG = 0;
          for (gx = 0; gx < W; gx += 2) maxG = Math.max(maxG, groundY(gx, 0));
          var fy0 = H - 11;   // 9-row handle incl. descenders + drift head-room
          if (fy0 >= maxG + 3) best = fy0;
        }
        if (best !== null) {
          out.inst = { s: ins, tr: tr, x: bx0 + igW + igGap, y: best, icon: IG, ix: bx0, iy: best - 1 };
        }
      }
    }
    KEEP_CASE = false;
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
        flakes.push({ x: r() * W, y: r(), cyc: ly.cyc, sk: 3 + Math.floor(r() * 5), sa: 1.5 + r() * 2.5, sp: r(), col: C[ly.col], plus: ly.plus, hide: r() < (ly.cyc >= 5 ? 0.9 : 0.75) });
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
    textMask = new Uint8Array(W * H);
    (function () {
      var i, d;
      for (i = 0; i < L.title.length; i++) { d = L.title[i]; markText(d.s, d.x, d.y, d.sc, d.tr); }
      for (i = 0; i < L.name.length; i++) { d = L.name[i]; markText(d.s, d.x, d.y, d.sc, d.tr); }
      if (L.inst) { KEEP_CASE = true; markText(L.inst.s, L.inst.x, L.inst.y, 1, L.inst.tr); markIcon(L.inst.icon, L.inst.ix, L.inst.iy); KEEP_CASE = false; }
    })();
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
  function tri(cx0, ya, yb, hwb, c, fillC, sh) {
    var y, prev = 0, hw, cx;
    for (y = ya; y <= yb; y++) {
      cx = cx0 + (sh ? sh(y) : 0);
      hw = Math.round(hwb * (y - ya) / Math.max(1, yb - ya));
      if (fillC !== undefined) hline(cx - hw, cx + hw, y, fillC);
      if (y === yb) hline(cx - hw, cx + hw, y, c);
      else { hline(cx - hw, cx - prev, y, c); hline(cx + prev, cx + hw, y, c); }
      prev = hw;
    }
  }
  function drawTree(cx, base, h, tiers, u, seed, lineC, lean) {
    var step = h / (tiers + 1), i, trunk = 3, bottom = base - trunk, top = bottom - h;
    var sh = lean ? function (y) { return Math.round(lean * Math.pow(Math.max(0, (base - y) / h), 1.6)); } : null;   // bass lean: pixel-snapped shear, base stays put
    // trunk
    px(cx - 1, base - 1, C.low); px(cx + 1, base - 1, C.low); px(cx - 1, base - 2, C.low); px(cx + 1, base - 2, C.low); px(cx, base, C.low);
    hline(cx - 1, cx + 1, base - 3, C.low);
    var ya, yb, hwb;
    for (i = tiers - 1; i >= 0; i--) {
      ya = Math.round(top + i * step * 0.92);
      yb = Math.round(ya + step * 2.05);
      hwb = Math.round(step * (0.55 + 0.42 * i));
      tri(cx, ya, yb, hwb, lineC || C.mid, C.bg, sh);
      // ornaments on the tier edge, slow 3-step breathing (period 20-40 s)
      var oy = Math.round(ya + (yb - ya) * 0.62), ohw = Math.round(hwb * 0.62);
      var q1 = 0.5 + 0.5 * Math.sin(TAU * ((3 + ((i + seed) % 3)) * u + 0.31 * i + 0.17 * seed));
      var q2 = 0.5 + 0.5 * Math.sin(TAU * ((4 + ((i + seed + 1) % 3)) * u + 0.53 * i + 0.41 * seed));
      var osh = sh ? sh(oy) : 0;
      px(cx + osh - ohw + 1, oy, q1 < 0.34 ? C.accLow : (q1 < 0.67 ? C.accMid : C.acc));
      px(cx + osh + ohw - 1, oy, q2 < 0.34 ? C.accLow : (q2 < 0.67 ? C.accMid : C.acc));
    }
    // topper star
    var ty = Math.round(top) - 3;
    cx += sh ? sh(ty) : 0;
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

  /* ---------- plane passes: fixed events inside the 480 s loop (start s, duration d in loop seconds) ---------- */
  var EVENTS_PROD = (function () {
    var ev = [], k;
    for (k = 0; k < 7; k++) ev.push({ k: 'air', s: 48 + 240 * k, d: 46, dir: k % 2 ? -1 : 1, alt: k % 2 ? 0.205 : 0.15 });   // airliner every 4 min, alternating direction/altitude
    for (k = 0; k < 4; k++) ev.push({ k: 'sr', s: 186 + 480 * k, d: 15, dir: k % 2 ? 1 : -1, alt: 0.115 });                   // SR-71 every 8 min, fast
    return ev;
  })();
  var HEAD_PROD = { s: 880, d: 28 }, HEAD_DEMO = { s: 400, d: 120 };   // head-on airliner: once per 30 min (demo: once per demo cycle)
  var EVENTS_DEMO = [                                      // demo clock runs 4x
    { k: 'air', s: 24,  d: 60, dir: 1,  alt: 0.15 },
    { k: 'sr',  s: 120, d: 24, dir: -1, alt: 0.115 },
    { k: 'air', s: 216, d: 60, dir: -1, alt: 0.205 },
    { k: 'sr',  s: 312, d: 24, dir: 1,  alt: 0.115 }
  ];
  function lerpC(a, b, f) {
    if (!(f > 0)) return a;
    if (f > 1) f = 1;
    var ar = a & 255, ag = (a >> 8) & 255, ab = (a >> 16) & 255, br = b & 255, bg = (b >> 8) & 255, bb = (b >> 16) & 255;
    return ((255 << 24) | (Math.round(ab + (bb - ab) * f) << 16) | (Math.round(ag + (bg - ag) * f) << 8) | Math.round(ar + (br - ar) * f)) >>> 0;
  }
  function drawSpr(rows, map, xL, y, flip) {
    var r, c, ch, w = rows[0].length;
    for (r = 0; r < rows.length; r++) for (c = 0; c < w; c++) {
      ch = rows[r].charAt(flip ? w - 1 - c : c);
      if (ch !== '.' && map[ch] !== undefined) px(xL + c, y + r, map[ch]);
    }
  }
  function drawPlanes(t, dsx, dsy) {
    var sprites = window.FSLRG_PLANES;
    if (!sprites) return;
    var ev = DEMO ? EVENTS_DEMO : EVENTS_PROD, i, j;
    var BL = DEMO ? 24 : 6;                              // soft 3-step nav-light breathing, 6 s real period
    var bl = 0.5 + 0.5 * Math.sin(TAU * (t / BL));
    var navC = bl < 0.34 ? C.accLow : (bl < 0.67 ? C.accMid : C.acc);
    for (i = 0; i < ev.length; i++) {
      var e = ev[i], isAir = e.k === 'air';
      if ((isAir && !CFG.airliner) || (!isAir && !CFG.sr71)) continue;
      var p = (t - e.s) / e.d;
      if (p < 0 || p > 1) continue;
      var spr = isAir ? sprites.airliner : sprites.sr71;
      if (!spr) continue;
      var sw = spr[0].length, sh = spr.length, trail = isAir ? 38 : 26;
      var ymax = L.bbox.y0 - 10 - sh; if (ymax < 4) ymax = 4;
      var y = Math.max(3, Math.min(Math.round(H * e.alt), ymax)) + dsy;
      var xL, flip = e.dir < 0;
      if (!flip) xL = Math.round(-sw + p * (W + sw + trail + 4));
      else xL = Math.round(W - p * (W + sw + trail + 4));
      xL += 0 * dsx;
      var ty = y + (isAir ? 7 : 8);
      for (j = 1; j <= trail; j++) {                      // faint trail (contrail / exhaust), dotted
        if (j % 3 === 0) continue;
        var tc = isAir ? (j < 14 ? C.faint : C.ghost) : (j < 4 ? C.accLow : (j < 12 ? C.faint : C.ghost));
        px(flip ? xL + sw - 1 + j : xL - j, ty, tc);
      }
      var map = isAir ? { '#': C.mid, '+': C.ghost, 'w': C.low, 'a': navC, 'f': C.acc }
                      : { '#': C.mid, '+': C.ghost, 'w': C.low, 'a': navC, 'f': C.acc };
      drawSpr(spr, map, xL, y, flip);
    }
  }

  function drawHeadOn(t, dsx, dsy) {
    var stg = window.FSLRG_HEADON;
    if (!CFG.headOnPlane || !stg || !stg.length) return;
    var he = DEMO ? HEAD_DEMO : HEAD_PROD, p = (t - he.s) / he.d;
    if (p < 0 || p > 1) return;
    var span = Math.pow(250, Math.pow(p, 0.8)), idx = 0, i;          // wing span grows 1 px -> ~250 px, sprite stage = largest span <= that
    for (i = 0; i < stg.length; i++) if (stg[i].span <= span) idx = i;
    var rows = stg[idx].rows, w = rows[0].length, h = rows.length;
    // Path: a tiny dot appears at the centre of the logo, the plane grows straight towards the viewer (centred on the logo),
    // and in the last part of the pass it climbs up and out over the top of the frame.
    var lx = L.logo ? L.logo.x + L.logo.rows[0].length / 2 : W / 2, ly = L.logo ? L.logo.y + L.logo.rows.length / 2 : H * 0.36;
    var lift = Math.pow(Math.max(0, (p - 0.82) / 0.18), 2.0);          // final sweep up and out of the top of the frame
    var cx = lx + dsx;
    var cy = ly - (ly + h * 0.6 + 30) * lift + dsy;
    var lineC = lerpC(C.low, C.hi, 0.25 + 0.75 * p);
    var map = { '#': lineC, '+': C.ghost, 'L': lerpC(C.accLow, C.acc, Math.min(1, p * 1.2)), 'g': lerpC(C.bg, C.accLow, p * 0.7) };   // landing lights brighten gently, no flashing
    drawSprTop(rows, map, Math.round(cx - w / 2), Math.round(cy - h / 2));
  }

  function calmAt(x, y) {                                  // elliptical soft zone around logo + title + DJ name (generous margin)
    var b = L.bbox, cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
    var rx = (b.x1 - b.x0) / 2 + 12, ry = (b.y1 - b.y0) / 2 + 14;
    var dx = (x - cx) / rx, dy = (y - cy) / ry;
    return dx * dx + dy * dy < 1;
  }

  function draw(t) {
    if (!buf) return;
    var u = frac(t / BASE);                 // periodic: u(t=LOOP) wraps to exactly 0
    var dtime = (T_OVERRIDE !== null ? T_OVERRIDE : (DEMO ? Date.now() / 1000 * 60 : Date.now() / 1000));
    var mB = mic.b, mM = mic.m, mH = mic.h, mL = mic.l;
    var mHM = Math.min(1, Math.max(mH, mM * 0.8));         // mids/highs drive the stars
    var micAct = mB > 0.003 || mHM > 0.003 || mL > 0.003;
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
      var sb = Math.min(1, mHM * 1.15);
      if (micAct && mHM > 0.01) {                          // stars bob / drift with mids + highs (pixel-snapped)
        sy += Math.round(Math.sin(mic.st + st.ph * TAU) * mHM * (st.kind ? 3.2 : 2.2));
        sx += Math.round(Math.cos(mic.st * 0.7 + st.ph * 5.1) * mHM * 1.4);
      }
      if (st.kind === 1) {
        c = lv === 2 ? C.hi : (lv === 1 ? C.mid : C.low);
        px(sx, sy, lerpC(c, C.ice, sb));
        var arm = lerpC(lv === 2 ? C.low : C.faint, C.hi, sb);
        px(sx - 1, sy, arm); px(sx + 1, sy, arm); px(sx, sy - 1, arm); px(sx, sy + 1, arm);
      } else {
        px(sx, sy, lerpC(lv === 0 ? C.faint : (lv === 1 ? C.low : C.mid), C.ice, sb));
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
      if (mL > 0.01) { syp += Math.round(Math.sin(mic.st * 0.6) * mL * 2.4); sxp += Math.round(Math.cos(mic.st * 0.45) * mL * 1.6); }
      var bl = 0.5 + 0.5 * Math.sin(TAU * (5 * u));
      var lightC = bl < 0.5 ? C.accMid : C.acc;
      sprite(SAT, { '#': C.mid, '+': C.low, 'a': lightC }, sxp, syp);
    }

    // --- planes (airliner + SR-71), behind snow and text ---
    drawPlanes(t, dS[0], dS[1]);

    // --- snow (behind text) ---
    for (i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      var fy = frac(f.y + f.cyc * u + f.cyc * micSnow) * (H + 8) - 4;
      var fx = f.x + f.sa * Math.sin(TAU * (f.sk * u + f.sp));
      if (mB > 0.01) fx += Math.sin(mic.gu + f.sp * 2) * mB * 9 * (f.cyc / 3) + mB * Math.sin(mic.gu * 0.5) * 4 * (f.cyc / 3);   // bass gusts
      if (f.hide && calmAt(fx, fy)) continue;            // keep the logo / DJ-name area calm: most flakes are not drawn inside the soft zone
      if (f.plus) {
        px(fx, fy, f.col); px(fx - 1, fy, C.low); px(fx + 1, fy, C.low); px(fx, fy - 1, C.low); px(fx, fy + 1, C.low);
      } else px(fx, fy, f.col);
    }

    // --- ground + trees ---
    var gdx = dT[0], gdy = dT[1];
    var gC = lerpC(C.faint, C.ice, mB), gC2 = lerpC(C.bg, C.mid, mB * 0.8);
    function rip(xx) {                                     // equalizer-like ripple: bass = long slow wave, mids / highs = shorter faster waves
      if (!(mB > 0.01 || mM > 0.01 || mH > 0.01)) return 0;
      return Math.round(mB * 2.6 * Math.sin(xx / 15 - mic.r1) + mM * 1.5 * Math.sin(xx / 6.5 + mic.r2) + mH * 1.0 * Math.sin(xx / 3.2 - mic.r3));
    }
    var pgy = null;
    for (x = -2; x < W + 2; x++) {
      var gy = groundY(x, gdx) + gdy + rip(x);
      px(x, gy, gC); if (mB > 0.04) px(x, gy + 1, gC2);
      if (pgy !== null && Math.abs(gy - pgy) > 1) { var yy, ya2 = Math.min(gy, pgy) + 1, yb2 = Math.max(gy, pgy) - 1; for (yy = ya2; yy <= yb2; yy++) px(x, yy, gC); }   // keep the line connected
      pgy = gy;
    }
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
        var lean = mic.tr > 0.02 ? Math.sin(mic.sw + defs[i][3] * 1.7) * mic.tr * (defs[i][1] * 0.04 + 0.6) : 0;   // lean grows with tree size
        drawTree(tcx, groundY(tcx, gdx) + gdy + 1, defs[i][1], defs[i][2], u, defs[i][3], lerpC(C.mid, C.ice, mB), Math.abs(lean) < 0.5 ? 0 : lean);
      }
    }

    // --- logo + text (always on top) ---
    var ox = dC[0], oy = dC[1];
    textDx = ox; textDy = oy;
    if (L.logo) {
      drawLogo(L.logo.rows, L.logo.x + ox, L.logo.y + oy, lerpC(C.hi, C.ice, mL), lerpC(C.faint, C.mid, mL));
      if (mL > 0.04) {                                     // dashed halo ring that breathes outwards and slowly turns with the sound
        var hs = L.logo.rows.length, hcx = L.logo.x + ox + (hs - 1) / 2, hcy = L.logo.y + oy + (hs - 1) / 2;
        var hr = hs / 2 + 3 + Math.round(mL * 4), hc = lerpC(C.bg, C.mid, Math.min(1, mL * 1.1)), ha, hn = Math.ceil(TAU * hr * 1.5);
        for (k = 0; k < hn; k++) {
          ha = k / hn * TAU;
          if (Math.floor((ha + mic.r1) / TAU * 36) % 2 === 0) px(hcx + Math.cos(ha) * hr, hcy + Math.sin(ha) * hr, hc);
        }
      }
    }
    var nameOy = oy - mic.bounce;
    for (i = 0; i < L.title.length; i++) drawText(L.title[i].s, L.title[i].x + ox, L.title[i].y + oy, L.title[i].sc, L.title[i].tr, C.accMid);
    for (i = 0; i < L.name.length; i++) drawText(L.name[i].s, L.name[i].x + ox, L.name[i].y + nameOy, L.name[i].sc, L.name[i].tr, C.ice);
    if (L.inst) {
      KEEP_CASE = true;
      drawText(L.inst.s, L.inst.x + dT[0], L.inst.y + dT[1], 1, L.inst.tr, C.mid);
      drawSpr(L.inst.icon, { '#': C.mid }, L.inst.ix + dT[0], L.inst.iy + dT[1]);
      KEEP_CASE = false;
    }

    drawHeadOn(t, dS[0], dS[1]);   // head-on plane flies ABOVE the logo layer, but leaves the text alone

    if (DEMO) {                                // tiny dim corner label (demo only)
      drawText('DEMO', 6, 6, 1, 2, C.low);
      if (MIC_WANTED) {
        drawText(mic.on ? 'MIC' : 'MIC OFF', 6, 16, 1, 2, C.faint);
        if (mic.on) { var bars = [mB, mM, mH], bi, bx; for (bi = 0; bi < 3; bi++) { hline(6, 6 + 3 + Math.round(bars[bi] * 20), 27 + bi * 3, C.low); } }
      }
    }

    ctx.putImageData(img, 0, 0);
  }

  /* ---------- optional microphone reactivity (off by default: ?mic or config mic:true) ---------- */
  var mic = { on: false, b: 0, m: 0, h: 0, l: 0, tr: 0, sw: 0, gu: 0, st: 0, r1: 0, r2: 0, r3: 0, bounce: 0 }, micSnow = 0, micForce = null, bounceHold = 0;
  var micCtx = null, micAn = null, micData = null, micTried = 0, micBusy = false, micNorm = [{ lo: 0.2, pk: 0.4 }, { lo: 0.2, pk: 0.4 }, { lo: 0.2, pk: 0.4 }];
  function micStart() {
    if (!MIC_WANTED || micBusy || mic.on) return;
    var now = Date.now(); if (now - micTried < 20000) return; micTried = now;
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      micBusy = true;
      navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }).then(function (stream) {
        try {
          micCtx = new AC();
          var src = micCtx.createMediaStreamSource(stream);
          micAn = micCtx.createAnalyser(); micAn.fftSize = 1024; micAn.smoothingTimeConstant = 0.55; micAn.minDecibels = -85; micAn.maxDecibels = -25;
          src.connect(micAn);                                 // analyser only: never connected to the speakers
          micData = new Uint8Array(micAn.frequencyBinCount);
          mic.on = true;
          stream.getTracks().forEach(function (tr) { tr.onended = function () { mic.on = false; }; });
          if (micCtx.state === 'suspended') micCtx.resume().catch(function () {});
        } catch (e) { mic.on = false; }
        micBusy = false;
      }, function () { micBusy = false; });                   // denied / no device: stay silent, run normal mode
    } catch (e) { micBusy = false; }
  }
  function micGesture() {
    try { if (micCtx && micCtx.state === 'suspended') micCtx.resume().catch(function () {}); } catch (e) {}
    micTried = 0; micStart();
  }
  function bandAvg(f0, f1) {
    var binHz = micCtx.sampleRate / micAn.fftSize, a = Math.max(1, Math.floor(f0 / binHz)), b = Math.max(a + 1, Math.ceil(f1 / binHz)), s = 0, i;
    b = Math.min(b, micData.length);
    for (i = a; i < b; i++) s += micData[i];
    return s / ((b - a) * 255);
  }
  function micUpdate(dt) {
    var tb = 0, tm = 0, th = 0;
    try {
      if (mic.on && micAn && micCtx && micCtx.state === 'running') {
        micAn.getByteFrequencyData(micData);
        var raw = [bandAvg(35, 160), bandAvg(160, 2000), bandAvg(2000, 8000)], out = [0, 0, 0], i, nz;
        for (i = 0; i < 3; i++) {                              // adaptive per-band floor / peak so any mic level works
          nz = micNorm[i];
          nz.lo += (raw[i] - nz.lo) * (raw[i] < nz.lo ? Math.min(1, dt / 0.5) : Math.min(1, dt / 25));
          nz.pk = Math.max(raw[i], nz.pk - dt * 0.01);
          if (nz.pk < nz.lo + 0.12) nz.pk = nz.lo + 0.12;
          out[i] = Math.pow(Math.max(0, Math.min(1, (raw[i] - nz.lo - 0.02) / (nz.pk - nz.lo))), 1.5);   // gamma widens the swing between beats
        }
        tb = out[0]; tm = out[1]; th = out[2];
      }
    } catch (e) { tb = tm = th = 0; }
    function sm(cur, tgt) { if (tgt === 0 && cur < 0.004) return 0; var tau = tgt > cur ? 0.15 : 0.6; return cur + (tgt - cur) * (1 - Math.exp(-dt / tau)); }   // attack 0.15 s, release 0.6 s
    if (micForce) { mic.b = micForce.b; mic.m = micForce.m; mic.h = micForce.h; mic.l = micForce.l; }   // test hook only
    else {
      mic.b = sm(mic.b, tb); mic.m = sm(mic.m, tm); mic.h = sm(mic.h, th);
      mic.l = sm(mic.l, Math.min(1, (tb + tm + th) / 2));
    }
    if (mic.b > 0.02) micSnow = (micSnow + dt * mic.b * 0.02) % 1;   // bass nudges the snow speed (whole-cycle wrap, no jump)
    else if (micSnow > 0) { micSnow += dt * 0.015; if (micSnow >= 1) micSnow = 0; }   // when quiet, finish the current whole cycle and return to the exact normal loop
    // motion phases (continuous; amplitudes are the smoothed levels, so motion eases in and out with the sound)
    { var trTgt = mic.b, tauT = trTgt > mic.tr ? 0.6 : 1.5; mic.tr += (trTgt - mic.tr) * (1 - Math.exp(-dt / tauT)); if (trTgt === 0 && mic.tr < 0.004) mic.tr = 0; }   // trees: slow, calm envelope (attack 0.6 s, release 1.5 s)
    mic.sw = (mic.sw + dt * 1.0) % TAU;                        // tree sway ~0.16 Hz
    mic.gu = (mic.gu + dt * 1.3) % (TAU * 2);                  // snow gusts
    mic.st = (mic.st + dt * 2.0) % (TAU * 10);                 // star bob
    mic.r1 = (mic.r1 + dt * 2.4) % TAU; mic.r2 = (mic.r2 + dt * 3.6) % TAU; mic.r3 = (mic.r3 + dt * 5.2) % TAU;   // ground ripple
    bounceHold = Math.max(0, bounceHold - dt);                 // DJ name: 1 px hop on strong beats, with hysteresis + hold
    if (mic.b > 0.6 && !mic.bounce && bounceHold === 0) { mic.bounce = 1; bounceHold = 0.22; }
    else if (mic.b < 0.4 && mic.bounce && bounceHold === 0) { mic.bounce = 0; bounceHold = 0.22; }
    if (mic.b < 0.01 && mic.m < 0.01 && mic.h < 0.01) mic.bounce = 0;
  }
  window.__mic = function () { return { on: mic.on, state: micCtx ? micCtx.state : null, b: mic.b, m: mic.m, h: mic.h, l: mic.l, bounce: mic.bounce }; };
  window.__micForce = function (v) { micForce = v || null; if (!v) { mic.b = mic.m = mic.h = mic.l = 0; mic.bounce = 0; } };   // verification hook

  /* ---------- time + loop ---------- */
  var lastDraw = 0, lastFrameAt = 0, errs = 0, raf = 0, lastMicAt = 0;
  function currentTime() {
    var t = (T_OVERRIDE !== null ? T_OVERRIDE : (DEMO ? (Date.now() - DEMO_T0) / 1000 * DEMO_SPEED : Date.now() / 1000));
    return (T_OVERRIDE !== null && params.raw === '1') ? t : (((t % LOOP) + LOOP) % LOOP);
  }
  function frame(ts) {
    raf = window.requestAnimationFrame(frame);
    lastFrameAt = Date.now();
    try {
      if (ts - lastDraw < FRAME_MS) return;      // fixed ~22 fps cap; time is absolute so no dt integration to drift
      var dt = lastDraw ? Math.min(0.1, Math.max(0.001, (ts - lastDraw) / 1000)) : 0.045;   // dt clamp
      lastDraw = ts;
      if (MIC_WANTED) { micStart(); micUpdate(dt); }
      if (Math.abs((window.innerWidth || 0) - VW) > 0 || Math.abs((window.innerHeight || 0) - VH) > 0 || (window.devicePixelRatio || 1) !== DPR) { relayout(); return; }
      if (T_OVERRIDE !== null && params.run !== '1' && !MIC_WANTED) { if (frame.drawn) return; frame.drawn = true; }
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
  window.addEventListener('keydown', function (e) { if (e.key === 'f' || e.key === 'F') toggleFs(); micGesture(); });
  window.addEventListener('dblclick', toggleFs);
  window.addEventListener('click', function () {
    micGesture();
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
  window.__info = function () { return { W: W, H: H, S: S, loop: LOOP, demo: DEMO, mic: MIC_WANTED }; };

  try { relayout(); } catch (e) { try { buf = null; canvas.getContext('2d').fillStyle = '#020304'; canvas.getContext('2d').fillRect(0, 0, canvas.width, canvas.height); } catch (e2) {} }
  startLoop();
  wake();

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    try { navigator.serviceWorker.register('sw.js').catch(function () {}); } catch (e) {}
  }
})();
