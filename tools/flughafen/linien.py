"""python linien.py  ->  models/flughafen/flaechen.gz : pavement and every painted line of the airport as geometry, made from the vector map (map.svg).
No aerial image is involved. Metres, x east, z south."""
import re, json, gzip, math, sys, os
import numpy as np, mapbox_earcut as ec
from shapely.geometry import Polygon, LineString, Point, MultiPolygon
from shapely.ops import unary_union
from shapely.strtree import STRtree
R0 = os.path.abspath(os.path.dirname(__file__)+'/../..')+'/'; S = open(R0+'map.svg').read(); S = S[S.find('</defs>')+7:]; rng = np.random.default_rng(5)
def sec(a, b): i = S.find(a); return S[i:S.find(b, i+5)]
def flat(d, err=.03):
    """svg path -> list of (points, closed)"""
    T = re.findall(r'[MLQCZHV]|-?\d*\.?\d+(?:e-?\d+)?', d); i = 0; out = []; cur = []; p = None; c = None
    def num(n): nonlocal i; v = [float(t) for t in T[i:i+n]]; i += n; return v
    while i < len(T):
        if T[i].isalpha(): c = T[i]; i += 1
        if c == 'Z':
            if cur: out.append((cur, True)); p = cur[0]; cur = []
            continue
        if c == 'M':
            if len(cur) > 1: out.append((cur, False))
            p = tuple(num(2)); cur = [p]; c = 'L'; continue
        if not cur: cur = [p]
        if c == 'L': p = tuple(num(2)); cur.append(p)
        elif c == 'H': p = (num(1)[0], p[1]); cur.append(p)
        elif c == 'V': p = (p[0], num(1)[0]); cur.append(p)
        else:
            v = num(4 if c == 'Q' else 6); P = [np.array(p)]+[np.array(v[k:k+2]) for k in range(0, len(v), 2)]; L = sum(np.linalg.norm(b-a) for a, b in zip(P, P[1:])); dev = max(np.linalg.norm(P[0]-2*P[1]+P[2]), np.linalg.norm(P[-3]-2*P[-2]+P[-1])); n = int(min(24, max(2, math.ceil(math.sqrt(dev/(8*err)*2))))) if L > .4 else 1
            for k in range(1, n+1):
                t = k/n; q = (1-t)**2*P[0]+2*t*(1-t)*P[1]+t*t*P[2] if c == 'Q' else (1-t)**3*P[0]+3*t*(1-t)**2*P[1]+3*t*t*(1-t)*P[2]+t**3*P[3]; cur.append(tuple(q))
            p = cur[-1]
    if len(cur) > 1: out.append((cur, False))
    return out
att = lambda a, k, d=None: (m.group(1) if (m := re.search(rf'(?<![\w-]){k}="([^"]*)"', a)) else d)
# ---------------------------------------------------------------- pavement
F = []  # triangles: x, z, u, v, kind, L   kind 0 asphalt 1 concrete 2 runway 3 runway shoulder 4 stopway
def tri(poly, kind, ang=None, org=(0, 0), L=0.):
    for g in (poly.geoms if hasattr(poly, 'geoms') else [poly]):
        if g.is_empty or g.geom_type != 'Polygon' or g.area < .5: continue
        rings = [np.array(g.exterior.coords)[:-1]]+[np.array(r.coords)[:-1] for r in g.interiors]; P = np.vstack(rings); e = np.cumsum([len(r) for r in rings]).astype(np.uint32); I = ec.triangulate_float64(P, e).reshape(-1, 3)
        a = ang if ang is not None else main_dir(g); c, s = math.cos(a), math.sin(a); Q = P-np.array(org); u = Q[:, 0]*c+Q[:, 1]*s; v = -Q[:, 0]*s+Q[:, 1]*c
        t = P[I]; w = (t[:, 1, 0]-t[:, 0, 0])*(t[:, 2, 1]-t[:, 0, 1])-(t[:, 1, 1]-t[:, 0, 1])*(t[:, 2, 0]-t[:, 0, 0]); I[w > 0] = I[w > 0][:, ::-1]; I = I.reshape(-1); F.append(np.c_[P[I], u[I], v[I], np.full(len(I), kind), np.full(len(I), L)])
