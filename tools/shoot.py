#!/usr/bin/env python3
"""Verification: headless Chromium screenshots + brightness stats.
usage: shoot.py BASE_URL OUTDIR [tag]"""
import sys, os, json
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
base, out = sys.argv[1], sys.argv[2]
tag = sys.argv[3] if len(sys.argv) > 3 else 'x'
os.makedirs(out, exist_ok=True)
SIZES = [(1920,1080),(1366,768),(3840,2160),(1024,768),(2560,1080),(1080,1920)]
TIMES = [0, 41, 83]
def stats(path):
    im = np.asarray(Image.open(path).convert('RGB')).astype(float)
    lum = 0.2126*im[...,0] + 0.7152*im[...,1] + 0.0722*im[...,2]
    return dict(maxch=int(im.max()), p999=round(float(np.percentile(lum, 99.9)),1), mean=round(float(lum.mean()),2), maxlum=round(float(lum.max()),1), bgmax=int(im[0,0].max()))
res = {}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for (w,h) in SIZES:
        for t in TIMES:
            pg = b.new_page(viewport={'width':w,'height':h})
            errs = []
            pg.on('console', lambda m: errs.append(m.text) if m.type in ('error','warning') else None)
            pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.goto(f"{base}?t={t}&drift=0", wait_until='load')
            pg.wait_for_timeout(500)
            f = f"{out}/{tag}_{w}x{h}_t{t}.png"
            pg.screenshot(path=f)
            info = pg.evaluate("window.__info()")
            res[f"{w}x{h}@{t}"] = dict(stats(f), info=info, errs=errs)
            pg.close()
    b.close()
for k,v in res.items(): print(k, json.dumps(v))
