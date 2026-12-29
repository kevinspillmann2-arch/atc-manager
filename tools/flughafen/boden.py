"""python boden.py OUT  -  tower, jet bridges and ground vehicles for the 3D view (models/flughafen/boden.gz).
Frame: x right, s aft (the front of a vehicle points to -s), z up, metres. Uses the mesh helpers of tools/blender/aircraft.py."""
import sys, os, math, json, gzip
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../blender'))
from aircraft import Obj, tube, loft, lathe
M = {  # sRGB, roughness, metalness
 'white':((236,238,238),.35,0),'bframe':((203,206,206),.42,.15),'bdark':((118,124,127),.5,.3),'glow':((255,250,238),0,0),'cglass':((84,104,114),.05,.55),'inner':((214,212,204),.01,0),'innerf':((92,94,98),.01,0),'grey':((150,155,158),.5,.1),'lgrey':((196,199,200),.45,.05),'dark':((38,41,44),.7,0),'black':((20,21,22),.8,0),'tyre':((26,26,27),.9,0),'hub':((165,168,170),.4,.7),
 'yellow':((232,178,18),.4,0),'orange':((226,92,22),.45,0),'red':((190,36,32),.4,0),'blue':((32,70,128),.4,0),'green':((56,68,60),.5,.1),'dgreen':((40,50,45),.55,.1),'gglass':((34,46,52),.1,.7),'glass':((26,34,40),.08,.75),
 'steel':((172,176,179),.35,.8),'chrome':((215,218,220),.15,1),'belt':((30,31,33),.85,0),'floor':((92,96,98),.8,.1),'conc':((158,154,146),.9,0),'concd':((136,133,126),.92,0),'panel':((132,127,120),.55,.15),'panel2':((116,112,106),.55,.15),
 'paver':((214,211,202),.9,0),'groof':((96,124,88),.9,0),'lamp':((255,246,214),.2,0),'rlamp':((210,20,16),.25,0),'amber':((255,160,20),.25,0),'canvas':((66,72,76),.95,0),'bag1':((36,38,44),.7,0),'bag2':((112,36,34),.7,0),'bag3':((40,62,104),.7,0),'bag4':((120,96,62),.75,0),'alu':((190,194,196),.38,.65),'hiviz':((236,226,40),.6,0),'wood':((142,112,78),.8,0)}
OBJ = []
def new(n): o = Obj(n); OBJ.append(o); return o
def rot(v, ax, an):
    c, s = math.cos(an), math.sin(an); R = {'x': [[1,0,0],[0,c,-s],[0,s,c]], 'y': [[c,0,s],[0,1,0],[-s,0,c]], 'z': [[c,-s,0],[s,c,0],[0,0,1]]}[ax]; return np.asarray(v) @ np.array(R).T
