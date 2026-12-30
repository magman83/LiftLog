"""Run before every update: python3 tools/build.py
Writes sw.js with a fingerprint of each file, so phones notice what changed and keep a complete copy for use without signal."""
import hashlib, json, os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
names = sorted(f for f in os.listdir('.') if os.path.isfile(f) and f.split('.')[-1] in ('html', 'js', 'css', 'json', 'webp', 'png', 'woff2') and f != 'sw.js')
files = {f: hashlib.sha256(open(f, 'rb').read()).hexdigest()[:12] for f in names}
# The 3D exercises are many files that always change together: one fingerprint for the whole folder
x3 = hashlib.sha256()
for d, _, l in sorted(os.walk('ex3d')):
    for f in sorted(l): x3.update((d + '/' + f).encode()); x3.update(open(os.path.join(d, f), 'rb').read())
src = open('tools/sw.src.js').read(); assert src.count('{/*FILES*/}') == 1 and src.count('/*X3*/') == 1
open('sw.js', 'w').write(src.replace('{/*FILES*/}', json.dumps(files)).replace('/*X3*/', x3.hexdigest()[:12]))
print(len(files), 'files,', sum(map(os.path.getsize, names)) // 1024, 'KB')
