"""Draws the small round pictures of the stretches: stretch.webp and stretch-f.webp, 10 in a row, in the order of the list. python3 tools/player/thumbs.py"""
import asyncio, base64, functools, http.server, io, os, sys, threading
from PIL import Image
from playwright.async_api import async_playwright
L = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..')); S = 144
# moment of the movement for the picture, when the middle is not the clearest
AT = dict(wlunge=.3, heeltoe=.75, seattoe=.17, childcobra=.6, lungetw=.3, wgs=.5, spider=.3, birddog=.26, cossack=.3, latlunge=.3, legswf=.5, kneehug=.26, heelwalk=.12, deadbug=.26, calfecc=.05, squatst=.35, hipcirc=.3, h9090=.0, armcirc=.0, foamroll=.5, catcamel=.0)
def srv():
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(s, *a): pass
        def do_GET(s):
            if s.path != '/t.html': return super().do_GET()
            d = b'<body style="margin:0"><script src="lib.js"></script><div id=b style="width:300px;height:300px"></div>'; s.send_response(200); s.send_header('content-type', 'text/html'); s.end_headers(); s.wfile.write(d)
    h = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=L)); threading.Thread(target=h.serve_forever, daemon=True).start(); return h.server_port
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); g = await b.new_page(viewport=dict(width=300, height=300)); g.on('pageerror', lambda e: print('ERR', e)); await g.goto(f'http://127.0.0.1:{srv()}/t.html')
        ids = await g.evaluate('STRETCH.flatMap(s => s.l).map(e => e.id)')
        for body, f in ('m', ''), ('f', '-f'):
            R = Image.new('RGBA', (S * 10, S * ((len(ids) + 9) // 10)))
            for i, k in enumerate(ids):
                d = await g.evaluate("""async ([k, B, t]) => { const m = await import('/anim3d.js'); window.A?.dispose(); const A = window.A = await m.mount(document.querySelector('#b'), k + '|bw', LIB.find(e => e.id === k).m, { still: true, body: B }); A.still(t);
                  const P = A.skin.points, lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < P.length; i++) { const c = i % 3; lo[c] = Math.min(lo[c], P[i]); hi[c] = Math.max(hi[c], P[i]) }
                  const s = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]); A.still(t, undefined, { at: [0, 1, 2].map(c => (lo[c] + hi[c]) / 2), size: Math.max(1.12, Math.min(1.95, s * .95)) }); return document.querySelector('canvas').toDataURL() }""", [k, body, AT.get(k, .5)])
                R.paste(Image.open(io.BytesIO(base64.b64decode(d.split(',')[1]))).convert('RGBA').resize((S, S), Image.LANCZOS), (S * (i % 10), S * (i // 10)))
            R.save(f'{L}/stretch{f}.webp', quality=84, method=6); w = Image.new('RGBA', R.size, 'white'); w.alpha_composite(R); w.convert('RGB').save(f'/tmp/stretch-{body}.png')
        print(len(ids)); await b.close()
asyncio.run(main())
