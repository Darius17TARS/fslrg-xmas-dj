#!/usr/bin/env python3
"""Mic tests with Chromium fake media. usage: mic_test.py BASE_URL OUTDIR
A) fake stream (synthetic kick+hat loop): reacts, stays under cap, no console errors
B) permission denied: silent fallback   C) no device: silent fallback"""
import sys, os, wave, struct, math, random, json
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
base, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True)
wav = os.path.join(out, 'kicks.wav')
sr = 48000; N = sr*8; random.seed(1)
data = [0.0]*N
for beat in range(16):                      # 120 BPM, four-on-the-floor kicks + offbeat hats, quiet for the last 2 s of the loop
    s0 = int(beat*0.5*sr)
    if s0 > sr*6: break
    for i in range(int(0.25*sr)):
        if s0+i < N: data[s0+i] += 0.8*math.sin(2*math.pi*(55+40*math.exp(-i/sr*30))*i/sr)*math.exp(-i/sr*14)
    h0 = s0 + int(0.25*sr)
    for i in range(int(0.04*sr)):
        if h0+i < N: data[h0+i] += 0.25*(random.random()*2-1)*math.exp(-i/sr*90)
with wave.open(wav,'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
    w.writeframes(b''.join(struct.pack('<h', int(max(-1,min(1,v))*30000)) for v in data))
def stats(path):
    im = np.asarray(Image.open(path).convert('RGB')).astype(float)
    lum = 0.2126*im[...,0] + 0.7152*im[...,1] + 0.0722*im[...,2]
    return int(im.max()), round(float(np.percentile(lum,99.9)),1), round(float(lum.mean()),2)
def run(label, args, url, shots=0, samples=0, viewport=(1920,1080)):
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox','--autoplay-policy=no-user-gesture-required']+args)
        pg = b.new_page(viewport={'width':viewport[0],'height':viewport[1]}); logs=[]
        pg.on('console', lambda m: logs.append((m.type,m.text)) if m.type in ('error','warning') else None)
        pg.on('pageerror', lambda e: logs.append(('pageerror',str(e))))
        pg.goto(url, wait_until='load'); pg.wait_for_timeout(1500)
        series=[]; mx=0; mean=[]
        for i in range(samples):
            pg.wait_for_timeout(180)
            mi = pg.evaluate("window.__mic()"); series.append(mi)
            if i % 6 == 0 and shots:
                f=f"{out}/{label}_{i}.png"; pg.screenshot(path=f); s=stats(f); mx=max(mx,s[0]); mean.append(s[2])
        print(label, 'mic state:', pg.evaluate("window.__mic()"), 'console:', logs)
        if series:
            bs=[s['b'] for s in series]; ms=[s['m'] for s in series]; hs=[s['h'] for s in series]
            print('  b min/max %.2f/%.2f  m max %.2f  h max %.2f  max step per sample (180ms) %.3f' % (min(bs),max(bs),max(ms),max(hs), max(abs(bs[i+1]-bs[i]) for i in range(len(bs)-1))))
            print('  on:', series[-1]['on'], ' screenshots max channel', mx, 'mean lum range', (min(mean),max(mean)) if mean else None)
        b.close()
fake = ['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture='+wav]
run('A_fake_mic', fake, base+'?mic', shots=1, samples=60)
run('A2_fake_mic_demo', fake, base+'?demo&mic', shots=1, samples=30)
run('A3_fake_mic_config_off', fake, base, samples=5)                                  # no ?mic -> stays off
run('A4_fake_mic_4_3', fake, base+'?mic', shots=1, samples=24, viewport=(1024,768))
run('B_denied', ['--deny-permission-prompts'], base+'?mic', samples=10)
run('C_nodevice', ['--use-fake-ui-for-media-stream'], base+'?mic', samples=10)