def main_dir(g):
    q = np.array(g.minimum_rotated_rectangle.exterior.coords); e = np.diff(q, axis=0)[:2]; d = e[np.argmax(np.hypot(*e.T))]; return math.atan2(d[1], d[0])
def poly(d):
    r = [Polygon(p).buffer(0) for p, _ in flat(d, .05) if len(p) > 2]; o = r[0]
    for q in r[1:]: o = o.symmetric_difference(q)
    return o
i0, i1 = S.find('<g class="rd"'), S.find('<g id="rwy"'); pv = S[S.find('</g>', i0):i1]; PA, PC = [], []
for m in re.finditer(r'<path([^>]*?)/?>', pv):
    a = m.group(1); k = att(a, 'class'); (PA if k == 'pa' else PC if k == 'pc' else []).append(poly(att(a, 'd')))
print('asphalt', len(PA), 'concrete', len(PC))
rw = S[i1:]; rw = rw[:rw.find('</g></g></g>')] if 0 else S[i1:S.find('stroke-linecap="butt"')]; RW = []; runs = re.split(r'(?=<g transform="translate\()', rw)[1:]
PAu, PCu = unary_union(PA), unary_union(PC)
# later shapes lie on top of earlier ones in the map: keep that order
order = [(att(m.group(1), 'class'), att(m.group(1), 'd')) for m in re.finditer(r'<path([^>]*?)/?>', pv)]; order = [(k, poly(d)) for k, d in order if k in ('pa', 'pc')]; over = None; keep = []
for k, g in reversed(order): keep.append((k, g if over is None else g.difference(over))); over = g if over is None else over.union(g)
# ---------------------------------------------------------------- painted lines: ribbons; x, z, offset x, offset z (half width), side, colour
COL = dict(yl=0, wl=1, rl=2, yb=3, seal=4, patch=5); M = dict(p=[], o=[], c=[], i=[]); nv = 0
def ribbon(P, w, col, closed=False, cap=0.):
    global nv
    P = np.array(P, float); k = np.r_[True, np.hypot(*np.diff(P, axis=0).T) > .01]; P = P[k]
    if closed and len(P) > 2 and np.hypot(*(P[0]-P[-1])) < .01: P = P[:-1]
    if len(P) < 2: return
    if closed: P = np.vstack([P, P[:1]])
    d = np.diff(P, axis=0); d /= np.hypot(*d.T)[:, None]; n = np.c_[-d[:, 1], d[:, 0]]; a = np.vstack([n[-1:] if closed else n[:1], n]); b = np.vstack([n, n[:1] if closed else n[-1:]]); m = a+b; l = np.hypot(*m.T); sharp = l < .9; m = np.where(sharp[:, None], b, m/np.maximum(l, .3)[:, None]); q = np.where(sharp, 1, 1/np.maximum(.5, (m*b).sum(1))); o = m*(q*w/2)[:, None]
    N = len(P); V = np.repeat(P, 2, 0); O = np.repeat(o, 2, 0); O[1::2] *= -1; I = np.array([(2*j, 2*j+1, 2*j+2, 2*j+2, 2*j+1, 2*j+3) for j in range(N-1)]).reshape(-1)+nv; M['p'].append(V); M['o'].append(O); M['c'].append(np.full(2*N, col)); M['i'].append(I); nv += 2*N
def solid(P, col):
    """filled polygon (letters, arrow heads)"""
    global nv
    rings = [np.array(g) for g in P]; V = np.vstack(rings); I = ec.triangulate_float64(V, np.cumsum([len(r) for r in rings]).astype(np.uint32)).astype(int)+nv; M['p'].append(V); M['o'].append(np.zeros_like(V)); M['c'].append(np.full(len(V), col)); M['i'].append(I); nv += len(V)
def dash(P, on, off):
    L = LineString(P); s = 0; out = []
    while s < L.length:
        e = min(L.length, s+on); q = [L.interpolate(s)]+[Point(p) for p in P if s < L.project(Point(p)) < e]+[L.interpolate(e)]; q = sorted(q, key=L.project); out.append([(p.x, p.y) for p in q]); s += on+off
    return out
