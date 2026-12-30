"""Lift Log's own stretches, made with the motion tools of TalktoFit 3D Exercises (MIT). Copy to motions/sets/ of a clone and run
python3 motions/build.py set:t_stretch"""
import mistakes
from mistakes import M, add, put, each, half, slouch, neck, arch, shrug, TEMPO
from lib import *
from sets.q_mobility import hold, SLOW, CAM, BY, SITF, FLO, LYB, LYW, CROOK
from sets.m_core import matf
from body import around
from gear import STEEL, PAD, BLUE
MINE = {}; before = mistakes.of
mistakes.of = lambda e: MINE[e['id']] if e['id'] in MINE else before(e)
def st(name, m, keys, sec, times, base, wrong, **kw): ex(name, m, keys, sec, times, base, **kw); MINE[ALL[-1]['id']] = wrong
ROUND = slouch(15, .5, 'Upper back rounds'); FAR = lambda r='hips', v='side', f=.45: half('Not far enough', r, f, v); JERKY = ('tempo', 'Bouncing or rushing', 'torso', 'home', None)

# --- sitting on the floor
SIT = dict(hip=(0, .115, 0)); GRAB = dict(root='fix', arm='ik', hand='w', soft=True, rig='grip', gear=matf(-.55, 1.15))
st('Butterfly Stretch', 'ad g.5 hf.3', [dict(lean=2, bend=6), dict(lean=24, bend=16, nod=-6)], 6.0, SLOW,
   {**SIT, 'ft': (.045, -.028, .37), 'kn': (1, .28, .30), 'h': (.045, .085, .47), 'th': (.2, .3, 1), 'el': (1, -.2, -.3)},
   [ROUND, M('knees', 'Knees pushed up, not relaxed down', 'knees', 'front', add(1, 1, kn=(0, .9, 0))), JERKY], leg='follow', camera=(.55, .3, 1), **GRAB)
LONG = dict(hf=90, kb=3, ha=4, ap=-6)
st('Seated Forward Fold', 'h lb.6 ca.4 g.3', [dict(lean=-2, bend=4, h=(.13, .22, .46)), dict(lean=30, bend=44, nod=6, h=(.10, .15, .84))], 6.0, SLOW,
   {**SIT, **LONG, 'th': (-.3, .6, 1), 'el': (1, .2, -.4)},
   [M('knees', 'Knees bend', 'knees', 'side', each(lambda k, x: k.update({n + s: q for s in 'LR' for n, q in (('hf', 90 + 26 * x), ('kb', 3 + 54 * x))}))), slouch(30, 0., 'Rounding from the upper back'), FAR('torso')], leg='fk', lf='w', camera=(1, .22, .45), **GRAB)
WIDE = dict(hf=90, kb=3, ha=33, ap=-6); UPS = dict(lean=0, bend=4, h=(.24, .24, .36))
def reach(s):
    a, b = (.52, .19, .70), (-.40, .23, .66); k = dict(lean=20, pturn=16 * s, twist=16 * s, bend=36, side=-6 * s, nod=4)
    k.update({'hR': a, 'hL': b} if s > 0 else {'hL': a, 'hR': b}); return k
st('Seated Toe Touch', 'h ad.7 lb.5 ca.3', [UPS, reach(1), reach(1), UPS, dict(lean=30, bend=36, h=(.12, .10, .86)), dict(lean=30, bend=36, h=(.12, .10, .86)), UPS, reach(-1), reach(-1)], 11.0, [0, .10, .24, .34, .44, .57, .67, .77, .91],
   {**SIT, **WIDE, 'th': (-.3, .6, 1), 'el': (1, .2, -.3)}, [M('knees', 'Knees bend', 'knees', 'home', add(1, .6, hf=18, kb=38)), slouch(24, .3, 'Rounding from the upper back'), FAR('torso', 'home')], flow=True, leg='fk', lf='w', camera=(.45, .42, 1), **GRAB)
