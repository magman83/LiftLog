"""Draws the muscle map from the body of the 3D exercises: map.webp (from the front and the back) and map-id.webp (red: number of the
muscle x 12, green: how strongly its colour shows), and the same for the female body with -f. The muscles are in areas.py.
Needs a clone of https://github.com/cihataykas/talktofit-3d-exercises (MIT) and playwright: python3 tools/map/make.py <clone>"""
import asyncio, base64, functools, http.server, io, os, sys, threading
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from playwright.async_api import async_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..')); sys.path.insert(0, sys.argv[1] + '/motions')
from rig import Rig
from areas import AREAS
MID = ['-', 'ch', 'fd', 'sd', 'rd', 'bi', 'tr', 'fo', 'la', 'ub', 'lb', 'ab', 'gl', 'qu', 'ha', 'ca', 'ad', 'br', 'tp']
W, H, BIG = 520, 973, 2

def body(sex):
    r = Rig(f'body-grip-{sex}'); n = len(r.rest); rest = r.rest.copy()
    if sex == 'female': # close the gap at the wrist
        for k in 'LR':
            up = r.at['elbow' + k] - r.at['wrist' + k]; rest += r.weight[:, [r.joints.index('grip' + k)]] * up / np.linalg.norm(up) * .011
    fn = np.cross(rest[r.tri[:, 1]] - rest[r.tri[:, 0]], rest[r.tri[:, 2]] - rest[r.tri[:, 0]]); vn = np.zeros((n, 3)); np.add.at(vn, r.tri.ravel(), np.repeat(fn, 3, 0)); vn /= np.linalg.norm(vn, axis=1, keepdims=True) + 1e-12
    o, size = r.header['layout']['indices']; b = lambda a, t: base64.b64encode(np.ascontiguousarray(a, t).tobytes()).decode()
    return dict(sex=sex, pos=b(rest[r.weld], 'f4'), nor=b(vn[r.weld], 'f4'), uv=b(r.uv, 'f4'), idx=b(np.frombuffer(r.raw[o:o + size], np.uint16), 'u2'), h=float(rest[:, 1].max()), W=W * BIG, H=H * BIG)

def muscles(side):
    a = np.zeros((H, W, len(MID)))
    for k, shapes in side.items():
        m = Image.new('L', (W * 4, H * 4)); d = ImageDraw.Draw(m)
        for s in shapes: d.polygon([(x * 4, y * 4) for x, y in s], fill=255); d.polygon([((519 - x) * 4, y * 4) for x, y in s], fill=255)
        a[..., MID.index(k)] = np.array(m.filter(ImageFilter.GaussianBlur(5)).resize((W, H), Image.BOX)) / 255
    br = a[..., [MID.index('br')]].copy(); a *= 1 - br; a[..., [MID.index('br')]] = br # the brachialis lies in the gap between its neighbours
    best = a.argmax(-1); v = np.minimum(1, .35 * a.max(-1) + .65 * a.sum(-1)); return np.stack([np.where(v > .02, best * 12, 0), v * 225, v * 0], -1).round().astype(np.uint8)

async def main():
    handler = functools.partial(type('Q', (http.server.SimpleHTTPRequestHandler,), {'log_message': lambda *a: None}), directory=ROOT)
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler); threading.Thread(target=srv.serve_forever, daemon=True).start()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        for sex, f in ('male', ''), ('female', '-f'):
            g = await b.new_page(); g.on('pageerror', lambda e: print('ERR', e)); await g.goto(f'http://127.0.0.1:{srv.server_port}/tools/map/draw.html'); grey = Image.new('RGBA', (W * 2, H))
            for i, u in enumerate(await g.evaluate('d => draw(d)', body(sex))): grey.paste(Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGBA').resize((W, H), Image.LANCZOS), (W * i, 0))
            grey.save(ROOT + f'/map{f}.webp', quality=90, method=6); Image.fromarray(np.concatenate([muscles(s) for s in AREAS[sex]], 1)).save(ROOT + f'/map-id{f}.webp', lossless=True, method=6)
        await b.close()
asyncio.run(main())