from matplotlib.textpath import TextPath
from matplotlib.font_manager import FontProperties
FP = FontProperties(family='DejaVu Sans', weight='bold')
def text(t, x, y, rot, size, col, sx=1., sp=0.):
    a = math.radians(rot); x0 = 0; G = []
    for ch in t:
        tp = TextPath((0, 0), ch, size=size, prop=FP); pl = [p for p in tp.to_polygons() if len(p) > 3]; w = max(p[:, 0].max() for p in pl) if pl else size*.3; lo = min(p[:, 0].min() for p in pl) if pl else 0; g = None
        for p in pl: q = Polygon(p).buffer(0); g = q if g is None else g.symmetric_difference(q)
        G.append((g, x0-lo)); x0 += w-lo+size*.14+sp
    W = x0-size*.14-sp
    for g, dx in G:
        if g is None: continue
        for q in (g.geoms if hasattr(g, 'geoms') else [g]):
            q = q.simplify(size*.006); tr = lambda r: [(x+math.cos(a)*u-math.sin(a)*v, y+math.sin(a)*u+math.cos(a)*v) for u, v in (((p[0]+dx-W/2)*sx, -(p[1]-size*.365)) for p in list(r.coords)[:-1])]; solid([tr(q.exterior)]+[tr(r) for r in q.interiors], col)
# taxiway asphalt: sealed cracks, newer patches (a dark bitumen seal line, slightly different asphalt)
tree = [g for g in (PAu.geoms if hasattr(PAu, 'geoms') else [PAu]) if g.area > 400]; ar = np.array([g.area for g in tree]); rwU = []
for r in runs:
    tx, ty, an = map(float, re.search(r'translate\(([-\d.]+) ([-\d.]+)\) rotate\(([-\d.]+)\)', r).groups()); an = math.radians(an); c, s = math.cos(an), math.sin(an); X = lambda P, tx=tx, ty=ty, c=c, s=s: [(tx+c*x-s*y, ty+s*x+c*y) for x, y in P]; rect = lambda a: (lambda x, y, w, h: [(x, y), (x+w, y), (x+w, y+h), (x, y+h)])(*(float(att(a, k)) for k in ('x', 'y', 'width', 'height'))); Lr = max(float(att(m.group(1), 'width')) for m in re.finditer(r'<rect class="rw"([^>]*)', r)); RW.append((tx, ty, an, Lr, X, rect, r))
    rwU.append(Polygon(X(rect(re.search(r'<rect class="rs"([^>]*)', r).group(1)))))
rU = unary_union(rwU)
def onpav(P): return True
for _ in range(1500):
    g = tree[rng.choice(len(tree), p=ar/ar.sum())]; x0, y0, x1, y1 = g.bounds
    for _ in range(20):
        p = Point(rng.uniform(x0, x1), rng.uniform(y0, y1))
        if g.contains(p) and not rU.contains(p): break
    else: continue
    b = main_dir(g)+(0 if rng.random() < .6 else math.pi/2)+rng.normal(0, .05); n = int(rng.uniform(8, 60)); a = b; P = [(p.x, p.y)]
    for _ in range(n): a = b+(a-b)*.7+rng.normal(0, .22); P.append((P[-1][0]+math.cos(a)*.55, P[-1][1]+math.sin(a)*.55))
    L = LineString(P).intersection(g)
    if L.geom_type == 'LineString' and L.length > 2: ribbon(list(L.coords), rng.uniform(.05, .10), COL['seal'])
# black borders, taxi lines, stand lines (in the order of the map)
j0 = S.find('<g stroke-linecap="butt"'); thin = S[S.rfind('</g></g>', 0, j0)+8:j0]; n = 0
def lines(t, cls=None, wd=None, black=False):
    global n
    for m in re.finditer(r'<path([^>]*?)/?>', t):
        a = m.group(1); k = att(a, 'class', cls); w = float(att(a, 'stroke-width', wd or '.35')); da = att(a, 'stroke-dasharray')
        if k not in COL or (k == 'yb') != black: continue
        for P, cl in flat(att(a, 'd')):
            if len(P) < 2: continue
            if da: on, off = (map(float, (da.replace(',', ' ').split()*2)[:2])); [ribbon(q, w, COL[k]) for q in dash(P, on, off) if len(q) > 1]
            else: ribbon(P, w, COL[k], cl)
            n += 1