st('Seated Quadriceps Stretch', 'q hf.7', [dict(lean=-16, bend=0, h=(.25, 0, -.50)), dict(lean=-36, bend=-4, nod=14, h=(.26, 0, -.70))], 6.0, SLOW,
   {**SIT, 'hfL': 90, 'kbL': 4, 'haL': 6, 'apL': 4, 'ftR': (.235, -.045, -.10), 'knR': (.16, .02, 1), 'arR': 0, 'apR': 40, 'hy': -150, 'el': (.6, 0, -1)},
   [M('knees', 'Knee slides out to the side', 'knees', 'home', add(1, .8, only='R', kn=(1.7, 0, 0))), arch(-22, .3), FAR('torso')], root='fix', leg='follow', legL='fk', lf='w', arm='flat', rig='palm-bend', gear=matf(-.75, 1.1), camera=(.95, .28, .8))

# --- pigeon, child's pose and downward dog
st('Pigeon Pose', 'g ab.6 hf.6 q.3', [dict(lean=34, bend=-8, h=(.20, 0, .46)), dict(lean=60, bend=16, nod=0, h=(.17, 0, .74))], 7.0, SLOW,
   {'hip': (0, .185, 0), 'ftR': (-.12, -.075, .29), 'knR': (1, .02, .75), 'apR': 24, 'hfL': -73, 'kbL': 15, 'haL': 1, 'apL': 62, 'el': (.8, 0, -1), 'hy': 0},
   [M('hips', 'Hips tip to the side', 'hips', 'front', add(1, 1, pside=15, pturn=-10)), slouch(28, .8), FAR('torso')], root='fix', leg='fk', legR='follow', lf='w', arm='flat', rig='palm-bend', gear=matf(-.98, 1.0), camera=(1, .32, .62))
KNP = dict(pin=(0, .056, 0), ha=5, ap=62, el=(.25, 0, -1), hy=0); KNW = dict(root='pin', at='knees', axes=(0, 1, 1), leg='fk', lf='w', arm='flat', rig='palm-bend', gear=matf(-.98, 1.05), camera=(1, .22, .5))
CHILD = dict(hf=60, kb=148, lean=76, bend=24, nod=16); COBRA = dict(hf=-70, kb=23, ap=74, lean=64, bend=-36, nod=-8)
st('Childs Pose to Cobra', 'lb co.8 la.6 g.4', [CHILD, CHILD, dict(hf=2, kb=92, lean=91, bend=8, nod=-8), COBRA, COBRA, dict(hf=2, kb=92, lean=91, bend=8, nod=-8)], 8.0, [0, .18, .34, .50, .72, .87], {**KNP, 'h': (.20, 0, .74)},
   [M('shrug', 'Shoulders sink to the ears', 'shoulders', 'home', add(1, .3, sh=(0, .05, 0))), M('neck', 'Head is thrown back', 'neck', 'side', add(1, .2, nod=-30)), JERKY], flow=True, **KNW)
st('Childs Pose', 'lb la.9 g.5', [dict(hf=38, kb=127, lean=84, bend=10, nod=0), CHILD], 6.0, SLOW, {**KNP, 'h': (.19, 0, .62)},
   [M('half', 'Hips stay up, not back on the heels', 'hips', 'side', each(lambda k, x: k.update({n + s: q for s in 'LR' for n, q in (('hf', 22), ('kb', 110))}, lean=100, bend=10))), M('neck', 'Head is lifted', 'neck', 'side', add(1, 1, nod=-34)), JERKY], **KNW)
st('Downward Dog', 'h ca.8 la.6 fd.4', [dict(lean=121, hip=(0, .82, -.40), kn=(.05, -.1, 1), fp=26), dict(lean=127, hip=(0, .87, -.42), fp=4)], 6.0, SLOW,
   {'h': (.21, 0, .42), 'el': (.2, 0, -1), 'fw': .06, 'fo': 2, 'fz': -.74, 'kn': (.05, -.2, 1), 'nod': 0, 'bend': 12},
   [M('back', 'Back rounds', 'back', 'side', add(1, 1, bend=30, lean=-14)), shrug(.05, 1.), M('heels', 'Heels stay high', 'feet', 'side', add(1, 0, fp=24))], root='fix', arm='flat', rig='palm-bend', gear=matf(-1.0, .75), camera=(1, .22, .4))

