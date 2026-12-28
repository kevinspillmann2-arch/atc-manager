"""Real window openings and simple interiors: the fuselage skin is cut in its own (s, angle) coordinates, behind it are a lining,
a cabin with seats and a flight deck. All interior materials start with in_ (one draw call in the game)."""
import math
import numpy as np, mapbox_earcut as ec, shapely
from shapely.geometry import Polygon, box as rect
pi = math.pi

def skin(c, S, A, holes, off=0., flip=False, keep=None):
    """fuselage surface over the grid S x A (angles) without the holes [(n,2) arrays of s, angle]; -> vertices, faces, uv, normals"""
    H = [Polygon(h).buffer(0) for h in holes]; K = None if keep is None else Polygon(keep).buffer(0); tree = shapely.STRtree(H) if H else None; key = {}; P = []; F = []
    def vid(s, a):
        k = (round(float(s), 5), round(float(a), 6))
        if k not in key: key[k] = len(P); P.append(k)
        return key[k]
    for s0, s1 in zip(S, S[1:]):
        for a0, a1 in zip(A, A[1:]):
            cell = rect(s0, a0, s1, a1)
            if K is not None:
                cell = cell.intersection(K)
                if cell.area < 1e-8: continue
            hit = [H[i] for i in tree.query(cell, predicate='intersects')] if H else []; hit = [h for h in hit if h.intersection(cell).area > 1e-7]
            if not hit and (K is None or cell.area > (s1-s0)*(a1-a0)*(1-1e-9)): F.append([vid(s0, a0), vid(s0, a1), vid(s1, a1), vid(s1, a0)]); continue
            g = cell.difference(shapely.union_all(hit)) if hit else cell
            for q in getattr(g, 'geoms', [g]):
                if q.geom_type != 'Polygon' or q.area < 1e-8: continue
                rings = [np.array(r.coords)[:-1] for r in (q.exterior, *q.interiors)]; V = np.vstack(rings); T = ec.triangulate_float64(V, np.cumsum([len(r) for r in rings]).astype(np.uint32)).reshape(-1, 3)
                for t in T:
                    i = [vid(*V[k]) for k in t]; w = (V[t[1]]-V[t[0]])[0]*(V[t[2]]-V[t[0]])[1]-(V[t[1]]-V[t[0]])[1]*(V[t[2]]-V[t[0]])[0]
                    if len(set(i)) == 3 and abs(w) > 1e-10: F.append(i if w < 0 else i[::-1])
    P = np.array(P); s, a = P.T; Lf = c.P['Lf']; e = 2e-3; V = c.fus(s, a, off); lo, hi = np.maximum(s-e, 0), np.minimum(s+e, Lf); ds = c.fus(hi, a)-c.fus(lo, a); da = c.fus(s, a+e)-c.fus(s, a-e); N = np.cross(da, ds); l = np.linalg.norm(N, axis=1)
    N = np.where((l < 1e-9)[:, None], (0, -1., 0), N/np.maximum(l, 1e-12)[:, None]); m = V-np.stack([0*s, s, c.P['Hc']+(c.top(s)+c.bot(s))/2], 1); sg = np.where(np.einsum('ij,ij->i', N[:, [0, 2]], m[:, [0, 2]]) < 0, -1., 1.); N = N*np.where(l < 1e-9, 1, sg)[:, None]
    N[s < 1e-4] = (0, -1, 0)
    # faces were ordered in (s, angle); check the sense once in space
    f = F[len(F)//2]; p = V[f]; n = np.cross(p[1]-p[0], p[2]-p[0])
    if (n @ N[f[0]] < 0) != flip: F = [q[::-1] for q in F]
    if flip: N = -N
    return V, F, np.stack([s/Lf, (a+pi)/2/pi], 1), N

def tunnel(c, o, h, d, mat):
    """reveal of a window from the skin to the lining"""
    n = len(h); a, b = c.fus(h[:, 0], h[:, 1], .001), c.fus(h[:, 0], h[:, 1], -d); m = a.mean(0); o.add(np.vstack([a, b]), [(i, (i+1) % n, n+(i+1) % n, n+i) for i in range(n)], mat, outward=lambda p: m-p)

def rrect(s, z, w, h, r, n=5):
    """rounded rectangle as (s, z) outline"""
    return np.array([(s+sx*(w/2-r)+r*math.cos(t), z+sz*(h/2-r)+r*math.sin(t)) for sx, sz, t0 in ((1, 1, 0), (-1, 1, pi/2), (-1, -1, pi), (1, -1, 1.5*pi)) for t in np.linspace(t0, t0+pi/2, n)])

def dense(q, step=.12):
    """extra points on the long edges, so that they follow the hull"""
    o = []
    for a, b in zip(q, np.roll(q, -1, 0)): n = max(1, int(np.linalg.norm(b-a)/step)); o += [a+(b-a)*k/n for k in range(n)]
    return np.array(o)

def door(c, o, h, win, d, back):
    """door leaf: outer skin with the paint of the fuselage, inner face and rim; h, win = outlines in (s, angle)"""
    V, F, uv, N = skin(c, c.S_, c.A_, win, 0., False, h); o.add(V, F, 'body', uv); o.nrm = N; s0, s1, a0, a1 = h[:, 0].min(), h[:, 0].max(), h[:, 1].min(), h[:, 1].max()
    V, F, uv, _ = skin(c, np.linspace(s0, s1, 3), np.linspace(a0, a1, 9), win, -d, True, h); o.add(V, F, back)
    n = len(h); a, b = c.fus(h[:, 0], h[:, 1]), c.fus(h[:, 0], h[:, 1], -d); m = a.mean(0); o.add(np.vstack([a, b]), [(i, (i+1) % n, n+(i+1) % n, n+i) for i in range(n)], 'in_rim', outward=lambda p: (p-m)*[.2, 1, 1])
    for w in win: tunnel(c, o, w, d, 'in_bin')

def hold(c, o, d, box, wide, seed):
    """part of the cargo hold behind a door, with luggage or containers"""
    P = c.P; Hc = P['Hc']; s, w, h, z = d; a, b = s-w/2-.95, s+w/2+.95; z0 = z-h/2-.015; z1 = min(z+h/2+.10, min(r['z'] for r in (P['win'].get('rows') or [P['win']]))-1.05); D = .12
    out = dense(rrect(s, z, w, h, .10)); H = np.stack([out[:, 0], c.th_at(out[:, 0], out[:, 1])], 1); t1, t0 = float(c.th_at(s, z1)), float(c.th_at(s, z0))
    V, F, uv, N = skin(c, np.linspace(a, b, 6), np.linspace(t1, min(pi, t0+.14), 7), [H], -D, True); o.add(V, F, 'in_hold'); tunnel(c, o, H, D, 'in_rim')
    S = np.linspace(a, b, 5); T = np.linspace(-min(pi, t0+.14), -t1, 7); R = [c.fus(np.full(7, q), T, -D) for q in S]; o.add(np.vstack(R), [(i*7+j, i*7+j+1, i*7+8+j, i*7+7+j) for i in range(4) for j in range(6)], 'in_hold', outward=(1, 0, 0))
    X = lambda q, zz: float(c.fus(q, c.th_at(q, zz), -D)[0])
    for zz, up, m in ((z0, 1, 'in_rim'), (z1, -1, 'in_hold')): o.add([(g*float(c.fus(q, c.th_at(q, zz), -.025)[0]), q, Hc+zz) for q in S for g in (-1, 1)], [(2*i, 2*i+1, 2*i+3, 2*i+2) for i in range(4)], m, outward=(0, 0, up), flat=True)
    for q, dr in ((a, 1), (b, -1)):
        L = [tuple(p) for p in c.fus(np.full(7, q), T, -D)]+[tuple(p) for p in c.fus(np.full(7, q), np.linspace(t1, t0, 7), -D)]; m = np.mean(L, 0); o.add(np.vstack([L, m]), [(i, (i+1) % 14, 14) for i in range(14)], 'in_hold', outward=(0, dr, 0), flat=True)
    rng = np.random.default_rng(seed); xl = -X(s, z0+.25)+.05; ok = lambda q: float(c.bot(q)) < z0-.06
    if wide:
        for i, q in enumerate((s-.80, s+.80)): hh = min(1.55, z1-z0-.12); x1 = min(xl+2.3, -.1); box(o, ((xl+.35+x1)/2, q, Hc+z0+.04+hh/2), (x1-xl-.35, 1.50, hh), 'in_box'); [box(o, (x1+.012, q+k, Hc+z0+.04+hh/2), (.02, .05, hh*.98), 'in_rim') for k in (-.72, 0, .72)]; box(o, (x1+.012, q, Hc+z0+.04+hh*.5), (.02, 1.5, .05), 'in_rim')
    else:
        q = a+.18
        while q < b-.3:
            l = rng.uniform(.30, .52); y = 0.
            if not (ok(q) and ok(q+l)): q += l; continue
            for k in range(3):
                hh = rng.uniform(.24, .34)
                if y+hh > z1-z0-.12: break
                for x in np.arange(-min(X(q, z0+y+.03), X(q+l, z0+y+.03), X(q, z0+y+hh), X(q+l, z0+y+hh))+.40, min(.45-.25*k, X(q+l, z0+y+.03)-.45), .74): box(o, (x+rng.uniform(-.05, .05), q+l/2, Hc+z0+y+hh/2+.01), (.66, l*.93, hh), ('in_bag1', 'in_bag2', 'in_bag3', 'in_bag1', 'in_box')[rng.integers(5)])
                y += hh+.01
            q += l+.02

def wall(c, o, s, mat, d, z0, front=True):
    """cross wall inside the hull above z0 (relative to the centre line)"""
    a = np.linspace(-pi, pi, 41)[:-1]; V = c.fus(np.full(40, s), a, -d); V[:, 2] = np.maximum(V[:, 2], c.P['Hc']+z0); m = V.mean(0); o.add(np.vstack([V, m]), [(i, (i+1) % 40, 40) for i in range(40)], mat, outward=(0, -1 if front else 1, 0), flat=True)

def blob(o, p, r, mat, n=10, m=7):
    t = np.linspace(0, 2*pi, n, endpoint=False); R = [[(p[0]+r[0]*math.sin(u)*math.cos(q), p[1]+r[1]*math.sin(u)*math.sin(q), p[2]-r[2]*math.cos(u)) for q in t] for u in np.linspace(.06, pi-.06, m)]
    V = np.array(R).reshape(-1, 3); o.add(V, [(i*n+j, i*n+(j+1) % n, (i+1)*n+(j+1) % n, (i+1)*n+j) for i in range(m-1) for j in range(n)], mat, outward=lambda q: q-np.array(p))

def sill(c, o, H, d, sg, box):
    """threshold between the cabin floor and the door frame"""
    s, w, h, z = d; zb = z-h/2; x = float(c.fus(s, c.th_at(s, zb), -.02)[0]); box(o, (sg*(x-.21), s, c.P['Hc']+zb-.005), (.40, w+.06, .03), 'in_rim')

def cabin(c, o, box, s_a):
    P = c.P; W = P['win']; Hc = P['Hc']; rows = W.get('rows') or [W]; w = c.hw(rows[0]['a']+1); name = c.name; sw, ai = .455, .50
    LAY = {'BCS': (2, 3), 'E19': (2, 2), 'E29': (2, 2), 'CRJ': (2, 2), 'B76': (2, 3, 2), 'A33': (2, 4, 2), 'A34': (2, 4, 2), 'A35': (3, 3, 3), 'B78': (3, 3, 3), 'B77': (3, 4, 3), 'A38': (3, 4, 3)}.get(name[:3], (3, 3))
    end = max(max(r['b'] for r in rows)+.9, max((d[0]+d[1]/2+.45 for d in P['doors'] if d[3] < 1), default=0)); end = min(end, P['Lf']-2.2)
    for ri, r in enumerate(rows):
        zf = r['z']-.97; lay = LAY if ri == 0 else (2, 4, 2); a, b = (s_a if ri == 0 else r['a']-1.4), end if ri == 0 else min(end, r['b']+.9)
        # floor follows the hull
        S = np.linspace(a, b, 14); X = np.array([float(c.fus(s, c.th_at(s, zf), -.08)[0]) for s in S]); V = [(m*x, s, Hc+zf) for s, x in zip(S, X) for m in (-1, 1)]; o.add(V, [(2*i, 2*i+1, 2*i+3, 2*i+2) for i in range(13)], 'in_floor', outward=(0, 0, 1), flat=True)
        x_ = -(sum(lay)*sw+(len(lay)-1)*ai)/2; blocks = []
        for n in lay: blocks.append((x_, n)); x_ += n*sw+ai
        room = min(float(c.fus(s, c.th_at(s, zf+.75), -.11)[0]) for s in (r['a']+.6, (r['a']+r['b'])/2)); full = -blocks[0][0]; k = min(1., room/full); s = r['a']+.35; i = 0
        while s < r['b']-.1:
            lim = float(c.fus(s, c.th_at(s, zf+.75), -.10)[0])
            for x0, n in blocks:
                for j in range(n):
                    x = (x0+(j+.5)*sw)*k
                    if abs(x)+sw*k/2 > lim: continue
                    box(o, (x, s, Hc+zf+.43), (sw*k*.94, .44, .13), 'in_seat'); box(o, (x, s+.29, Hc+zf+.80), (sw*k*.90, .09, .70), 'in_seat', ((1, 0, 0), -.16)); box(o, (x, s+.335, Hc+zf+1.09), (sw*k*.66, .115, .17), 'in_head', ((1, 0, 0), -.16))
            s += .79; i += 1
        if ri == 0:  # class divider behind the first door and a galley at the last one
            for q, dp in [(P['doors'][0][0]+P['doors'][0][1]/2+.55, .06)]+[(P['doors'][-1][0]+P['doors'][-1][1]/2+.28, .30)]*(len(P['doors']) > 1 and P['doors'][-1][3] < 1):
                if q > end-.1: continue
                zt = min(zf+2.0, float(c.top(q))-.30); xo = float(c.fus(q, c.th_at(q, zt), -.13)[0])
                for m in (-1, 1): box(o, (m*(xo+.30)/2, q, Hc+(zf+zt)/2), (xo-.30, dp, zt-zf), 'in_bin')
        # overhead bins
        zb = zf+1.78
        for m in (-1, 1):
            sb = [q for q in np.linspace(r['a']-.2, r['b']+.3, 9)]; R = []
            for q in sb:
                z1 = min(zb, float(c.top(q))-.62); xo = float(c.fus(q, c.th_at(q, z1), -.12)[0]); x2 = float(c.fus(q, c.th_at(q, z1+.27), -.12)[0]); xi = max(.25, xo-.52); x2 = max(x2, xi*.6+.05); R.append([(m*xo, q, Hc+z1), (m*xi, q, Hc+z1-.02), (m*min(xi+.02, x2-.02), q, Hc+z1+.25), (m*x2, q, Hc+z1+.27)])
            V = np.array(R).reshape(-1, 3); o.add(V, [(i*4+j, i*4+(j+1) % 4, i*4+4+(j+1) % 4, i*4+4+j) for i in range(len(sb)-1) for j in range(4)], 'in_bin', outward=lambda p, m=m: (-m, 0, -1.), flat=True)
    return end

def deck(c, o, box, tube, fr, side_end, boeing):
    """flight deck: glare shield, panel with screens, pedestal, overhead panel, seats and two pilots"""
    P = c.P; Hc = P['Hc']; zl, zu = fr[1][1], fr[2][1]; so = float(c.s_front(*fr[1])); xo = fr[1][0]; ze = (zl+zu)/2+.01; se = so+.72; zf = ze-1.22; at = lambda s, z, d=.10: float(c.fus(s, c.th_at(s, z), -d)[0])
    Xs = min(.55, at(se, ze-.45)-.36); sp = so+.16; sb = max(side_end+.28, se+.62)
    if P['doors'] and P['doors'][0][3] > -.6: sb = min(sb, P['doors'][0][0]-P['doors'][0][1]/2-.12)
    # glare shield: from the sill of the windscreen to the panel
    x = np.linspace(-xo*.97, xo*.97, 15); zg = zl-.055; A = [(q, float(c.s_front(abs(q)+1e-3, zg))+.05, Hc+zg) for q in x]; w2 = at(sp, zg, .08); B = [(q*w2/(xo*.97), sp, Hc+zg+.015) for q in x]
    o.add(A+B, [(i, i+1, 15+i+1, 15+i) for i in range(14)], 'in_dark', outward=(0, 0, 1)); lo = [(p[0], sp-.05, Hc+zl-.66) for p in B]; o.add(B+lo, [(i, i+1, 15+i+1, 15+i) for i in range(14)], 'in_panel', outward=(0, 1, 0), flat=True)
    n = 4 if xo < 1.0 else 5; ws = min(.27, 1.55*w2/n*.86)
    for i in range(n): box(o, ((i-(n-1)/2)*ws*1.13, sp+.004, Hc+zl-.22), (ws, .03, .19), 'in_screen')
    box(o, (0, sp+.012, Hc+zl-.43), (.24, .03, .17), 'in_screen'); box(o, (0, sp+.43, Hc+zl-.60), (.34, .92, .26), 'in_panel'); box(o, (0, sp+.22, Hc+zl-.465), (.20, .20, .02), 'in_screen')
    for m in (-1, 1): box(o, (m*.045, sp+.50, Hc+zl-.42), (.03, .05, .13), 'in_light', ((1, 0, 0), .35))
    zo = min(zu+.10, min(float(c.top(se-.48))-.13, float(c.fus(se-.48, c.th_at(se-.48, min(zu, float(c.top(se-.48))-.12)), -.1)[2]-Hc)+.05)); box(o, (0, se-.08, Hc+zo), (.62, .74, .07), 'in_panel', ((1, 0, 0), -.10)); [box(o, (dx, se-.08+dy, Hc+zo-.038+dy*.1), (.05, .05, .012), 'in_light') for dx in (-.2, -.07, .07, .2) for dy in (-.22, 0, .22)]
    for m in (-1, 1):
        X = m*Xs
        box(o, (X, se+.02, Hc+ze-.80), (.50, .50, .15), 'in_fur'); box(o, (X, se+.30, Hc+ze-.36), (.48, .12, .80), 'in_fur', ((1, 0, 0), -.12)); box(o, (X, se+.36, Hc+ze+.10), (.27, .09, .19), 'in_fur', ((1, 0, 0), -.12)); box(o, (X, se+.02, Hc+ze-1.02), (.34, .40, .32), 'in_dark')
        # pilot: shirt, head, hair, headset, arms, legs
        blob(o, (X, se+.12, Hc+ze-.46), (.205, .135, .33), 'in_shirt'); blob(o, (X, se+.07, Hc+ze+.02), (.080, .098, .125), 'in_skin'); blob(o, (X, se+.092, Hc+ze+.055), (.088, .100, .105), 'in_hair'); [box(o, (X+q*.088, se+.08, Hc+ze+.01), (.035, .07, .085), 'in_dark') for q in (-1, 1)]
        for q in (-1, 1):
            e = (X+q*.25, se-.02, Hc+ze-.55); h = (X+q*.13, sp+.24, Hc+zl-.36); tube(o, (X+q*.19, se+.10, Hc+ze-.24), e, .050, 'in_shirt', .042, 7); tube(o, e, h, .040, 'in_shirt', .032, 7); tube(o, (X+q*.10, se-.02, Hc+ze-.68), (X+q*.11, sp+.12, Hc+ze-.72), .075, 'in_dark', .06, 7)
        if boeing: tube(o, (X, sp+.02, Hc+zl-.62), (X, sp+.20, Hc+zl-.42), .022, 'in_dark', None, 6); box(o, (X, sp+.21, Hc+zl-.38), (.30, .04, .05), 'in_dark'); [box(o, (X+q*.14, sp+.21, Hc+zl-.32), (.035, .04, .13), 'in_dark') for q in (-1, 1)]
    S = np.linspace(sp-.05, sb, 6); V = [(m*at(s, zf, .06), s, Hc+zf) for s in S for m in (-1, 1)]; o.add(V, [(2*i, 2*i+1, 2*i+3, 2*i+2) for i in range(5)], 'in_dark', outward=(0, 0, 1), flat=True)
    wall(c, o, sb, 'in_deck', .09, zf); box(o, (0, sb-.02, Hc+zf+.95), (.56, .03, 1.75), 'in_panel'); wall(c, o, sb+.05, 'in_wall', .11, -.9, False)
    return sb, zf
