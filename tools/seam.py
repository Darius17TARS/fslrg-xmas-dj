#!/usr/bin/env python3
"""Loop-seam + motion test: frame(t=0) must equal frame(t=LOOP=480) pixel for pixel (production and demo schedule), and motion must differ."""
import sys
from playwright.sync_api import sync_playwright
base = sys.argv[1]
JS = """() => { const c=document.getElementById('c'); const x=c.getContext('2d'); const d=x.getImageData(0,0,c.width,c.height).data; let h=0; for(let i=0;i<d.length;i++){h=(Math.imul(h,31)+d[i])|0;} return h; }"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for q in ['', 'demo&']:
        for (w,h) in [(1920,1080),(1366,768),(1080,1920),(2560,1080)]:
            pg = b.new_page(viewport={'width':w,'height':h}); errs=[]
            pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.goto(base + f"?{q}t=0&drift=0", wait_until='load'); pg.wait_for_timeout(300)
            res = {}
            L = pg.evaluate('window.__info().loop')
            for t in [0, L, 2*L, 120, 240, 1, 70, 192, L-0.1, 893, 899.6, 450]:
                pg.evaluate(f"window.__renderAt({t})"); res[t] = pg.evaluate(JS)
            print(('demo ' if q else 'prod '), f"{w}x{h} loop={L}", 't0==tLOOP:', res[0]==res[L], 't0==t2LOOP:', res[0]==res[2*L], ' t0!=t1:', res[0]!=res[1], ' t0!=t70:', res[0]!=res[70], 'errs', errs)
            pg.close()
    b.close()