def cb(o, c, size, mat, ch=.05, r=None):
    """box with chamfered edges, so that every edge catches some light"""
    h = np.array(size, float)/2; ch = min(ch, h.min()*.45); V, idx = [], {}
    for sx in (-1, 1):
        for sy in (-1, 1):
            for sz in (-1, 1):
                for a in range(3): p = np.array([sx, sy, sz])*h; q = p-np.array([sx, sy, sz])*ch; q[a] = p[a]; idx[sx, sy, sz, a] = len(V); V.append(q)
    F = []
    for a in range(3):
        b, d = [(1, 2), (0, 2), (0, 1)][a]
        for s in (-1, 1): F.append([idx[tuple({a: s, b: i, d: j}[k] for k in range(3))+(a,)] for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    for a in range(3):
        b, d = [(1, 2), (0, 2), (0, 1)][a]
        for i in (-1, 1):
            for j in (-1, 1): k = lambda s, f: idx[tuple({a: s, b: i, d: j}[q] for q in range(3))+(f,)]; F.append([k(-1, b), k(1, b), k(1, d), k(-1, d)])
    F += [[idx[x, y, z, a] for a in range(3)] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
    V = np.array(V); V = V if r is None else rot(V, *r); c = np.array(c, float); o.add(V+c, F, mat, outward=lambda p: p-c, flat=True)
def wheel(o, x, s, r=.42, w=.28, side=1):
    lathe(o, [(-w/2, .55*r), (-w/2, .86*r), (-w*.36, r), (w*.36, r), (w/2, .86*r), (w/2, .55*r)], (x, s, r), 'tyre', 22, 'x'); lathe(o, [(side*w*.44, .58*r), (side*w*.2, .5*r), (side*w*.3, .18*r), (side*w*.42, .01)], (x, s, r), 'hub', 18, 'x'); lathe(o, [(-side*w*.3, .56*r), (-side*w*.3, .01)], (x, s, r), 'dark', 12, 'x')
def axles(o, hw, ss, r=.42, w=.28):
    for s in ss:
        tube(o, (-hw, s, r), (hw, s, r), .07, 'dark', n=8)
        for m in (-1, 1): wheel(o, m*hw, s, r, w, m); cb(o, (m*hw, s, r*2+.10), (w+.10, r*2.5, .05), 'dark', .02)
def lamps(o, hw, sf, sr, z):
    for m in (-1, 1): cb(o, (m*hw, sf, z), (.26, .05, .14), 'lamp', .02); cb(o, (m*hw, sr, z), (.18, .05, .16), 'rlamp', .02)
def beacon(o, x, s, z): lathe_z(o, x, s, [(z, .09), (z+.05, .09), (z+.14, .07), (z+.17, .01)], 'amber')
def lathe_z(o, x, s, prof, mat, n=16, matfn=None): t = np.linspace(0, 2*math.pi, n, endpoint=False); loft(o, [np.stack([x+np.sin(t)*r, s+np.cos(t)*r, np.full(n, z)], 1) for z, r in prof], mat, matfn=matfn)
def cabin(o, c, size, mat, rake=.18, pillar=.09):
    """driver's cab: body colour frame with dark glass all round"""
    x, s, z = c; w, l, h = size; b = np.array([(-w/2, -l/2), (w/2, -l/2), (w/2, l/2), (-w/2, l/2)]); t = np.array([(-w/2*.94, -l/2+rake), (w/2*.94, -l/2+rake), (w/2*.94, l/2-.04), (-w/2*.94, l/2-.04)])
    lo = z-h/2; L = lambda f: np.c_[b+(t-b)*f, np.full(4, lo+h*f)]+[x, s, 0]
    loft(o, [L(0), L(.34)], mat); loft(o, [L(.34), L(.92)], 'glass'); cb(o, (x, s+rake*.4, lo+h*.96), (w, l-rake*.6, h*.09), mat, .03)
    for i in range(4): p, q = L(.32)[i], L(.93)[i]; tube(o, p, q, pillar/2, mat, n=6)
    o.add(L(0), [(0, 1, 2, 3)], 'dark', outward=(0, 0, -1), flat=True)
def rail(o, P, h=1.05, mat='steel', n=3, closed=False):
    P = [np.array(p, float) for p in P]; Q = P+[P[0]] if closed else P
    for a, b in zip(Q[:-1], Q[1:]):
        for k in range(1, n+1): tube(o, a+[0, 0, h*k/n], b+[0, 0, h*k/n], .022, mat, n=6)
    for p in P: tube(o, p, p+[0, 0, h], .028, mat, n=6)

# ------------------------------------------------------------------ vehicles
o = new('schlepper')  # towbarless tractor, cradle at the back; origin = nose wheel position
cb(o, (0, -3.0, .78), (2.9, 5.2, .72), 'yellow', .14); cb(o, (0, -5.35, .62), (2.6, .5, .5), 'dark', .1); cb(o, (0, -3.0, .34), (2.5, 4.6, .3), 'black', .05)
for m in (-1, 1): cb(o, (m*1.12, .1, .52), (.62, 2.3, .62), 'yellow', .1); cb(o, (m*.78, .35, .34), (.12, 1.4, .3), 'steel', .03)
cb(o, (0, -.72, .42), (1.7, .22, .5), 'dark', .04); cabin(o, (-.62, -4.35, 1.78), (1.45, 1.55, 1.35), 'yellow'); cb(o, (.72, -4.3, 1.28), (1.2, 1.5, .34), 'yellow', .08); cb(o, (.1, -2.2, 1.22), (2.4, 1.7, .22), 'dark', .05)
for i in range(6): cb(o, (-.7+i*.28, -2.2, 1.35), (.12, 1.4, .05), 'grey', .01)
axles(o, 1.28, (-4.3, -1.35), .5, .36); lamps(o, 1.05, -5.62, 1.24, .74); beacon(o, -.62, -4.3, 2.45); tube(o, (.95, -4.9, 1.4), (.95, -4.9, 1.85), .05, 'steel', n=8)
for m in (-1, 1): cb(o, (m*1.46, -3.0, .78), (.02, 4.6, .16), 'black', .005)
o = new('gepaeckzug')  # baggage tractor
cb(o, (0, .1, .62), (1.45, 2.9, .5), 'white', .1); cb(o, (0, -.95, 1.0), (1.4, .95, .42), 'white', .1); cb(o, (0, -1.38, .52), (1.35, .16, .34), 'dark', .04); cb(o, (0, 1.0, .95), (1.4, 1.05, .16), 'dark', .03); cb(o, (0, .28, .98), (1.15, .5, .14), 'black', .04); cb(o, (0, .52, 1.22), (1.15, .14, .5), 'black', .04); cb(o, (0, .1, .6), (1.47, 1.4, .12), 'blue', .01)
for m in (-1, 1):
    for s in (-.45, .72): tube(o, (m*.66, s, .85), (m*.62, s*.92, 1.98), .032, 'dark', n=6)
cb(o, (0, .14, 2.0), (1.45, 1.6, .07), 'white', .03); tube(o, (.28, -.32, 1.1), (.28, -.05, 1.3), .02, 'dark', n=6); lathe(o, [(-.015, .17), (.015, .17)], (.28, -.03, 1.32), 'black', 12); axles(o, .66, (-.85, .95), .34, .22); lamps(o, .5, -1.47, 1.54, .66); beacon(o, 0, .14, 2.03); tube(o, (0, 1.5, .42), (0, 1.8, .42), .04, 'steel', n=8)
o = new('gepaeckwagen')  # baggage cart with canopy and suitcases
cb(o, (0, 0, .52), (1.55, 2.9, .12), 'grey', .03); axles(o, .62, (-.95, .95), .24, .16); tube(o, (0, -1.45, .45), (0, -2.05, .42), .035, 'dark', n=6)
for m in (-1, 1):
    for s in (-1.38, 1.38): tube(o, (m*.72, s, .55), (m*.72, s, 1.95), .03, 'steel', n=6)
    for z in (.85, 1.1): tube(o, (m*.72, m*1.38, z), (-m*.72, m*1.38, z), .015, 'steel', n=5)
cb(o, (0, 0, 1.98), (1.6, 2.95, .07), 'blue', .03); cb(o, (0, -1.4, 1.35), (1.45, .04, 1.15), 'canvas', .01); cb(o, (.74, 0, 1.68), (.03, 2.7, .5), 'canvas', .01); rg = np.random.default_rng(2)
for i in range(15): w = rg.uniform([.42, .55, .24], [.62, .78, .34]); cb(o, (rg.uniform(-.38, .38), -1.05+(i % 5)*.52, .72+(i//5)*.30), w[[0, 1, 2]], 'bag%d' % rg.integers(1, 5), .05, ('z', rg.uniform(-.25, .25)))
o = new('container')  # ULD on a dolly
cb(o, (0, 0, .48), (2.4, 3.3, .12), 'grey', .03); axles(o, .95, (-1.05, 1.05), .24, .16); tube(o, (0, -1.6, .45), (0, -2.2, .42), .035, 'dark', n=6)
for i in range(9): tube(o, (-1.1, -1.4+i*.35, .57), (1.1, -1.4+i*.35, .57), .035, 'steel', n=6)
P = np.array([(-1.0, 0), (.62, 0), (1.12, .45), (1.12, 1.55), (-1.0, 1.55)]); loft(o, [np.c_[P[:, 0], np.full(5, s), P[:, 1]+.62] for s in (-1.45, 1.45)], 'alu', True, True, flat=True)
for s in (-1.47, 1.47):
    for a, b in zip(P, np.roll(P, -1, 0)): tube(o, (a[0], s, a[1]+.62), (b[0], s, b[1]+.62), .03, 'steel', n=5)
cb(o, (-1.02, 0, 1.4), (.03, 2.6, 1.3), 'lgrey', .01); cb(o, (-1.045, 0, 1.4), (.02, .05, 1.3), 'dark', .005)
o = new('foerderband_wagen'); cb(o, (0, 0, .62), (1.9, 5.6, .42), 'white', .08); cb(o, (0, 0, .5), (1.94, 5.0, .12), 'orange', .02); axles(o, .84, (-1.75, 1.75), .36, .24); cabin(o, (-.55, -1.55, 1.35), (.85, 1.2, 1.15), 'white', .12); lamps(o, .75, -2.84, 2.84, .66); beacon(o, -.55, -1.5, 1.95); cb(o, (.45, 1.2, .95), (.7, 1.6, .3), 'dark', .04)
o = new('foerderband')  # belt, length 1 along s around its middle at z = 0
cb(o, (.0, 0, 0), (.95, 1, .09), 'belt', .004)
for m in (-1, 1): cb(o, (m*.54, 0, .04), (.10, 1, .26), 'white', .004)
for k in range(12): cb(o, (0, -.46+k*.084, .052), (.92, .006, .02), 'grey', .002)
o = new('gelaender'); [tube(o, (.56, -.5, z), (.56, .5, z), .02, 'yellow', n=6) for z in (.55, .95)]; [tube(o, (.56, s, .1), (.56, s, .95), .02, 'yellow', n=6) for s in np.linspace(-.49, .49, 6)]
o = new('lader')  # container loader chassis; the platform is a part of its own
cb(o, (0, .6, .62), (3.0, 7.6, .55), 'white', .08); axles(o, 1.3, (-2.2, 0, 2.6), .42, .3); cb(o, (0, 0, .46), (3.04, 6.6, .14), 'red', .02); cabin(o, (-1.75, -2.6, 2.35), (.95, 1.5, 1.7), 'white', .1); tube(o, (-1.6, -2.6, .8), (-1.7, -2.6, 1.55), .12, 'grey', n=8); lamps(o, 1.2, -3.25, 4.42, .68); beacon(o, -1.75, -2.6, 3.2)
o = new('ladeplattform'); cb(o, (0, 0, -.14), (2.9, 4.6, .28), 'lgrey', .04)
for i in range(13): tube(o, (-1.25, -2.05+i*.34, .02), (1.25, -2.05+i*.34, .02), .045, 'steel', n=7)
for m in (-1, 1): rail(o, [(m*1.42, s, 0) for s in (-2.2, 0, 2.2)], 1.05, 'yellow', 2)
o = new('schere')  # scissor pair, height 1
for m in (-1, 1):
    for q in (-1, 1): a, b = np.array([m, -q*1.5, 0]), np.array([m, q*1.5, 1]); o.add(np.array([a+[-.05, 0, -.03], a+[.05, 0, -.03], b+[.05, 0, .03], b+[-.05, 0, .03], a+[-.05, 0, .06], a+[.05, 0, .06], b+[.05, 0, .10], b+[-.05, 0, .10]]), [(0, 1, 2, 3), (4, 5, 6, 7), (0, 4, 7, 3), (1, 5, 6, 2)], 'grey', outward=lambda p, c=(a+b)/2: p-c, flat=True)
o = new('catering'); cb(o, (0, .8, .82), (2.3, 7.6, .3), 'dark', .04); axles(o, 1.02, (-2.3, 3.0), .48, .3); cabin(o, (0, -2.75, 1.75), (2.35, 1.75, 1.95), 'white', .22); cb(o, (0, -3.55, .8), (2.3, .3, .5), 'dark', .06); lamps(o, .92, -3.72, 4.62, .95); beacon(o, 0, -2.6, 2.75)
for m in (-1, 1): cb(o, (m*1.0, .4, .42), (.35, 1.5, .4), 'grey', .05); cb(o, (m*1.3, -3.45, 1.85), (.1, .14, .34), 'black', .03)
o = new('cateringbox'); cb(o, (0, 0, 1.28), (2.42, 5.7, 2.4), 'white', .07); cb(o, (0, 0, .55), (2.44, 5.72, .34), 'blue', .01); cb(o, (0, -3.35, .06), (2.2, 1.05, .10), 'steel', .02); cb(o, (0, -2.86, 1.2), (1.5, .03, 1.95), 'lgrey', .01); cb(o, (0, 2.86, 1.2), (2.1, .03, 2.0), 'lgrey', .01)
for m in (-1, 1): rail(o, [(m*1.05, -2.9, .1), (m*1.05, -3.8, .1)], 1.0, 'yellow', 2); [cb(o, (m*1.225, s, 1.3), (.015, .04, 2.2), 'lgrey', .004) for s in np.linspace(-2.2, 2.2, 6)]
o = new('tanker')  # hydrant dispenser with lift platform
cb(o, (0, .6, .72), (2.2, 5.6, .34), 'dark', .04); axles(o, .95, (-1.45, 2.1), .44, .28); cabin(o, (0, -1.6, 1.62), (2.2, 1.6, 1.75), 'white', .22); cb(o, (0, 1.5, 1.35), (2.1, 3.0, .9), 'lgrey', .06); lamps(o, .85, -2.42, 3.45, .8); beacon(o, 0, -1.5, 2.55)
for s in (.5, 1.3): lathe(o, [(-.35, .32), (.35, .32)], (0, s, 1.95), 'steel', 16, 'x'); lathe(o, [(-.36, .32), (-.36, .02)], (0, s, 1.95), 'grey', 16, 'x'); lathe(o, [(.36, .32), (.36, .02)], (0, s, 1.95), 'grey', 16, 'x')
for i in range(5): lathe(o, [(-.02-.0, .40), (.02, .40)], (1.08, 2.3, 1.45), 'black', 16, 'x') if i == 0 else None
cb(o, (0, 1.5, .98), (2.14, 3.02, .12), 'red', .01); [cb(o, (1.06, s, 1.4), (.03, .5, .5), 'grey', .01) for s in (.4, 1.1, 1.8)]
o = new('tankbuehne'); cb(o, (0, 0, 0), (1.5, 1.7, .10), 'floor', .02); rail(o, [(-.72, -.82, .05), (.72, -.82, .05), (.72, .82, .05), (-.72, .82, .05)], 1.05, 'yellow', 2, True); tube(o, (.2, 0, .1), (.2, .1, 1.6), .06, 'black', n=8)
o = new('strom')  # ground power unit
cb(o, (0, 0, .95), (1.5, 2.7, 1.0), 'yellow', .08); cb(o, (0, 0, .4), (1.3, 2.5, .16), 'dark', .03); axles(o, .68, (-.75, .75), .28, .18); tube(o, (0, -1.35, .42), (0, -2.2, .35), .04, 'dark', n=6); tube(o, (.5, .7, 1.4), (.5, .7, 1.85), .05, 'steel', n=8)
for m in (-1, 1): [cb(o, (m*.755, s, 1.05), (.02, .7, .5), 'dark', .01) for s in (-.7, .3)]
cb(o, (0, 1.36, 1.05), (.9, .02, .4), 'dark', .01)
o = new('treppe_wagen'); cb(o, (0, 1.0, .68), (2.1, 7.4, .4), 'white', .07); axles(o, .92, (-1.3, 3.6), .42, .28); cabin(o, (0, 4.3, 1.5), (2.05, 1.4, 1.5), 'white', .1); lamps(o, .85, -2.72, 5.12, .74); beacon(o, 0, 4.3, 2.3); cb(o, (0, 1.0, .55), (2.13, 6.6, .12), 'blue', .01)
o = new('treppe')  # passenger stairs: run 1 (s from 0 at the door to 1), rise 1; scaled in the game
N = 17
for k in range(N): f = (k+.5)/N; cb(o, (0, 1-f, f-.012), (1.35, .062, .012), 'floor', .002); cb(o, (0, 1-f+.028, f-.035), (1.35, .004, .05), 'grey', .001)
for m in (-1, 1):
    V = np.array([(m*.72, 1.02, -.09), (m*.72, 0, .93), (m*.72, 0, 1.02), (m*.72, 1.02, 0), (m*.76, 1.02, -.09), (m*.76, 0, .93), (m*.76, 0, 1.02), (m*.76, 1.02, 0)]); o.add(V, [(0, 1, 2, 3), (4, 5, 6, 7), (3, 2, 6, 7), (0, 1, 5, 4)], 'white', outward=lambda p, c=V.mean(0): p-c, flat=True)
    V = np.array([(m*.74, 1.0, .02), (m*.74, 0, 1.02), (m*.74, 0, 1.30), (m*.74, 1.0, .30)]); o.add(V, [(0, 1, 2, 3)], 'gglass', outward=(m, 0, 0), flat=True); tube(o, (m*.74, 1.0, .31), (m*.74, 0, 1.31), .010, 'steel', n=6)
o = new('podest'); cb(o, (0, 0, -.06), (1.7, 1.7, .12), 'floor', .02); [cb(o, (m*.84, 0, .55), (.04, 1.6, 1.0), 'gglass', .01) for m in (-1, 1)]; [tube(o, (m*.84, -.82, 1.08), (m*.84, .82, 1.08), .03, 'steel', n=8) for m in (-1, 1)]; [tube(o, (m*.7, .5, -.1), (m*.7, .5, -2.3), .07, 'steel', n=8) for m in (-1, 1)]
o = new('bus')  # apron bus
cb(o, (0, 0, 1.72), (3.0, 13.8, 2.5), 'white', .16); cb(o, (0, 0, .5), (2.8, 13.0, .3), 'dark', .05); cb(o, (0, 0, 2.05), (3.03, 12.6, 1.05), 'glass', .02); cb(o, (0, -6.9, 1.95), (2.7, .08, 1.45), 'glass', .02); cb(o, (0, 6.9, 2.2), (2.5, .06, .9), 'glass', .02); cb(o, (0, 0, .95), (3.02, 13.5, .16), 'blue', .01); axles(o, 1.3, (-4.6, 4.4), .46, .3); lamps(o, 1.2, -6.93, 6.93, .85); cb(o, (0, 1.2, 3.05), (2.0, 4.2, .24), 'lgrey', .06)
for m in (-1, 1):
    for s in (-3.0, .2, 3.4): cb(o, (m*1.52, s, 1.62), (.03, 1.9, 2.15), 'gglass', .01); cb(o, (m*1.535, s, 1.62), (.02, .06, 2.15), 'white', .005); [cb(o, (m*1.535, s+d, 1.62), (.02, .05, 2.2), 'grey', .005) for d in (-.97, .97)]
    for s in np.arange(-5.8, 6, 1.45): cb(o, (m*1.522, s, 2.05), (.015, .07, 1.05), 'white', .004)
cb(o, (0, -6.95, 2.85), (1.6, .05, .22), 'black', .01); beacon(o, 0, -5.8, 2.96)
o = new('huetchen'); cb(o, (0, 0, .025), (.42, .42, .05), 'black', .01); lathe_z(o, 0, 0, [(.05, .16), (.26, .115), (.26, .117), (.44, .078), (.44, .078), (.70, .025), (.71, .004)], 'orange', 12, lambda i, j: 'white' if i in (2, 3) else 'orange')
o = new('lotse')  # ground crew
for m in (-1, 1): tube(o, (m*.10, 0, .05), (m*.09, 0, .85), .075, 'bag3', .095, n=8); tube(o, (m*.24, 0, 1.42), (m*.30, -.05, .90), .055, 'hiviz', .045, n=8); cb(o, (m*.1, -.06, .05), (.11, .28, .1), 'black', .03)
lathe_z(o, 0, 0, [(.82, .15), (1.0, .17), (1.35, .20), (1.48, .13), (1.52, .06)], 'hiviz', 12, lambda i, j: 'lgrey' if i == 1 else 'hiviz'); lathe_z(o, 0, 0, [(1.50, .055), (1.58, .10), (1.68, .115), (1.76, .085), (1.80, .01)], 'bag4', 12)

# ------------------------------------------------------------------ jet bridge (Zürich: light frames, glazed sides with diagonal braces; the panes are parts of their own, drawn as real glass)
def tunnel(o, w, h, mat, roof, glass):
    """module of length 1 along s, floor at z = 0"""
    for m in (-1, 1): cb(o, (m*w/2, 0, .20), (.10, 1.0, .40), mat, .004); cb(o, (m*w/2, 0, h-.14), (.10, 1.0, .28), mat, .004)
    cb(o, (0, 0, -.12), (w+.1, 1.0, .26), 'bdark', .004); cb(o, (0, 0, h+.05), (w+.24, 1.0, .14), roof, .004)
    cb(o, (0, 0, .03), (w-.12, 1.0, .03), 'innerf', .002); cb(o, (0, 0, h-.05), (w-.12, 1.0, .05), 'inner', .002); cb(o, (0, 0, h-.09), (.16, .55, .03), 'glow', .002)
    for m in (-1, 1):
        None if glass else tube(o, (m*w/2, -.5, .42), (m*w/2, .5, h-.28), .045, mat, n=6)
        cb(o, (m*w/2, .5, h/2), (.12, .03, h+.1), mat, .004); cb(o, (m*(w/2+.09), 0, .06), (.10, 1.0, .16), 'steel', .004); cb(o, (m*(w/2+.09), 0, h-.04), (.08, 1.0, .10), 'bdark', .004)
    g = new(o.name+'_glas')
    for m in (-1, 1): g.add(np.array([(m*w/2, -.5, .40), (m*w/2, .5, .40), (m*w/2, .5, h-.28), (m*w/2, -.5, h-.28)]), [(0, 1, 2, 3)], 'glass', outward=(m, 0, 0), flat=True)
tunnel(new('gang'), 2.7, 2.75, 'bframe', 'lgrey', True); tunnel(new('tunnel_a'), 2.75, 2.85, 'bframe', 'grey', False); tunnel(new('tunnel_b'), 2.35, 2.45, 'bframe', 'grey', False)
o = new('rotunde')  # pivot, floor of the tunnel at z = 0
lathe_z(o, 0, 0, [(-.30, 2.25), (-.25, 2.35), (2.95, 2.35), (3.0, 2.45), (3.14, 2.45), (3.3, .004)], 'bframe', 28, lambda i, j: 'grey' if i > 2 else 'bdark' if (j % 4 == 0 and i == 1) else 'bframe'); lathe_z(o, 0, 0, [(-.30, 2.25), (-.42, .7), (-.42, .02)], 'bdark', 28)
o = new('saeule')  # column below the pivot, height 1
lathe_z(o, 0, 0, [(0, .62), (1, .62)], 'conc', 20)
o = new('sockel'); lathe_z(o, 0, 0, [(0, 1.15), (.35, 1.15), (.42, 1.05), (.42, .5)], 'concd', 20); [tube(o, (1.75*math.sin(a), 1.75*math.cos(a), 0), (1.75*math.sin(a), 1.75*math.cos(a), 1.0), .10, 'yellow', n=8) for a in np.arange(4)*math.pi/2+.78]
o = new('kabine')  # cab, floor at z = 0, opening towards -s
cb(o, (0, .5, 1.4), (3.3, 2.6, 2.9), 'bframe', .10); cb(o, (0, .5, -.14), (3.4, 2.9, .28), 'bdark', .04); cb(o, (0, .5, 2.95), (3.5, 2.8, .16), 'grey', .05)
for m in (-1, 1): cb(o, (m*1.655, .1, 1.65), (.05, 1.42, 1.22), 'bdark', .02); cb(o, (m*1.67, .1, 1.65), (.05, 1.3, 1.1), 'cglass', .01); cb(o, (m*1.665, .1, 1.65), (.07, .05, 1.1), 'bdark', .004)
for k in range(5): f = k*.22; loft(o, [np.array([(-1.65-.04*(k % 2), -.82-f-d, -.05), (1.65+.04*(k % 2), -.82-f-d, -.05), (1.65+.04*(k % 2), -.82-f-d, 2.75), (.9, -.82-f-d, 3.02), (-.9, -.82-f-d, 3.02), (-1.65-.04*(k % 2), -.82-f-d, 2.75)]) for d in (0, .22)], 'canvas', flat=True)
cb(o, (0, -1.98, 1.35), (3.0, .05, 2.7), 'black', .02); cb(o, (0, -2.0, .02), (3.3, .22, .20), 'black', .04); cb(o, (-1.35, 1.0, 3.2), (.5, .8, .4), 'lgrey', .05); tube(o, (1.3, -.6, 3.0), (1.3, -.6, 3.5), .03, 'steel', n=6); beacon(o, 1.3, .6, 3.03)
rail(o, [(1.75, 1.8, 0), (2.65, 1.8, 0), (2.65, .6, 0), (1.75, .6, 0)], 1.05, 'yellow', 2); cb(o, (2.2, 1.2, -.04), (.9, 1.2, .07), 'floor', .01)
o = new('bruecken_bein')  # telescopic leg pair, height 1
for m in (-1, 1): cb(o, (m*1.72, 0, .5), (.42, .5, 1.0), 'bframe', .006); cb(o, (m*1.72, 0, .30), (.52, .6, .6), 'bdark', .006)
o = new('bruecken_fahrwerk'); cb(o, (0, 0, .95), (4.1, .62, .5), 'bdark', .06); cb(o, (0, 0, .62), (1.9, 1.0, .36), 'dark', .05); [cb(o, (m*1.2, .45, .95), (.4, .4, .5), 'yellow', .04) for m in (-1, 1)]
for m in (-1, 1): wheel(o, m*.72, 0, .55, .42, m); wheel(o, m*.25, 0, .55, .3, m)
cb(o, (0, -.55, .5), (2.2, .08, .35), 'yellow', .02); [cb(o, (x, -.595, .5), (.16, .02, .35), 'black', .004) for x in np.arange(-.9, 1, .36)]
o = new('bruecken_treppe')  # service stairs from the cab to the apron, rise 1 / run 1
for k in range(16): f = (k+.5)/16; cb(o, (0, f, 1-f), (.8, .05, .012), 'steel', .002)
for m in (-1, 1): tube(o, (m*.42, 0, 1), (m*.42, 1, 0), .012, 'steel', n=6); tube(o, (m*.42, 0, 1.26), (m*.42, 1, .26), .008, 'yellow', n=6); tube(o, (m*.42, 0, 1.13), (m*.42, 1, .13), .006, 'yellow', n=6)

# ------------------------------------------------------------------ control tower on dock A, after photographs
o = new('tower'); pg = lambda r, z, n=12, a0=math.pi/12: np.array([(r*math.sin(a0+2*math.pi*k/n), r*math.cos(a0+2*math.pi*k/n), z) for k in range(n)])
sq = lambda w, c, z: np.array([(w-c, w, z), (w, w-c, z), (w, -w+c, z), (w-c, -w, z), (-w+c, -w, z), (-w, -w+c, z), (-w, w-c, z), (-w+c, w, z)])
for k in range(7): z0, z1 = k*3.6, min(24.2, k*3.6+3.52); loft(o, [sq(4.3, 1.5, z0), sq(4.3, 1.5, z1)], 'conc', flat=True); loft(o, [sq(4.24, 1.5, z1-.01), sq(4.24, 1.5, min(24.2, z1+.09))], 'concd', flat=True)
lathe_z(o, 0, 0, [(23.3, 4.2), (24.0, 8.35), (24.0, 8.75), (27.45, 8.75)], 'panel', 64, lambda i, j: 'panel2' if (i == 2 and j % 4 == 0) else 'concd' if i == 0 else 'panel'); lathe_z(o, 0, 0, [(27.45, 8.75), (27.45, 8.35), (27.8, 8.35), (27.8, 8.75)], 'black', 64); lathe_z(o, 0, 0, [(27.8, 8.75), (31.6, 8.75), (31.7, 8.65), (31.7, 8.3), (30.9, 8.3), (30.9, 5.5)], 'panel', 64, lambda i, j: 'panel2' if (i == 0 and j % 4 == 0) else 'floor' if i == 4 else 'panel')
for z in (25.6, 29.6):
    for k in range(7): a = .55; q = np.array([[math.sin(a+d)*8.77, math.cos(a+d)*8.77, z-.35+k*.13+e] for d, e in ((-.11, 0), (.11, 0), (.11, .06), (-.11, .06))]); o.add(q, [(0, 1, 2, 3)], 'dark', outward=(math.sin(a), math.cos(a), 0), flat=True)
rail(o, list(pg(8.45, 31.7, 24)), .75, 'steel', 2, True)
def tier(z, r, rb):  # sloping glass between parapet and roof slab
    loft(o, [pg(r-.35, z), pg(r, z+1.15)], 'panel', flat=True); loft(o, [pg(r, z+1.15), pg(r+1.15, z+3.75)], 'glass', flat=True)
    A, B = pg(r+.02, z+1.1), pg(r+1.17, z+3.8)
    for p, q in zip(A, B): tube(o, p, q, .09, 'panel2', n=6)
    for p, q in ((A, B),): [tube(o, (p[i]+p[(i+1) % 12])/2, (q[i]+q[(i+1) % 12])/2, .035, 'dark', n=5) for i in range(12)]
    loft(o, [pg(r+1.0, z+3.7), pg(rb, z+3.85), pg(rb+.12, z+5.0), pg(rb-.12, z+5.0), pg(rb-.2, z+4.75), pg(3.0, z+4.75)], 'panel', flat=True, matfn=lambda i, j: 'paver' if i == 4 else 'panel')
tier(30.9, 6.1, 8.35); rail(o, list(pg(8.2, 35.9)), .95, 'steel', 3, True); tier(35.65, 5.75, 8.0); rail(o, list(pg(7.8, 40.65)), .55, 'steel', 1, True)
lathe_z(o, 0, 0, [(40.3, 5.15), (42.9, 5.15), (43.0, 5.05), (43.0, 4.85), (42.8, 4.8), (42.8, .05)], 'panel', 40, lambda i, j: 'groof' if i == 4 else 'panel2' if (i == 0 and j % 2) else 'panel')
for k in range(12): a = k*math.pi/6; cb(o, (4.2*math.sin(a), 4.2*math.cos(a), 42.9), (.6, .4, .18), 'white', .03, ('z', -a))
for k in range(3): a = k*2*math.pi/3; tube(o, (1.6*math.sin(a), 1.6*math.cos(a), 42.8), (.18*math.sin(a), .18*math.cos(a), 44.9), .09, 'dark', n=8)
cb(o, (0, 0, 45.0), (.7, .7, .3), 'grey', .06); cb(o, (0, 0, 45.5), (3.6, .28, .5), 'white', .08)
for a, h in ((.4, 5.5), (1.5, 4.2), (2.7, 6.2), (3.9, 4.6), (5.1, 5.6)): x, y = 7.3*math.sin(a), 7.3*math.cos(a); tube(o, (x, y, 40.4), (x, y, 40.4+h), .035, 'steel', .015, n=6); [tube(o, (x-.35, y, 40.4+h*q), (x+.35, y, 40.4+h*q), .015, 'steel', n=5) for q in (.6, .8)]
for a in (.9, 4.4): cb(o, (6.6*math.sin(a), 6.6*math.cos(a), 40.75), (1.1, .8, .7), 'lgrey', .06, ('z', -a))
lathe_z(o, 5.4, -4.9, [(40.4, .05), (41.6, .05), (41.6, .16), (41.8, .16), (41.85, .02)], 'rlamp', 12)

# ------------------------------------------------------------------ things on flat roofs
o = new('dach_klima'); cb(o, (0, 0, .85), (2.6, 4.6, 1.5), 'lgrey', .06); cb(o, (0, 0, .08), (2.8, 4.8, .16), 'grey', .02); [cb(o, (m*1.305, s, .95), (.02, 1.2, .9), 'dark', .01) for m in (-1, 1) for s in (-1.4, 0, 1.4)]
for s in (-1.25, 1.25): lathe_z(o, 0, s, [(1.6, .85), (1.85, .85), (1.85, .75), (1.70, .72), (1.70, .02)], 'grey', 20, lambda i, j: 'dark' if i > 2 else 'grey')
o = new('dach_licht'); cb(o, (0, 0, .22), (1.7, 3.2, .44), 'lgrey', .03); V = np.array([(-.8, -1.5, .44), (.8, -1.5, .44), (.8, 1.5, .44), (-.8, 1.5, .44), (0, -1.1, .85), (0, 1.1, .85)]); o.add(V, [(0, 1, 4), (1, 2, 5, 4), (2, 3, 5), (3, 0, 4, 5)], 'glass', outward=lambda p: p-[0, 0, .2], flat=True)
o = new('dach_rohr'); lathe_z(o, 0, 0, [(0, .3), (1.1, .3), (1.1, .5), (1.35, .5), (1.5, .05)], 'steel', 14); cb(o, (0, 0, .05), (.9, .9, .1), 'grey', .02)
o = new('dach_kanal'); cb(o, (0, 0, .55), (.8, 5.8, .6), 'steel', .05); [cb(o, (0, s, .14), (.9, .16, .28), 'grey', .02) for s in (-2, 0, 2)]; [cb(o, (0, s, .55), (.88, .06, .68), 'grey', .01) for s in (-1.9, 0, 1.9)]
o = new('dach_solar')  # row of five modules, tilted 12 degrees
for i in range(5): cb(o, (-2.2+i*1.1, 0, .42), (1.04, 1.72, .04), 'glass', .006, ('x', -.21)); cb(o, (-2.2+i*1.1, 0, .405), (1.08, 1.76, .035), 'alu', .006, ('x', -.21)); tube(o, (-2.2+i*1.1, .8, 0), (-2.2+i*1.1, .8, .28), .02, 'steel', n=5); tube(o, (-2.2+i*1.1, -.8, 0), (-2.2+i*1.1, -.8, .62), .02, 'steel', n=5)

# ------------------------------------------------------------------ export: triangle soup with smoothed normals
if __name__ == '__main__':
    head, P, Nn, Cc = {}, [], [], []; n0 = 0
    for o in OBJ:
        V = np.vstack(o.v)[:, [0, 2, 1]]; T, mt, fl = [], [], []
        for f, m, k in zip(o.f, o.m, o.flat):
            for i in range(1, len(f)-1): T.append((f[0], f[i], f[i+1])); mt.append(m); fl.append(k)
        T = np.array(T)[:, ::-1]; fl = np.array(fl); q = V[T]; n = np.cross(q[:, 1]-q[:, 0], q[:, 2]-q[:, 0]); ar = np.linalg.norm(n, axis=1); ok = ar > 1e-9; T, q, n, ar, fl = T[ok], q[ok], n[ok], ar[ok], fl[ok]; mt = [m for m, k in zip(mt, ok) if k]; u = n/ar[:, None]; N = np.repeat(u[:, None], 3, 1)
        key = {}; 
        for t in np.nonzero(~fl)[0]:
            for c in range(3): key.setdefault(tuple(np.round(q[t, c], 4)), []).append((t, c))
        for L in key.values():
            for t, c in L: a = sum(n[s] for s, _ in L if u[s] @ u[t] > .62); N[t, c] = a/(np.linalg.norm(a)+1e-12)
        ao = .72+.28*np.clip(q[..., 1]/1.1, 0, 1) if o.name not in ('tower', 'foerderband', 'gelaender', 'schere', 'treppe', 'gang', 'tunnel_a', 'tunnel_b', 'saeule', 'bruecken_bein', 'bruecken_treppe', 'ladeplattform', 'tankbuehne', 'podest', 'rotunde', 'kabine') else np.ones(q.shape[:2])
        col = np.array([[*M[m][0], M[m][1]*255, M[m][2]*255] for m in mt])[:, None].repeat(3, 1).astype(float); col[..., :3] *= ao[..., None]
        head[o.name] = [n0, len(T)*3]; n0 += len(T)*3; P.append(q.reshape(-1, 3)); Nn.append(N.reshape(-1, 3)); Cc.append(col.reshape(-1, 5))
    P, Nn, Cc = map(np.vstack, (P, Nn, Cc)); h = json.dumps(head).encode(); h += b' '*(-(len(h)+4) % 4)
    b = np.uint32(len(h)).tobytes()+h+np.round(P*600).astype(np.int16).tobytes()+np.round(Nn*127).astype(np.int8).tobytes()+np.clip(Cc, 0, 255).astype(np.uint8).tobytes(); f = os.path.join(sys.argv[1], 'boden.gz'); open(f, 'wb').write(gzip.compress(b, 9, mtime=0)); print({k: v[1]//3 for k, v in head.items()}, len(P)//3, 'triangles', os.path.getsize(f)//1024, 'kB', np.abs(P).max())
