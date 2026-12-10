import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page()
    pg.on('console', lambda m: print('console', m.type, m.text))
    pg.on('pageerror', lambda e: print('pageerror', e))
    pg.goto(sys.argv[1], wait_until='load'); pg.wait_for_timeout(800)
    b.close()
