"""Puts the stretches of stretches.txt into the app: python3 tools/player/stretches.py <clone of talktofit-3d-exercises with motions/t_stretch.py built>
Copies the clips, writes stretch.ts and the list in lib.js. Then build.sh, tools/player/thumbs.py and tools/build.py.
A line: id | name | clip | t timed, u one side at a time | usual seconds or reps | also known as | steps | what matters most"""
import json, os, re, shutil, struct, sys
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..')); D = sys.argv[1] + '/data/'
C = {e['id']: e for e in json.load(open(D + 'catalog.json'))}
CODE = {'Quads': 'qu', 'Glutes': 'gl', 'Hamstrings': 'ha', 'Adductors': 'ad', 'Abductors': 'av', 'Calves': 'ca', 'Tibialis': 'ti', 'Hip Flexors': 'hf', 'Chest': 'ch', 'Front Delts': 'fd', 'Side Delts': 'sd', 'Rear Delts': 'rd', 'Triceps': 'tr', 'Biceps': 'bi', 'Forearms': 'fo', 'Lats': 'la', 'Upper Back': 'ub', 'Traps': 'tp', 'Lower Back': 'lb', 'Core': 'ab', 'Obliques': 'ob', 'Neck': 'ne'}
L = {'Only half of the way': 'Only half the way', 'Heels sink only half of the way': 'Heels sink only half the way'}
clips, tips, wrong, lines = {}, {}, {}, []
for l in open('tools/player/stretches.txt').read().strip().split('\n'):
    if l[0] == '#': lines.append(l); continue
    i, name, clip, fl, d, al, how, tip = l.split('|'); e = C[clip]
    clips[i + '|bw'] = [clip, [['*', m['share']] for m in e['muscles']]]; tips[i + '|bw'] = tip.replace("'", '’'); wrong[clip] = [[m['id'], m['region'], L.get(m['label'], m['label'])] for m in e['mistakes']]
    seen = {}
    for m in e['muscles']: seen.setdefault(CODE[m['name']], round(100 * m['share']))
    lines.append('|'.join([i, name, ' '.join(k + str(v) for k, v in seen.items()), fl, d, al, how]))
    for s in 'male', 'female':
        f = f'clips/{clip}-{s}.bin'; shutil.copy(D + f, 'ex3d/' + f); b = open(D + f, 'rb').read(); h = json.loads(b[8:struct.unpack('<I', b[4:8])[0]])
        need = [f'rigs/{h["rig"]}'] + [f'equipment/{n}' for n in [h.get('prop'), h.get('stationary'), *[p[0] for p in h.get('pieces', [])], *h.get('rigid', [])] if n]
        for n in need:
            for x in '.json', '.bin':
                if not os.path.exists('ex3d/' + n + x): shutil.copy(D + n + x, 'ex3d/' + n + x)
js = lambda o: '{\n' + ''.join(f'  {json.dumps(k, ensure_ascii=False)}: {json.dumps(v, ensure_ascii=False)},\n' for k, v in o.items()) + '}'
open('tools/player/stretch.ts', 'w').write('// Written by stretches.py. The stretches: clip and strength of each muscle in it, what matters most, common mistakes.\nexport const CLIPS2: Record<string, [string, [string, number][], number?]> = ' + js(clips) + '\nexport const TIPS2: Record<string, string> = ' + js(tips) + '\nexport const MISTAKES2: Record<string, [string, string, string][]> = ' + js(wrong) + '\n')
p = open('lib.js').read(); a, b = '/*STRETCH*/`', '`/*END*/'; i, j = p.index(a) + len(a), p.index(b); open('lib.js', 'w').write(p[:i] + '\n' + '\n'.join(lines) + '\n' + p[j:])
print(len(clips), 'stretches')
