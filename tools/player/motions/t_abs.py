"""Lift Log's own weighted and wheel exercises, made with the motion tools of TalktoFit 3D Exercises (MIT). Copy to motions/sets/ of a clone and run
python3 motions/build.py set:t_abs"""
from pathlib import Path
import mistakes, shapes
from mistakes import M, add, each, half, neck, arch
from lib import *
import numpy as np
from sets.m_core import matf, FEET, FL, REP
from sets.e_glutes import roman
from sets.s_machines import on_bench, hooked, pads, UP
from sets.i_raise import SW
MINE = {}; before = mistakes.of
mistakes.of = lambda e: MINE[e['id']] if e['id'] in MINE else before(e)
def own(name, m, keys, sec, times, base, wrong, **kw): ex(name, m, keys, sec, times, base, **kw); MINE[ALL[-1]['id']] = wrong
RUSH = ('tempo', 'Rushing the reps', 'torso', 'home', None)

# --- a plate held flat on the chest by its rim
def chest_plate(more, tilt=0.):
    def g_(g):
        more(g); c = g.J.index('chest')
        def at(i): R = g.M[i][c][:, :3] @ pitch(tilt); return np.stack([R[:, 0], R[:, 1], R[:, 2]], 1), g.mid(i)
        g.carry('plate-front', at)
    return g_
HUG = dict(h=(.035, -.13, .205), th=(0, 1, .15), el=(.75, -1, -.25)); LAID = {**HUG, 'el': (1, -.55, .45)}; HK = dict(af='c', arm='ik', rig='grip')
b = lying(-18); b.update(LAID)
own('Plate Decline Crunch', 'co ob.3', [dict(bend=2), dict(bend=42, lean=-102, nod=14)], 2.8, REP, b,
    [neck(13), half('Shoulders hardly leave the bench', 'torso', .4, 'side'), RUSH], root='fix', leg='fk', lf='w', gear=chest_plate(lambda g: g.bench(False)), camera=(1, .22, .5), **HK)
E_ = ALL[-1]; P_ = on_bench(E_, 'ab-bench'); hooked(E_, P_, .15, (.547, .652), (0, .80, .60), (0, -.60, .80)); near = min(P_.spots('back|seat|^pad', 'uphol'), key=lambda q: abs(q['mid'][2] - E_['spec']['base']['hip'][2]))
E_['spec']['modes']['sit'] = pads(P_, (('pelvis',), near, UP, None)) + [('hips', lambda sw, p, z=E_['spec']['base']['hip'][2]: V(0, 0, z), (0, 0, 1))]
own('Plate Crunch', 'co ob.3', [dict(bend=0, lean=-87), dict(bend=40, lean=-86, nod=12)], 2.8, REP, {'lean': -90, 'nod': 4, **FEET, **LAID},
    [neck(13), half('Shoulders hardly leave the floor', 'torso', .4, 'side'), RUSH], **{**FL, **HK, 'gear': chest_plate(matf())})
own('Plate 45 Degree Back Extension', 'lb g.9 h.8', [dict(lean=46, bend=-3, nod=-4), dict(lean=106, bend=20, nod=4)], 3.8, LOWER, {'hip': (0, .86, 0), 'hf': -45, 'kb': 4, 'ha': 3, **HUG},
    [M('over', 'Leaning back past a straight line', 'back', 'side', each(lambda k, x: k.update(lean=k['lean'] - 24 * (1 - x), bend=k['bend'] - 18 * (1 - x)))), neck(), RUSH], root='fix', leg='fk', lf='w', gear=chest_plate(roman(45)), camera=(1, .22, .5), **HK)

# --- Russian twist with a plate or a kettlebell in front of the chest
def front_plate(g):
    matf(-.9, .7)(g); c = g.J.index('chest'); g.carry('plate-front', lambda i: (g.M[i][c][:, :3], g.mid(i)))
