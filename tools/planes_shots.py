#!/usr/bin/env python3
"""Screenshots of each plane pass (production + demo schedule) at 1920x1080 and one other size, with brightness stats.
usage: planes_shots.py BASE_URL OUTDIR"""
import sys, os, json
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
base, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True)
def stats(path):
    im = np.asarray(Image.open(path).convert('RGB')).astype(float)
    lum = 0.2126*im[...,0] + 0.7152*im[...,1] + 0.0722*im[...,2]
    return dict(maxch=int(im.max()), p999=round(float(np.percentile(lum, 99.9)),1), mean=round(float(lum.mean()),2))
cases = [('prod','', [('airA',70),('sr',192),('airB',310),('none',5)]), ('demo','demo&', [('airA',60),('sr',128),('airB',250),('sr2',324)])]
res = {}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for (w,h) in [(1920,1080),(1024,768)]:
        for mode, q, evs in cases:
            for name, t in evs:
                pg = b.new_page(viewport={'width':w,'height':h}); errs=[]
                pg.on('console', lambda m: errs.append(m.text) if m.type in ('error','warning') else None)
                pg.on('pageerror', lambda e: errs.append(str(e)))
                pg.goto(f"{base}?{q}t={t}&drift=0", wait_until='load'); pg.wait_for_timeout(400)
                f = f"{out}/{mode}_{name}_{w}x{h}.png"; pg.screenshot(path=f)
                res[f"{mode}/{name}/{w}x{h}"] = dict(stats(f), errs=errs); pg.close()
    b.close()
for k,v in res.items(): print(k, json.dumps(v))
