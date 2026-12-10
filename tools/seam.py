#!/usr/bin/env python3
"""Loop-seam + motion test: frame(t=0) must equal frame(t=LOOP) pixel for pixel; frame(t=1) must differ."""
import sys, hashlib
from playwright.sync_api import sync_playwright
base = sys.argv[1]
JS = """() => { const c=document.getElementById('c'); const x=c.getContext('2d'); const d=x.getImageData(0,0,c.width,c.height).data; let h=0; for(let i=0;i<d.length;i++){h=(Math.imul(h,31)+d[i])|0;} return [h, c.width, c.height]; }"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for (w,h) in [(1920,1080),(1366,768),(1080,1920)]:
        pg = b.new_page(viewport={'width':w,'height':h})
        pg.goto(base + "?t=0&drift=0", wait_until='load'); pg.wait_for_timeout(300)
        res = {}
        for t in [0, 120, 240, 1, 0.5, 60, 119.9]:
            pg.evaluate(f"window.__renderAt({t})"); res[t] = pg.evaluate(JS)[0]
        print(f"{w}x{h}", 'seam t0==t120:', res[0]==res[120], ' t0==t240:', res[0]==res[240], ' t0!=t1:', res[0]!=res[1], ' t0!=t0.5:', res[0]!=res[0.5], ' t0!=t60:', res[0]!=res[60], ' t119.9!=t0:', res[119.9]!=res[0])
        pg.close()
    b.close()