def twist(name, h, s=38, **kw): own(name, 'ob co.9 hf.4', [dict(twist=s, look=-14), dict(twist=-s, look=14)], 3.0, [(0, 0), (.06, 0), (.46, 1), (.56, 1), (.96, 0), (1, 0)],
    {'lean': -42, 'bend': 22, 'nod': 8, 'hf': 129, 'kb': 66, 'ha': 3, 'ap': 6, 'h': h, 'th': (.1, 1, .15), 'el': (.7, -1, -.1)},
    [M('arms', 'Only the arms move', 'torso', 'home', each(lambda k, x: k.update(twist=k['twist'] * .3))), neck(), RUSH], root='rest', on=('pelvis',), af='c', arm='ik', leg='fk', lf='w', rig='grip', camera=(.9, .26, .9), **kw)
twist('Plate Russian Twist', (.03, -.13, .40), gear=front_plate); twist('Kettlebell Russian Twist', (-.130, -.16, .38), prop='goblet-kettlebell', gear=matf(-.9, .7))

# --- ab wheel: kneeling, the wheel rolls along the floor under straight arms
R_ = .095
def wheel(m):
    shapes.tube(m, [-.022, 0, 0], [.022, 0, 0], R_, 0x23272C); shapes.tube(m, [-.0235, 0, 0], [.0235, 0, 0], R_ * .74, 0x8E979F); shapes.tube(m, [-.027, 0, 0], [.027, 0, 0], .024, 0x3A4047)
    for a in range(6): c, s = np.cos(a * np.pi / 3), np.sin(a * np.pi / 3); shapes.tube(m, [-.0255, .047 * c, .047 * s], [.0255, .047 * c, .047 * s], .0115, 0x565F68)
    shapes.tube(m, [-.17, 0, 0], [.17, 0, 0], .009, 0xB9C0C6)
    for s in (-1, 1): shapes.tube(m, [s * .050, 0, 0], [s * .165, 0, 0], .0155, 0x2B2F36)
DATA = Path(mistakes.__file__).resolve().parents[1] / 'data'; HELD['ab-wheel'] = lambda: shapes.make(wheel); HELD['ab-wheel']().save(DATA / 'equipment', 'ab-wheel')
def roll_on(g): g.mat(-.62, 1.55); z0 = g.keep('wheel', lambda: g.mid(0)[2]); g.carry('ab-wheel', lambda i: (pitch(np.degrees((g.mid(i)[2] - z0) / R_)), g.mid(i) * V(0, 1, 1)))
OUTW = dict(hf=-52, kb=37, lean=84, bend=14, nod=-10, h=(.105, .085, 1.44))
own('Ab Wheel Rollout', 'co la.5 fd.4', [dict(hf=6, kb=99, lean=50, bend=26, nod=0, h=(.105, .085, .53)), OUTW], 4.2, REP, {'pin': (0, .056, 0), 'ha': 4, 'ap': 66, 'th': (-1, 0, 0), 'el': (.45, .1, -1)},
    [M('arch', 'Lower back sags', 'back', 'side', add(1, .1, bend=-34, lean=22, hf=-8, kb=-8, h=(0, 0, -.03))), M('hips', 'Hips stay back', 'hips', 'side', add(1, 0, hf=36, kb=36, lean=17, nod=-16, h=(0, 0, -.20))), neck()],
    root='pin', at='knees', leg='fk', lf='w', arm='ik', hand='w', soft=True, rig='grip', gear=roll_on, camera=(1, .22, .5))

# --- wrist curl with the bar behind the back
own('Barbell Behind the Back Wrist Curl', 'fa', [dict(wr=-26), dict(wr=52)], 2.6, REP, {**SW, 'lean': 5, 'u': (.15, -1, -.24), 'el': (.3, 0, -1), 'eb': 7, 'tw': 178},
    [half('Only half of the way', 'wrists', .45), M('elbows', 'Elbows bend to help', 'elbows', 'side', add(1, 0, eb=34)), RUSH], rig='grip', prop='bar-light', camera=(-.75, .2, -1))
