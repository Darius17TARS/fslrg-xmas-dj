#!/usr/bin/env python3
"""Phase-1 verification: mic reaction (glow + motion) vs mic-off baseline, pixel diffs, brightness cap.
usage: mic_motion_test.py BASE_URL OUTDIR"""
import sys, os, wave, struct, math, random, json
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
base, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True)
# 120 BPM kick + offbeat hat, 8 s loop
wav = os.path.join(out, 'beat.wav'); sr = 48000; N = sr*8; random.seed(2); data = [0.0]*N
for beat in range(16):
    s0 = int(beat*0.5*sr)
    for i in range(int(0.3*sr)):
        if s0+i < N: data[s0+i] += 0.85*math.sin(2*math.pi*(52+45*math.exp(-i/sr*30))*i/sr)*math.exp(-i/sr*12)
    h0 = s0 + int(0.25*sr)
    for i in range(int(0.05*sr)):
        if h0+i < N: data[h0+i] += 0.3*(random.random()*2-1)*math.exp(-i/sr*80)
    c0 = s0 + int(0.12*sr)                                   # a little mid-range synth stab
    for i in range(int(0.15*sr)):
        if c0+i < N: data[c0+i] += 0.15*math.sin(2*math.pi*660*i/sr)*math.exp(-i/sr*20)
with wave.open(wav,'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
    w.writeframes(b''.join(struct.pack('<h', int(max(-1,min(1,v))*30000)) for v in data))
def load(path): return np.asarray(Image.open(path).convert('RGB')).astype(int)
def lumstats(a):
    lum = 0.2126*a[...,0] + 0.7152*a[...,1] + 0.0722*a[...,2]
    return dict(maxch=int(a.max()), p999=round(float(np.percentile(lum,99.9)),1), mean=round(float(lum.mean()),2))
def diff(a,b):
    d = np.abs(a-b).sum(axis=2); return dict(changed_px=int((d>0).sum()), pct=round(100*float((d>0).mean()),2), maxdiff=int(np.abs(a-b).max()))
res = {}
def newpage(b, url, vp=(1920,1080)):
    pg = b.new_page(viewport={'width':vp[0],'height':vp[1]}); logs=[]
    pg.on('console', lambda m: logs.append((m.type,m.text)) if m.type in ('error','warning') else None)
    pg.on('pageerror', lambda e: logs.append(('pageerror',str(e))))
    pg.goto(url, wait_until='load'); pg.wait_for_timeout(1200); return pg, logs
with sync_playwright() as p:
    base_args = ['--no-sandbox','--autoplay-policy=no-user-gesture-required']
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=base_args+['--deny-permission-prompts'])
    for vp in [(1920,1080),(1024,768)]:
        tag = f"{vp[0]}x{vp[1]}"
        pg, logs = newpage(b, base+"?t=41&drift=0", vp); pg.screenshot(path=f"{out}/off_{tag}.png"); pg.close()
        base_img = load(f"{out}/off_{tag}.png"); print(tag, 'MIC OFF baseline', lumstats(base_img), 'console', logs)
        # forced levels (deterministic) at several moments to prove motion + cap
        pg, logs = newpage(b, base+"?mic&t=41&drift=0", vp)
        frames = []
        for i,(bb,mm,hh,ll) in enumerate([(1,0.9,0.9,1),(1,0.2,0.2,0.8),(0.7,1,1,0.9),(0.4,0.3,0.9,0.5)]):
            pg.evaluate(f"window.__micForce({{b:{bb},m:{mm},h:{hh},l:{ll}}})"); pg.wait_for_timeout(700 + 230*i)
            f = f"{out}/forced{i}_{tag}.png"; pg.screenshot(path=f); frames.append(load(f))
            print(tag, 'forced', (bb,mm,hh,ll), lumstats(frames[-1]), 'vs off:', diff(frames[-1], base_img))
        print(tag, 'forced0 vs forced2 (motion):', diff(frames[0], frames[2]), ' console', logs)
        pg.evaluate("window.__micForce(null)"); pg.wait_for_timeout(75000 if tag=='1920x1080' else 500)
        f = f"{out}/released_{tag}.png"; pg.screenshot(path=f); print(tag, 'after release 75 s vs off:', diff(load(f), base_img)); pg.close()
    b.close()
    # real fake audio beat
    fake = ['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture='+wav]
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=base_args+fake)
    tag = '1920x1080'; base_img = load(f"{out}/off_{tag}.png")
    pg, logs = newpage(b, base+"?mic&t=41&drift=0"); series=[]; mx=0; diffs=[]; prev=None; moving=[]
    for i in range(40):
        pg.wait_for_timeout(110); s = pg.evaluate("window.__mic()"); series.append(s)
        if i % 3 == 0:
            f = f"{out}/beat_{i:02d}.png"; pg.screenshot(path=f); im = load(f); st = lumstats(im); mx = max(mx, st['maxch'])
            diffs.append(diff(im, base_img)['pct'])
            if prev is not None: moving.append(diff(im, prev)['pct'])
            prev = im
    bs=[s['b'] for s in series]; print('BEAT: on', series[-1]['on'], 'state', series[-1]['state'], 'b range %.2f-%.2f'%(min(bs),max(bs)), 'bounce toggles', sum(1 for i in range(1,len(series)) if series[i]['bounce']!=series[i-1]['bounce']))
    print('BEAT: max channel over frames', mx, ' % pixels differing from mic-off per frame', diffs, ' frame-to-frame %', moving, 'console', logs)
    pg.close()
    # beep tone (default fake device, no file)
    b.close()
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=base_args+['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
    pg, logs = newpage(b, base+"?mic&t=41&drift=0"); bs=[]
    for i in range(30): pg.wait_for_timeout(150); bs.append(pg.evaluate("window.__mic()")['b'])
    print('BEEP (default fake tone): on', pg.evaluate("window.__mic()")['on'], 'b range %.2f-%.2f'%(min(bs),max(bs)), 'console', logs); pg.screenshot(path=f"{out}/beep.png"); print(lumstats(load(f"{out}/beep.png"))); b.close()
    # denied
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=base_args+['--deny-permission-prompts'])
    pg, logs = newpage(b, base+"?mic&t=41&drift=0"); pg.wait_for_timeout(1500); pg.screenshot(path=f"{out}/denied.png")
    print('DENIED:', pg.evaluate("window.__mic()"), 'console', logs, 'identical to mic-off:', diff(load(f"{out}/denied.png"), base_img)); b.close()
