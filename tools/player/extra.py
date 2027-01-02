"""Copies clips and what they need into ex3d: python3 tools/player/extra.py <clone of talktofit-3d-exercises with motions/t_abs.py built>"""
import json, os, shutil, struct, sys
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..')); D = sys.argv[1] + '/data/'
NEW = 'decline-crunch plate-decline-crunch dumbbell-decline-crunch-behind-head hanging-knee-raises ab-wheel-rollout plate-45-degree-back-extension plate-crunch plate-russian-twist kettlebell-russian-twist barbell-behind-the-back-wrist-curl cable-low-to-high-fly'.split()
for clip in NEW:
    for s in 'male', 'female':
        f = f'clips/{clip}-{s}.bin'; shutil.copy(D + f, 'ex3d/' + f); b = open(D + f, 'rb').read(); h = json.loads(b[8:struct.unpack('<I', b[4:8])[0]])
        rig = f'rigs/{h["rig"]}'
        for n in [rig] + [f'equipment/{n}' for n in [h.get('prop'), h.get('stationary'), *[p[0] for p in h.get('pieces', [])], *h.get('rigid', [])] if n]:
            for x in '.json', '.bin':
                if not os.path.exists('ex3d/' + n + x) or n.endswith('ab-wheel'): shutil.copy(D + n + x, 'ex3d/' + n + x); print('+', n + x)
                elif open(D + n + x, 'rb').read() != open('ex3d/' + n + x, 'rb').read(): print('DIFFERENT', n + x)