taxi = S[j0:S.find('</g>', j0)]; sj = S.find('<g class="yl"', S.find('id="signs"')); stand = S[sj:S.find('</g>', sj)]
for b in (True, False): lines(thin, black=b); lines(taxi, black=b); lines(stand, 'yl', black=b)
for m in re.finditer(r'<text class="sn" transform="translate\(([-\d.]+) ([-\d.]+)\) rotate\(([-\d.]+)\)" font-size="([\d.]+)"[^>]*>([^<]*)<', S): text(m.group(5), *map(float, m.groups()[:3]), float(m.group(4))*.8, COL['yl'])
# runways
for tx, ty, an, Lr, X, rect, r in RW:
    for cl, kind in (('rs', 3), ('bp', 4), ('rw', 2)):
        for m in re.finditer(rf'<rect class="{cl}"([^>]*)', r): tri(Polygon(X(rect(m.group(1)))), kind, an, (tx, ty), Lr)
    for cl, col in (('mw', 1), ('my', 0)):
        for g in re.finditer(rf'<g class="{cl}">(.*?)</g>', r, re.S):
            for m in re.finditer(r'<(rect|path)([^>]*?)/?>', g.group(1)):
                if m.group(1) == 'rect':
                    P = rect(m.group(2)); (x0, y0), (x1, y1) = P[0], P[2]; lw = min(x1-x0, y1-y0)
                    A, B = (((x0, (y0+y1)/2), (x1, (y0+y1)/2)) if x1-x0 > y1-y0 else (((x0+x1)/2, y0), ((x0+x1)/2, y1))); ribbon(X([A, B]), lw, col)
                else: [solid([X(p[:-1] if p[0] == p[-1] else p)], col) for p, _ in flat(att(m.group(2), 'd')) if len(p) > 2]
    for m in re.finditer(r'<text class="mt" transform="translate\(([-\d.]+) ([-\d.]+)\) rotate\(([-\d.]+)\)" font-size="([\d.]+)"[^>]*>([^<]*)<', r):
        (px, py), = X([(float(m.group(1)), float(m.group(2)))]); text(m.group(5), px, py, math.degrees(an)+float(m.group(3)), float(m.group(4)), 1, .62, 2.2)
for k, g in reversed(keep): tri(g.difference(rU.buffer(-.5)), 0 if k == 'pa' else 1)
A = np.vstack(F); A = A[np.argsort(A[:, 4].reshape(-1, 3)[:, 0], kind='stable').repeat(3)*3+np.tile([0, 1, 2], len(A)//3)]; cnt = [int((A[:, 4] == k).sum()) for k in range(5)]
P = np.vstack(M['p']).astype('<f4'); O = np.vstack(M['o']).astype('<f4'); C = np.concatenate(M['c']).astype(np.uint8); I = np.concatenate(M['i']).astype('<u4')
# terrain points well inside the pavement: the game lowers them, so that the two surfaces never touch
import shapely; gz_, gx_ = np.mgrid[0:351, 0:296]; U = unary_union([PAu, PCu, rU]).buffer(.05); cell = shapely.contains(U, shapely.box(gx_*20.-2600, gz_*20.-4000, gx_*20.-2580, gz_*20.-3980)); q = np.pad(cell, 1); k = q[1:-1, 1:-1] & q[:-2, 1:-1] & q[1:-1, :-2] & q[:-2, :-2]; sink = np.flatnonzero(k.reshape(-1)); print('sunk', len(sink))
H = json.dumps(dict(s=np.diff(sink, prepend=0).tolist(), f=cnt, nv=len(P), ni=len(I))).encode(); H += b' '*(-len(H) % 4); buf = np.uint32(len(H)).tobytes()+H+A[:, [0, 1, 2, 3, 5]].astype('<f4').T.tobytes()+P.T.tobytes()+O.T.tobytes()+I.tobytes()+C.tobytes()
z = gzip.compress(buf, 9, mtime=0); open(R0+'models/flughafen/flaechen.gz', 'wb').write(z); print('triangles', cnt, 'ribbon vertices', len(P), 'indices', len(I), 'kB', len(z)//1024, 'paths', n)
import pickle; pickle.dump(dict(keep=[(k, g) for k, g in keep], rw=[(q[0], q[1], q[2], q[3]) for q in RW], rU=rU), open(sys.argv[1] if len(sys.argv) > 1 else '/dev/null', 'wb'))
