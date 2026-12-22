"""Renders the icons, splash and store graphic from vector shapes. Needs playwright and Chrome.
Run: python3 scripts/make_art.py"""
import base64, os
from playwright.sync_api import sync_playwright
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
FONT = base64.b64encode(open(f'{ROOT}/node_modules/@expo-google-fonts/bowlby-one/400Regular/BowlbyOne_400Regular.ttf', 'rb').read()).decode()
PIP = '''<path d="M36 6 Q30 -22 46 -30 Q46 -16 56 -24 Q62 -8 62 6 Z" fill="#E59A1C"/><rect width="100" height="100" rx="27" fill="#E59A1C"/>
<rect width="100" height="88" rx="27" fill="#FFD23F"/><rect x="14" y="9" width="34" height="9" rx="4.5" fill="#fff" opacity=".55"/>
<ellipse cx="48" cy="43" rx="12.5" ry="15" fill="#fff"/><ellipse cx="80" cy="43" rx="11" ry="15" fill="#fff"/>
<ellipse cx="52.5" cy="44" rx="6" ry="8.5" fill="#2A1033"/><ellipse cx="83.5" cy="44" rx="5.5" ry="8.5" fill="#2A1033"/>
<circle cx="50" cy="40" r="2.2" fill="#fff"/><circle cx="81.5" cy="40" r="2.2" fill="#fff"/>
<path d="M58 64 Q66 72 74 64" stroke="#2A1033" stroke-width="5" stroke-linecap="round" fill="none"/><ellipse cx="32" cy="62" rx="7" ry="4.5" fill="#FF6B4A" opacity=".45"/>'''
MONO = '''<path fill-rule="evenodd" d="M27 0 H36 Q30 -22 46 -30 Q46 -16 56 -24 Q62 -8 62 0 H73 A27 27 0 0 1 100 27 V73 A27 27 0 0 1 73 100 H27 A27 27 0 0 1 0 73 V27 A27 27 0 0 1 27 0 Z
M48 28 A12.5 15 0 1 0 48 58 A12.5 15 0 1 0 48 28 Z M80 28 A11 15 0 1 0 80 58 A11 15 0 1 0 80 28 Z" fill="#fff"/>'''
SKY = '<defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#FF8F6B"/><stop offset="1" stop-color="#FFE3A8"/></linearGradient></defs>'
def pillar(x, w, top, bottom, cap):
    y = top if cap == 'top' else bottom - w * .28
    return f'<rect x="{x}" y="{top}" width="{w}" height="{bottom-top}" fill="#3E1539"/><rect x="{x}" y="{top}" width="{w*.24}" height="{bottom-top}" fill="#fff" opacity=".1"/><rect x="{x-w*.12}" y="{y}" width="{w*1.24}" height="{w*.28}" rx="{w*.12}" fill="#FFE9C7"/>'
def scene(w, h, body='', mesa=1.0, ground=.86):
    g = h * ground
    ridge = lambda d, c, s, dy: f'<g transform="translate(0 {g-200*s+dy}) scale({s})"><path d="{d}" fill="{c}"/><path d="{d}" fill="{c}" transform="translate(400 0)"/><path d="{d}" fill="{c}" transform="translate(800 0)"/></g>'
    far = 'M0 70 H34 L44 34 H104 L112 58 H150 L166 20 H214 L224 48 H262 L272 70 H318 L330 42 H372 L382 70 H401 V200 H0 Z'
    near = 'M0 92 Q30 92 40 70 L48 44 H92 L104 84 Q124 100 160 96 L172 60 H232 L240 88 Q280 108 312 92 L322 66 H356 L366 92 H401 V200 H0 Z'
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">{SKY}<rect width="{w}" height="{h}" fill="url(#g)"/><circle cx="{w*.76}" cy="{h*.3}" r="{h*.17}" fill="#FFF3CF"/>{ridge(far,"#F58A66",mesa,-h*.09)}{ridge(near,"#CF4E5C",mesa,h*.02)}{body}<rect y="{g}" width="{w}" height="{h}" fill="#6A2549"/><rect y="{g}" width="{w}" height="{h*.018}" fill="#FFE9C7"/></svg>'
def pip(x, y, s, rot=-9, art=PIP): return f'<g transform="translate({x} {y}) rotate({rot} {50*s} {50*s}) scale({s})">{art}</g>'
clear = lambda body: f'<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">{body}</svg>'
icon = scene(1024, 1024, pillar(640, 230, -10, 250, 'bottom') + pillar(640, 230, 770, 1024, 'top') + pip(250, 300, 4.7), 2.2)
text = f'<style>@font-face{{font-family:B;src:url(data:font/ttf;base64,{FONT})}}text{{font-family:B}}</style>'
feature = scene(1024, 500, pillar(800, 84, -10, 150, 'bottom') + pillar(800, 84, 330, 500, 'top') + pip(600, 175, 1.35)
    + text + '<text x="70" y="215" font-size="118" fill="#2A1033">GAP</text><text x="70" y="329" font-size="118" fill="#B8391F">JUMP</text><text x="70" y="325" font-size="118" fill="#FFF7E8">JUMP</text>', 1.15)
JOBS = [
    ('assets/icon.png', icon, 1024, 1024, False), ('design/store/play-store-icon-512.png', icon, 512, 512, False),
    ('assets/adaptive-icon-background.png', scene(1024, 1024, '', 2.2, .74), 1024, 1024, False),
    ('assets/adaptive-icon-foreground.png', clear(pip(302, 330, 4.2)), 1024, 1024, True),
    ('assets/adaptive-icon-monochrome.png', clear(pip(302, 330, 4.2, art=MONO)), 1024, 1024, True),
    ('assets/splash-icon.png', clear(pip(222, 290, 5.8, 0)), 1024, 1024, True),
    ('design/store/feature-graphic-1024x500.png', feature, 1024, 500, False),
]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for path, svg, w, h, alpha in JOBS:
        pg = b.new_page(viewport={'width': w, 'height': h})
        pg.set_content(f'<body style="margin:0;background:transparent">{svg}<style>svg{{display:block;width:{w}px;height:{h}px}}</style>')
        pg.evaluate('document.fonts.ready'); pg.wait_for_timeout(150)
        pg.screenshot(path=f'{ROOT}/{path}', omit_background=alpha); pg.close()
    b.close()