# --- standing
FEET_ = dict(fw=.052, fo=6)
st('Standing Toe Touch', 'h lb.6 ca.4 g.3', [dict(lean=0, u=(.16, -1, .06)), dict(lean=78, bend=57, nod=14, drop=.012, u=(.0, -1, .02))], 6.0, SLOW, {**FEET_, 'el': (.5, 0, -1), 'eb': 6, 'tw': 105},
   [M('knees', 'Knees bend a lot', 'knees', 'side', add(1, 0, drop=.075)), M('neck', 'Head is lifted', 'neck', 'side', add(1, 0, nod=-44)), JERKY], rig='palm', camera=CAM)
SQD = dict(drop=.345, lean=26, bend=8, **FRONT)
st('Heel to Toe to Squat', 'q ca.8 ti.5 g.7', [dict(drop=.004, **LOOSE), dict(drop=.006, fp=-20, lean=8, hip=(0, 0, -.06), **LOOSE), dict(drop=.004, **LOOSE), dict(drop=-.045, fp=34, lean=1, **LOOSE), dict(drop=.004, **LOOSE), SQD, SQD], 7.6, [0, .12, .25, .38, .51, .70, .82], {'fw': .085, 'fo': 14, 'kn': (.24, 0, 1)},
   [M('knees', 'Knees cave in', 'knees', 'front', add(1, .1, kn=(-.6, 0, 0))), M('back', 'Back rounds', 'back', 'side', each(lambda k, x: k.update(bend=k['bend'] + 100 * max(0, k['drop'] - .05)))), JERKY], flow=True, rig='palm', camera=(1, .18, .6))
def front_wall(z): return lambda g: (g.box([0, 1.05, z * g.S + .03], [1.3, 2.1, .06], 0xDDE2E6, .01), 0)
def on_wall(f, k, sd, sh, p, A):
    """The open hand flat on a wall in front, fingers up."""
    Q = around(k, V(-sd, 0, 0), f.b)(V(0, 0, 1)); h = p['h' + k]; Q2 = pitch(-90) @ Q
    return V(sd * h[0] * f.S, h[1] * f.S, h[2] * f.S - f.b.lay(k, Q, 0, 0)[1]), (lambda a: Q2), unit(A @ V(sd * .8, -1, -.1))
PUSH = dict(h=(.19, 1.27, .50)); WAL = dict(root='high', arm='own', own_arm=on_wall, rig='palm-bend', gear=front_wall(.50), camera=(1, .16, .1))
st('Wall Calf Stretch', 'ca', [dict(hip=(0, 0, -.12), lean=9, drop=.045), dict(hip=(0, 0, -.02), lean=15, drop=.075)], 6.0, SLOW, {'fwR': .05, 'fwL': .05, 'fzR': .12, 'fzL': -.52, 'fo': 1, 'kn': (.03, 0, 1), **PUSH},
   [M('heels', 'Back heel lifts', 'feet', 'side', add(1, .2, only='L', fp=24)), M('soft', 'Back foot turns out', 'feet', 'home', add(1, 1, only='L', fo=42)), FAR('hips')], **WAL)
st('Bent Knee Wall Calf Stretch', 'ca', [dict(hip=(0, 0, -.09), lean=7, drop=.075), dict(hip=(0, 0, -.045), lean=9, drop=.135)], 6.0, SLOW, {'fwR': .05, 'fwL': .05, 'fzR': .10, 'fzL': -.26, 'fo': 1, 'kn': (.03, 0, 1), **PUSH},
   [M('heels', 'Back heel lifts', 'feet', 'side', add(1, .2, only='L', fp=22)), M('half', 'Back knee stays straight', 'knees', 'side', each(lambda k, x: k.update(drop=.045, fzL=-.50))), M('knees', 'Knees cave in', 'knees', 'front', add(1, .4, kn=(-.45, 0, 0)))], **WAL)
