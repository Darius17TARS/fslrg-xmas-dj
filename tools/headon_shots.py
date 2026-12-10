#!/usr/bin/env python3
"""Head-on plane stages (production schedule t=880..908, demo schedule t=400..520), brightness stats. usage: headon_shots.py BASE OUT"""
import sys, os, json
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
base, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True)
def stats(path):
    im = np.asarray(Image.open(path).convert('RGB')).astype(float)
    lum = 0.2126*im[...,0] + 0.7152*im[...,1] + 0.0722*im[...,2]
    return dict(maxch=int(im.max()), p999=round(float(np.percentile(lum,99.9)),1), mean=round(float(lum.mean()),2))
cases = [('prod','', 880, 28), ('demo','demo&', 400, 120)]
res = {}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for (w,h) in [(1920,1080),(1024,768),(1080,1920)]:
        for mode, q, s, d in cases:
            for pp in [0.0, 0.2, 0.4, 0.55, 0.7, 0.8, 0.9, 0.96, 1.0]:
                t = round(s + d*pp, 2)
                pg = b.new_page(viewport={'width':w,'height':h}); errs=[]
                pg.on('console', lambda m: errs.append(m.text) if m.type in ('error','warning') else None)
                pg.on('pageerror', lambda e: errs.append(str(e)))
                pg.goto(f"{base}?{q}t={t}&drift=0", wait_until='load'); pg.wait_for_timeout(350)
                f = f"{out}/{mode}_p{int(pp*100):03d}_{w}x{h}.png"; pg.screenshot(path=f)
                res[f"{mode}/p{pp}/{w}x{h}"] = dict(stats(f), errs=errs); pg.close()
    b.close()
for k,v in res.items(): print(k, json.dumps(v))
