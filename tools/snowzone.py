#!/usr/bin/env python3
"""Counts moving (snow) pixels inside the calm zone around logo+text at several loop times, current vs a git ref."""
import sys, subprocess, os, shutil
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
ref = sys.argv[1] if len(sys.argv) > 1 else 'HEAD'
P = '/workspace/fslrg-xmas-dj'
old = '/tmp/ref_site'
shutil.rmtree(old, ignore_errors=True); os.makedirs(old)
for fn in ['index.html','config.js','logo-bitmap.js','planes-sprites.js','main.js','sw.js']:
    data = subprocess.run(['git','-C',P,'show',f'{ref}:{fn}'], capture_output=True).stdout
    open(os.path.join(old, fn),'wb').write(data)
def frames(base, port):
    srv = subprocess.Popen(['python3','-m','http.server',str(port),'--bind','127.0.0.1','--directory',base], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    out = []
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
            pg = b.new_page(viewport={'width':1920,'height':1080})
            pg.goto(f'file://{base}/index.html?t=0&drift=0', wait_until='load'); pg.wait_for_timeout(400)
            for t in range(0, 120, 3):
                pg.evaluate(f"window.__renderAt({t})")
                pg.screenshot(path='/tmp/sz.png'); out.append(np.asarray(Image.open('/tmp/sz.png').convert('RGB')).astype(int).max(axis=2))
            info = pg.evaluate("window.__info()")
            b.close()
    finally:
        srv.terminate()
    return out, info
def moving_in_zone(fr):
    # pixels that change over time (snow/stars) ; zone = central ellipse around logo+text (approx box x 560..1360, y 250..800 at 1920x1080 -> use generous)
    stack = np.stack(fr)
    changed = (stack.max(axis=0) - stack.min(axis=0)) > 6
    H, W = changed.shape
    yy, xx = np.mgrid[0:H, 0:W]
    cx, cy = W/2, H*0.47
    rx, ry = W*0.20, H*0.34
    zone = ((xx-cx)/rx)**2 + ((yy-cy)/ry)**2 < 1
    return int((changed & zone).sum()), int(changed.sum())
new_fr, _ = frames(P, 8791)
old_fr, _ = frames(old, 8792)
print('current : moving px in central zone / total moving:', moving_in_zone(new_fr))
print('previous: moving px in central zone / total moving:', moving_in_zone(old_fr))