def rail_front(g): z = .50 * g.S; y = 1.04 * g.S; [g.beam([x, 0, z], [x, y, z], .045) for x in (-.80, .80)]; g.tube([-.87, y, z], [.87, y, z], .02, STEEL); [g.box([x, .02, z], [.07, .04, .40]) for x in (-.80, .80)]
st('Leg Swings Side to Side', 'ab ad.9 g.5', [dict(haL=-20, hfL=15, side=2), dict(haL=8, hfL=10), dict(haL=42, hfL=2, side=-4, pside=3), dict(haL=8, hfL=10)], 2.2, None, {'fwR': .02, 'foR': 4, 'knR': (.06, 0, 1), 'kbL': 6, 'apL': 4, 'h': (.21, 1.065, .50), 'th': (-1, 0, 0), 'el': (.7, -.6, -.4), 'lean': 7, 'drop': .003},
   [M('side', 'Body swings along', 'torso', 'front', each(lambda k, x: k.update(side=float(k['side']) - .75 * (float(k['haL']) - 8)))), slouch(26), TEMPO], flow=True, root='high', legL='fk', lf='w', stand='R', arm='ik', hand='w', soft=True, rig='grip', gear=rail_front, camera=(.45, .16, 1))
def back_wall(g): z = min(g.at('waist')[2], g.at('neck')[2]) - .118 * g.S; g.box([0, 1.1, z - .03], [1.5, 2.2, .06], 0xDDE2E6, .01)
st('Wall Angels', 'ub rd.7 sd.6 tp.5', [dict(u=(1, -.35, -.02), eb=95), dict(u=(.42, 1, -.02), eb=28)], 4.8, SLOW, {'fw': .075, 'fz': .16, 'drop': .012, 'hip': (0, 0, 0), 'el': (0, -1, 0), 'tw': 90, 'bend': 0, 'lean': 0},
   [arch(-22, .6), M('away', 'Arms come off the wall', 'arms', 'side', add(1, .8, u=(0, 0, .55))), shrug(.05, .4)], root='high', rig='palm', gear=back_wall, camera=(.5, .12, 1))
st('Standing Quadriceps Stretch', 'q hf.6', [dict(hfL=6, kbL=118), dict(hfL=-10, kbL=134)], 6.0, SLOW, {'fwR': .022, 'foR': 4, 'knR': (.06, 0, 1), 'apL': 30, 'haL': 0, 'drop': .004, 'hL': (.115, .74, -.30), 'thL': (0, -.4, -1), 'elL': (.4, .1, -1), 'uR': (1, -.18, .3), 'elR': (0, -.4, -1), 'ebR': 12, 'twR': 100},
   [M('knees', 'Knee drifts out to the side', 'knees', 'front', add(1, 1, only='L', ha=26)), arch(-22, .6), M('lean', 'Body leans forward', 'torso', 'side', add(1, 1, lean=22))], root='bal', stand='R', legL='fk', lf='w', arm='fk', armL='ik', hand='w', soft=True, rig='grip', camera=(-1, .16, .35))
st('Standing Side Bend', 'ob la.8 ab.3', [dict(side=0), dict(side=20, pside=6, uR=(-.30, 1, .05)), dict(side=0), dict(side=0)], 6.0, [(0, 0), (.06, 0), (.36, 1), (.66, 1), (.94, 0), (1, 0)], {'fw': .08, 'fo': 8, 'uR': (.05, 1, .05), 'elR': (1, 0, .1), 'ebR': 14, 'twR': 90, **{k + 'L': v for k, v in HIPS.items()}},
   [M('twist', 'Chest turns forward', 'torso', 'home', add(1, 0, twist=-24, lean=10)), FAR('torso', 'home'), JERKY], rig='palm', camera=(.3, .14, 1))
st('Cross Body Shoulder Stretch', 'rd ub.5 sd.4', [dict(uR=(-.42, -.08, 1), hL=(-.10, 1.30, .30)), dict(uR=(-.95, -.02, .80), hL=(-.03, 1.32, .27))], 6.0, SLOW, {**FEET_, 'elR': (.5, -.6, 0), 'ebR': 8, 'twR': 150, 'thL': (0, 1, .2), 'elL': (.4, -1, .3)},
   [shrug(.05, 1.), M('twist', 'Body turns with the arm', 'torso', 'home', add(1, .3, twist=-26)), M('bent', 'Elbow bends', 'elbows', 'home', add(1, .8, only='R', eb=50))], arm='fk', armL='ik', hand='w', soft=True, rig='grip', camera=(.35, .14, 1))
