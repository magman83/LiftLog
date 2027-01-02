"""Draws the small round pictures of exercises that are new at the end of TH in app.js into thumbs.webp and thumbs-f.webp: python3 tools/player/thumbs2.py exercise|equipment:moment[:zoom] ..."""
import asyncio, base64, functools, http.server, io, os, re, sys, threading
from PIL import Image
from playwright.async_api import async_playwright
L = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..')); S = 144; TH = re.search(r"const TH = '([^']*)'", open(L + '/app.js').read())[1].split(' ')
def srv():
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(s, *a): pass
        def do_GET(s):
            if s.path != '/t.html': return super().do_GET()
            d = b'<body style="margin:0"><script src="lib.js"></script><div id=b style="width:300px;height:300px"></div>'; s.send_response(200); s.send_header('content-type', 'text/html'); s.end_headers(); s.wfile.write(d)
    h = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=L)); threading.Thread(target=h.serve_forever, daemon=True).start(); return h.server_port
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); g = await b.new_page(viewport=dict(width=300, height=300)); g.on('pageerror', lambda e: print('ERR', e)); await g.goto(f'http://127.0.0.1:{srv()}/t.html'); W = Image.new('RGB', (S * len(sys.argv[1:]), S * 2), 'white')
        for r, (body, f) in enumerate((('m', ''), ('f', '-f'))):
            o = Image.open(f'{L}/thumbs{f}.webp').convert('RGBA'); R = Image.new('RGBA', (S * 10, S * ((len(TH) + 9) // 10))); R.paste(o, (0, 0))
            for c, a in enumerate(sys.argv[1:]):
                k, t, *z = a.split(':'); i = TH.index(k); e, q = k.split('|')
                d = await g.evaluate("""async ([k, e, q, B, t, z]) => { const m = await import('/anim3d.js'); window.A?.dispose(); const x = LIB.find(x => x.id === e), A = window.A = await m.mount(document.querySelector('#b'), k, x.v[q]?.m || x.m, { still: true, body: B }); A.still(t);
                  const P = A.skin.points, lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < P.length; i++) { const c = i % 3; lo[c] = Math.min(lo[c], P[i]); hi[c] = Math.max(hi[c], P[i]) }
                  const s = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]); A.still(t, undefined, { at: [0, 1, 2].map(c => (lo[c] + hi[c]) / 2), size: Math.max(1.12, Math.min(1.95, s * .95)) * z }); return document.querySelector('canvas').toDataURL() }""", [k, e, q, body, float(t), float(z[0]) if z else 1])
                m = Image.open(io.BytesIO(base64.b64decode(d.split(',')[1]))).convert('RGBA').resize((S, S), Image.LANCZOS); R.paste(m, (S * (i % 10), S * (i // 10))); w = Image.new('RGBA', m.size, 'white'); w.alpha_composite(m); W.paste(w.convert('RGB'), (S * c, S * r))
            R.save(f'{L}/thumbs{f}.webp', quality=90, method=6)
        W.save('/tmp/thumbs-new.png'); await b.close()
asyncio.run(main())
