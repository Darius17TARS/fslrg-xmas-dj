#!/usr/bin/env python3
"""Robustness: real-time run (no ?t), console errors, requests, missing config/logo, offline reload, resize, hidden/visible."""
import sys, time
from playwright.sync_api import sync_playwright
base = sys.argv[1]
H = """() => { const c=document.getElementById('c'); const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data; let h=0,nz=0; for(let i=0;i<d.length;i+=4){h=(Math.imul(h,31)+d[i]+d[i+1]*7+d[i+2]*13)|0; if(d[i]+d[i+1]+d[i+2]>30) nz++;} return [h,nz]; }"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width':1920,'height':1080}, service_workers='allow')
    pg = ctx.new_page(); logs=[]; reqs=[]
    pg.on('console', lambda m: logs.append((m.type,m.text)))
    pg.on('pageerror', lambda e: logs.append(('pageerror',str(e))))
    pg.on('request', lambda r: reqs.append(r.url))
    pg.goto(base, wait_until='load'); pg.wait_for_timeout(2500)
    h1 = pg.evaluate(H); pg.wait_for_timeout(3000); h2 = pg.evaluate(H)
    print('realtime animating:', h1[0]!=h2[0], 'nonblank px:', h1[1])
    n0=len(reqs); pg.wait_for_timeout(5000); print('requests during 5s run:', len(reqs)-n0)
    print('console:', logs); print('initial requests:', [r.split('/')[-1] or '/' for r in reqs])
    cur = pg.evaluate("getComputedStyle(document.body).cursor"); print('cursor:', cur)
    pg.set_viewport_size({'width':1366,'height':768}); pg.wait_for_timeout(600); print('after resize:', pg.evaluate("window.__info()"), pg.evaluate(H)[1]>100)
    pg.set_viewport_size({'width':3840,'height':2160}); pg.wait_for_timeout(600); print('after resize 4k:', pg.evaluate("window.__info()"), pg.evaluate(H)[1]>100)
    # offline reload (service worker cache)
    pg.wait_for_timeout(1500); ctx.set_offline(True)
    try:
        pg.reload(wait_until='load'); pg.wait_for_timeout(1200); print('offline reload nonblank:', pg.evaluate(H)[1]>100)
    except Exception as e: print('offline reload failed:', str(e)[:120])
    ctx.set_offline(False); ctx.close()
    # missing config + missing logo bitmap
    ctx = b.new_context(viewport={'width':1920,'height':1080}); pg = ctx.new_page(); logs=[]
    pg.on('pageerror', lambda e: logs.append(('pageerror',str(e))))
    pg.route('**/config.js', lambda r: r.abort()); pg.route('**/logo-bitmap.js', lambda r: r.abort())
    pg.goto(base, wait_until='load'); pg.wait_for_timeout(1500)
    print('no config/logo: nonblank px', pg.evaluate(H)[1], 'pageerrors', logs)
    pg.screenshot(path='/workspace/fslrg-xmas-dj/shots/nologo.png')
    ctx.close(); b.close()