st('Overhead Triceps Stretch', 'tr la.6', [dict(uR=(.36, 1, .12), hL=(-.25, 1.68, -.08)), dict(uR=(.06, 1, -.04), hL=(-.17, 1.75, -.11))], 6.0, SLOW, {**FEET_, 'elR': (.35, .1, 1), 'ebR': 134, 'twR': 90, 'thL': (-1, 0, .3), 'elL': (1, .3, -.5)},
   [arch(-13, .5), M('neck', 'Head is pushed forward', 'neck', 'side', add(1, .8, nod=30)), JERKY], arm='fk', armL='ik', hand='w', soft=True, rig='grip', camera=(.4, .16, 1))

# --- lying on the back
BACKW = {**LYW}; ARMS = dict(u=(.42, -1, -.02), el=(1, 0, -.2), eb=10, tw=175)
st('Knee to Chest Stretch', 'g lb.7 h.3', [dict(hfR=196, kbR=108, hR=(.16, .46, .12), hL=(-.08, .48, .13)), dict(hfR=222, kbR=132, hR=(.15, .40, -.06), hL=(-.07, .42, -.05))], 6.0, SLOW, {**LYB, 'hfL': 91, 'kbL': 4, 'haR': 6, 'th': (0, .7, -.6), 'el': (1, -.3, -.4)},
   [M('neck', 'Head lifts off the floor', 'neck', 'side', add(1, .5, nod=34)), M('knees', 'The other leg bends up', 'knees', 'side', add(1, .4, only='L', hf=42, kb=70)), FAR('hips')], **{**BACKW, 'arm': 'ik', 'hand': 'hip', 'af': 'w', 'soft': True, 'rig': 'grip'})
st('Figure Four Stretch', 'g ab.7 lb.3', [dict(hfR=168, kbR=84, ftL=(-.05, .385, .10)), dict(hfR=192, kbR=100, ftL=(-.05, .37, -.06))], 6.0, SLOW, {**LYB, 'haR': 2, 'knL': (1, .45, .25), 'apL': -4, 'hR': (.17, .25, .06), 'hL': (.03, .25, .06), 'th': (0, .8, -.5), 'el': (1, -.3, -.4)},
   [M('neck', 'Head lifts off the floor', 'neck', 'side', add(1, .5, nod=34)), FAR('hips'), JERKY], **{**BACKW, 'legL': 'follow', 'arm': 'ik', 'hand': 'hip', 'af': 'w', 'soft': True, 'rig': 'grip', 'camera': (1, .32, .9)})
st('Lying Hamstring Stretch', 'h ca.5', [dict(hfR=128, kbR=22), dict(hfR=172, kbR=6)], 6.0, SLOW, {**LYB, 'hfL': 91, 'kbL': 4, 'haR': 2, 'apR': -12, 'hR': (.16, .33, .06), 'hL': (-.02, .33, .06), 'th': (0, .8, -.5), 'el': (1, -.3, -.4)},
   [M('knees', 'Knee bends a lot', 'knees', 'side', add(1, 1, only='R', kb=44)), M('hips', 'Hips lift off the floor', 'hips', 'side', add(1, 0, lean=-24, bend=34)), M('neck', 'Head lifts off the floor', 'neck', 'side', add(1, .5, nod=34))], **{**BACKW, 'arm': 'ik', 'hand': 'hip', 'af': 'w', 'soft': True, 'rig': 'grip'})
st('Supine Spinal Twist', 'ob lb.8 g.5 ch.3', [dict(pturn=0, twist=0), dict(pturn=62, twist=-60, look=-20)], 7.0, SLOW, {**LYB, 'hf': 88, 'kb': 88, 'ha': 1, 'ap': 10, 'u': (1, -.05, -.02), 'el': (0, -1, -.4), 'eb': 6, 'tw': 160},
   [M('shoulder', 'Shoulder lifts off the floor', 'shoulders', 'home', add(1, 0, twist=26)), half('Knees stop halfway', 'knees', .5), JERKY], **{**BACKW, 'lf': 'p', 'on': ('pelvis', 'chest', 'thigh'), 'camera': (.75, .75, 1)})
