#!/usr/bin/env python3
"""Counts differing pixels between render at t=A and t=B (default 0 and 120) and between t=0 and t=LOOP-eps."""
import sys
from playwright.sync_api import sync_playwright
base = sys.argv[1]
JS = """() => { const c=document.getElementById('c'); const x=c.getContext('2d'); return Array.from(new Uint32Array(x.getImageData(0,0,c.width,c.height).data.buffer)); }"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for (w,h) in [(1920,1080),(1080,1920)]:
        pg = b.new_page(viewport={'width':w,'height':h})
        pg.goto(base + "?t=0&drift=0", wait_until='load'); pg.wait_for_timeout(300)
        fr = {}
        for t in [0,120,119.999,0.001, 1.0]:
            pg.evaluate(f"window.__renderAt({t})"); fr[t] = pg.evaluate(JS)
        def d(a,b_): return sum(1 for x,y in zip(fr[a],fr[b_]) if x!=y)
        print(w,h,'0 vs 120:',d(0,120),' 0 vs 119.999:',d(0,119.999),' 0 vs 0.001:',d(0,0.001), ' 0 vs 1s:', d(0,1.0))
        pg.close()
    b.close()
