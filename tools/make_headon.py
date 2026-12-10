#!/usr/bin/env python3
"""Draws the head-on airliner at increasing sizes (span in pixels) -> merged into planes-sprites.js as window.FSLRG_HEADON, plus a preview PNG.
Small stages are hand-drawn, bigger ones are rasterised from simple geometry without anti-aliasing (so every size is crisp).
Legend: '#' line, '+' dim fill, 'L' landing light (brightens as the plane approaches), 'g' faint light glow.
python3 tools/make_headon.py   (needs Pillow + numpy; run after make_planes.py)"""
import json, os, re, math
import numpy as np
from PIL import Image, ImageDraw
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HAND = {
  1:  ['L'],
  3:  ['.#.', '#L#'],
  5:  ['..#..', '#####', '.#L#.'],
  9:  ['....#....', '....#....', '#########', '.#.#L#.#.', '..L.+.L..'.replace('+','#')],
}
SS = 8
def poly_mask(w, h, polys, circles=()):
    im = Image.new('L', (w*SS, h*SS), 0); d = ImageDraw.Draw(im)
    for p in polys: d.polygon([(x*SS, y*SS) for x, y in p], fill=255)
    for (cx, cy, r) in circles: d.ellipse([(cx-r)*SS, (cy-r)*SS, (cx+r)*SS, (cy+r)*SS], fill=255)
    a = np.asarray(im.resize((w, h), Image.BOX)).astype(float)/255
    return a >= 0.5
def gen(S):
    W = S if S % 2 else S+1; H = int(round(S*0.46)) | 1
    cx, cy = (W)/2, H*0.55
    rf = max(2.0, S*0.055); tw = max(1.2, S*0.04); tip = S*0.05
    wy = lambda x: cy + rf*0.55 - tip*abs(x-cx)/(W/2)          # wing line, tips a little higher (dihedral)
    wing = [[(cx, wy(cx)-tw*0.6), (0.3, wy(0.3)-tw*0.35), (0.3, wy(0.3)+tw*0.35), (cx, wy(cx)+tw*0.9)],
            [(cx, wy(cx)-tw*0.6), (W-0.3, wy(W-0.3)-tw*0.35), (W-0.3, wy(W-0.3)+tw*0.35), (cx, wy(cx)+tw*0.9)]]
    fin = [[(cx-max(0.7, S*0.016), cy-rf*0.2), (cx+max(0.7, S*0.016), cy-rf*0.2), (cx+max(0.5, S*0.011), cy-rf-S*0.17), (cx-max(0.5, S*0.011), cy-rf-S*0.17)]]
    tail = [[(cx-S*0.115, cy-rf-S*0.12-tw*0.4), (cx+S*0.115, cy-rf-S*0.12-tw*0.4), (cx+S*0.115, cy-rf-S*0.12+tw*0.4), (cx-S*0.115, cy-rf-S*0.12+tw*0.4)]]
    re_ = max(1.2, S*0.042)
    eng = [(cx-S*0.22, wy(cx-S*0.22)+tw*0.5+re_*0.85, re_), (cx+S*0.22, wy(cx+S*0.22)+tw*0.5+re_*0.85, re_),
           (cx-S*0.37, wy(cx-S*0.37)+tw*0.5+re_*0.85, re_*0.9), (cx+S*0.37, wy(cx+S*0.37)+tw*0.5+re_*0.85, re_*0.9)] if S >= 35 else \
          [(cx-S*0.22, wy(cx-S*0.22)+tw*0.5+re_*0.85, re_), (cx+S*0.22, wy(cx+S*0.22)+tw*0.5+re_*0.85, re_)]
    fus = [(cx, cy, rf)]
    g = [['.']*W for _ in range(H)]
    def layer(m):
        for y in range(H):
            for x in range(W):
                if not m[y, x]: continue
                edge = any(not (0 <= x+dx < W and 0 <= y+dy < H and m[y+dy, x+dx]) for dx, dy in ((1,0),(-1,0),(0,1),(0,-1)))
                g[y][x] = '#' if edge else '+'
    for polys, circ in ((tail, ()), (fin, ()), (wing, ()), ([], eng), ([], fus)):
        layer(poly_mask(W, H, polys, circ))
    # landing lights: wing roots + nose
    lx = max(2, int(round(S*0.12)))
    for sx in (-1, 1):
        x = int(round(cx + sx*lx)); y = int(round(wy(cx+sx*lx) + tw*0.9)); 
        if 0 <= y < H and 0 <= x < W: g[min(H-1, y)][x] = 'L'
    ny = int(round(cy + rf*0.2)); g[min(H-1, ny)][int(cx)] = 'L'
    if S >= 35:                                              # faint glow around the lights
        for y in range(H):
            for x in range(W):
                if g[y][x] == 'L':
                    for dx, dy in ((1,0),(-1,0),(0,1),(0,-1)):
                        xx, yy = x+dx, y+dy
                        if 0 <= xx < W and 0 <= yy < H and g[yy][xx] == '.': g[yy][xx] = 'g'
    return [''.join(r) for r in g]
SPANS = [1, 3, 5, 9, 15, 23, 35, 53, 79, 115, 161, 241]
stages = []
for S in SPANS:
    rows = HAND[S] if S in HAND else gen(S)
    stages.append({'span': S, 'rows': rows})
path = os.path.join(ROOT, 'planes-sprites.js')
src = open(path).read()
src = re.sub(r'\nwindow\.FSLRG_HEADON = .*?;\n', '\n', src, flags=re.S)
src += 'window.FSLRG_HEADON = ' + json.dumps(stages) + ';\n'
open(path, 'w').write(src)
cmap = {'.':(2,3,4),'#':(48,74,75),'+':(20,30,32),'L':(74,44,40),'g':(40,24,22)}
sc = 4; Wp = 700; Hp = 560
im = Image.new('RGB', (Wp*1, Hp), (2,3,4)); x0 = 4; y0 = 4; rowh = 0
for st in stages:
    rows = st['rows']; w = len(rows[0]); h = len(rows); s = sc if w < 120 else 2
    if x0 + w*s > Wp: x0 = 4; y0 += rowh + 6; rowh = 0
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch != '.':
                for a in range(s):
                    for b in range(s):
                        if 0 <= x0+x*s+a < Wp and 0 <= y0+y*s+b < Hp: im.putpixel((x0+x*s+a, y0+y*s+b), cmap[ch])
    x0 += w*s + 8; rowh = max(rowh, h*s)
im.save('/tmp/headon_preview.png'); print([ (s['span'], len(s['rows']), len(s['rows'][0])) for s in stages])
