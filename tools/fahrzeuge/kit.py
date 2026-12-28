"""Modelling kit for the ground vehicles (Blender as a Python module, bpy).
Frame while modelling: x = right, y = forward, z = up, metres. In the game: x right, y up, front = -z."""
import bpy, bmesh, math, sys, os
import numpy as np
from mathutils import Matrix, Vector
pi = math.pi
# ---------------------------------------------------------------- materials: sRGB colour, roughness, metalness, dirt, pattern
MAT = dict(
 white=((233,235,234),.32,0,1), lwhite=((222,224,223),.45,0,1), grey=((128,133,137),.5,.1,1), lgrey=((176,180,183),.45,.1,1), dgrey=((66,70,74),.55,.1,1), black=((24,25,27),.62,0,.7), rubber=((29,29,30),.88,0,1), tyre=((33,33,34),.92,0,1.3),
 rim=((186,189,191),.38,.55,1.2), rimd=((92,95,98),.5,.4,1.2), yellow=((238,178,14),.38,0,1), orange=((236,128,16),.4,0,1), red=((186,30,26),.36,0,1), green=((44,120,66),.4,0,1), blue=((28,66,128),.36,0,1), steel=((150,154,157),.36,.75,1), chrome=((208,211,214),.14,1,.3), alu=((186,190,193),.36,.6,1),
 frame=((46,49,53),.62,.2,1.2), seat=((36,37,40),.82,0,.3), dash=((44,46,50),.7,0,.3), lamp=((250,248,240),.12,0,.1), rlamp=((178,16,14),.16,0,.1), amber=((255,136,8),.16,0,.1), belt=((34,35,37),.86,0,.8), plate=((158,162,165),.42,.6,1,'plate'), stripe=((240,186,16),.45,0,.7,'yb'), rw=((206,30,26),.45,0,.7,'rw'), grille=((30,31,33),.5,.1,.6,'grille'), louver=((222,224,223),.45,0,.9,'louver'), louvery=((238,178,14),.4,0,.9,'louver'),
 corr=((226,228,227),.42,0,.9,'corr'), curtain=((212,216,218),.5,.1,.8,'shutter'), hiviz=((214,240,30),.62,0,.2), refl=((206,210,212),.3,.2,.1), navy=((34,40,58),.85,0,.2), skin=((206,158,128),.6,0,0), hair=((52,38,28),.85,0,0), bagk=((32,33,37),.6,0,.2), bagr=((122,28,32),.55,0,.2), bagb=((34,58,106),.55,0,.2), bagg=((74,82,86),.5,0,.2), bagt=((28,112,112),.6,0,.2), tarp=((92,98,102),.85,0,1), plex=((60,78,92),.1,.2,.1), decal=((24,26,30),.45,0,.2), decalw=((240,242,242),.45,0,.2), decalr=((196,28,28),.45,0,.2), decalb=((20,70,150),.45,0,.2), hose=((34,34,36),.75,0,.6), plast=((58,61,65),.72,0,.8), checker=((244,186,16),.4,0,.6,'check'), gdark=((20,25,30),.08,.3,.1))
def lin(c): c = np.array(c)/255.; return tuple(np.where(c <= .04045, c/12.92, ((c+.055)/1.055)**2.4))
_m = {}
def material(n):
    if n in _m: return _m[n]
    m = _m[n] = bpy.data.materials.new(n); m['kit'] = n; return m

class Kit:
    def __init__(s, name, seed=1):
        bpy.ops.wm.read_factory_settings(use_empty=True); _m.clear(); s.name = name; s.parts = {}; s.cur = 'basis'; s.rng = np.random.default_rng(seed); s.meta = {}
        s.X = [Matrix.Identity(4)]
    def part(s, n): s.cur = n; return s
    def at(s, x=0, y=0, z=0, rx=0, ry=0, rz=0): s.X.append(s.X[-1] @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Rotation(ry, 4, 'Y')); return s
    def __enter__(s): return s
    def __exit__(s, *a): s.X.pop()
    # ------------------------------------------------ raw mesh
    def mesh(s, V, F, mat, bevel=0, seg=2, angle=40, local=None, solid=True):
        bm = bmesh.new(); vs = [bm.verts.new(tuple(map(float, v))) for v in V]
        for f in F:
            try: bm.faces.new([vs[i] for i in f])
            except ValueError: pass
        if solid: bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if bevel > 0:
            bm.normal_update(); E = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(30)]
            bmesh.ops.bevel(bm, geom=E, offset=bevel, offset_type='OFFSET', segments=seg, profile=.6, affect='EDGES', clamp_overlap=True)
        me = bpy.data.meshes.new('m'); bm.to_mesh(me); bm.free(); return s.obj(me, mat, angle, local)
    def obj(s, me, mat, angle=40, local=None):
        o = bpy.data.objects.new('o', me); bpy.context.scene.collection.objects.link(o); me.materials.clear(); me.materials.append(material(mat)); o['a'] = angle
        o.matrix_world = s.X[-1] @ (local or Matrix.Identity(4)); s.parts.setdefault(s.cur, []).append(o); return o
    def cut(s, o, *tools):
        """boolean difference; the tools are removed afterwards"""
        for t in tools:
            m = o.modifiers.new('b', 'BOOLEAN'); m.object = t; m.operation = 'DIFFERENCE'; m.solver = 'EXACT'
        bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = me
        for t in tools:
            for L in s.parts.values():
                if t in L: L.remove(t)
            bpy.data.objects.remove(t)
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0006); bmesh.ops.dissolve_degenerate(bm, dist=.0004, edges=bm.edges); bm.to_mesh(me); bm.free(); return o
    # ------------------------------------------------ primitives
    def box(s, c, d, mat, b=.02, seg=2, r=None):
        h = np.array(d)/2; V = [(x*h[0], y*h[1], z*h[2]) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
        F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
        M = Matrix.Translation(c); M = M @ Matrix.Rotation(r[1], 4, r[0]) if r else M
        return s.mesh(V, F, mat, min(b, h.min()*.6), seg, local=M)
    def ext(s, P, a, b, mat, axis='x', bevel=.02, seg=2, angle=40):
        """extrude a polygon: axis x -> points (y,z); axis y -> (x,z); axis z -> (x,y)"""
        f = {'x': lambda p, t: (t, p[0], p[1]), 'y': lambda p, t: (p[0], t, p[1]), 'z': lambda p, t: (p[0], p[1], t)}[axis]; n = len(P)
        V = [f(p, a) for p in P]+[f(p, b) for p in P]; F = [tuple(range(n)), tuple(range(n, 2*n))]+[(i, (i+1) % n, n+(i+1) % n, n+i) for i in range(n)]
        return s.mesh(V, F, mat, bevel, seg, angle)
    def loft(s, R, mat, cap=True, closed=True, angle=40, bevel=0):
        n = len(R[0]); V = [p for r in R for p in r]; m = n if closed else n-1; F = [(k*n+i, k*n+(i+1) % n, (k+1)*n+(i+1) % n, (k+1)*n+i) for k in range(len(R)-1) for i in range(m)]
        if cap and closed: F += [tuple(range(n)), tuple(range((len(R)-1)*n, len(R)*n))]
        return s.mesh(V, F, mat, bevel, 2, angle, solid=closed)
    def tube(s, P, r, mat, n=8, closed=False, cap=True):
        P = [Vector(p) for p in P]; R = []; N = len(P); up = None
        for i, p in enumerate(P):
            a = P[i-1] if (i or closed) else p; b = P[(i+1) % N] if (i < N-1 or closed) else p; d1 = (p-a).normalized() if (p-a).length else (b-p).normalized(); d2 = (b-p).normalized() if (b-p).length else d1; t = (d1+d2).normalized()
            if up is None: up = Vector((0, 0, 1)) if abs(t.z) < .9 else Vector((1, 0, 0))
            u = (up-t*up.dot(t)).normalized(); v = t.cross(u); up = u; k = 1/max(.5, t.dot(d1)); w = (d2-d1); w = w.normalized() if w.length > 1e-4 else None
            ring = []
            for j in range(n):
                q = u*math.cos(2*pi*j/n)*r+v*math.sin(2*pi*j/n)*r
                if w: q = q+w*(q.dot(w)*(k-1))
                ring.append(tuple(p+q))
            R.append(ring)
        if closed: R.append(R[0])
        return s.loft(R, mat, cap and not closed, angle=60)
    def smooth_path(s, P, k=6):
        """Catmull-Rom through the points"""
        P = [np.array(p, float) for p in P]; Q = [2*P[0]-P[1]]+P+[2*P[-1]-P[-2]]; o = []
        for i in range(1, len(Q)-2):
            for t in np.linspace(0, 1, k, endpoint=False): a, b, c, d = Q[i-1:i+3]; o.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
        return o+[P[-1]]
    def bend(s, P, r=.08, k=4):
        """polyline with rounded corners"""
        P = [np.array(p, float) for p in P]; o = [P[0]]
        for a, b, c in zip(P, P[1:], P[2:]):
            u, v = a-b, c-b; q = min(r, np.linalg.norm(u)*.49, np.linalg.norm(v)*.49); A, C = b+u/np.linalg.norm(u)*q, b+v/np.linalg.norm(v)*q
            for t in np.linspace(0, 1, k+1): o.append((1-t)**2*A+2*t*(1-t)*b+t*t*C)
        return o+[P[-1]]
    def lathe(s, prof, c, axis, mat, n=32, angle=35, cap=True):
        t = np.linspace(0, 2*pi, n, endpoint=False); ca, sa = np.cos(t), np.sin(t); R = []
        for a, r in prof:
            r = max(r, .0008); z = np.full(n, a); R.append({'x': np.c_[z, ca*r, sa*r], 'y': np.c_[ca*r, z, sa*r], 'z': np.c_[ca*r, sa*r, z]}[axis]+np.array(c))
        return s.loft(R, mat, cap, angle=angle)
    def cyl(s, a, b, r, mat, n=24, b_=.006):
        a, b = Vector(a), Vector(b); L = (b-a).length; M = Matrix.Translation(a) @ (b-a).to_track_quat('Z', 'Y').to_matrix().to_4x4(); q = min(b_, L*.3, r*.4); t = np.linspace(0, 2*pi, n, endpoint=False)
        R = [np.c_[np.cos(t)*x, np.sin(t)*x, np.full(n, z)] for z, x in ((0, r-q), (q, r), (L-q, r), (L, r-q))]; V = [p for k in R for p in k]
        F = [(k*n+i, k*n+(i+1) % n, (k+1)*n+(i+1) % n, (k+1)*n+i) for k in range(3) for i in range(n)]+[tuple(range(n)), tuple(range(3*n, 4*n))]; return s.mesh(V, F, mat, 0, local=M)
    def quad(s, P, mat): return s.mesh(P, [tuple(range(len(P)))], mat, 0, solid=False)
    def glass(s, P, t=0.0):
        """window pane, goes to the transparent mesh of the current part"""
        c = s.cur; s.cur = c+'_glas'; o = s.mesh(P, [tuple(range(len(P)))], 'plex', 0, solid=False); s.cur = c; return o
    def text(s, t, c, size, mat='decal', face='x+', bold=True, align='CENTER'):
        cu = bpy.data.curves.new('t', 'FONT'); cu.body = t; cu.size = size; cu.align_x = align; cu.align_y = 'CENTER'; cu.resolution_u = 2
        if bold and FONT: cu.font = bpy.data.fonts.load(FONT, check_existing=True)
        o = bpy.data.objects.new('t', cu); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
        rz = {'x+': pi/2, 'x-': -pi/2, 'y+': pi, 'y-': 0}
        M = Matrix.Translation(c) @ (Matrix.Identity(4) if face == 'z+' else Matrix.Rotation(rz[face], 4, 'Z') @ Matrix.Rotation(pi/2, 4, 'X')); return s.obj(me, mat, 40, M)
    # ------------------------------------------------ vehicle parts
    def wheel(s, x, y, r, w, side=1, rim='rim', dual=False, spin=None):
        """tyre with tread grooves and a dished rim; with spin the wheel becomes a turning part of its own"""
        c0 = s.cur
        if spin: s.meta.setdefault('wheels', {}).setdefault(spin, []).append([x, y, r]); done = spin in s.parts; s.cur = spin
        if not (spin and done):
            with s.at(0 if spin else x, 0 if spin else y, 0 if spin else r):
                for k in ((-1, 1) if dual else (0,)):
                    o = k*w*.55; h = w/2; g = .013; T = [(-h*.72, .60*r), (-h*.98, .70*r), (-h, .84*r), (-h*.86, .965*r), (-h*.62, r)]
                    for q in (-.42, 0, .42): T += [((q-.07)*h, r), ((q-.05)*h, r-g), ((q+.05)*h, r-g), ((q+.07)*h, r)]
                    T += [(h*.62, r), (h*.86, .965*r), (h, .84*r), (h*.98, .70*r), (h*.72, .60*r)]; s.lathe([(a+o, b) for a, b in T+T[:1]], (0, 0, 0), 'x', 'tyre', 32, 50, False)
                    f = side*(k if dual else 1); d = -.10*w if not dual else .04*w; s.lathe([(o-f*h*.78, .001), (o-f*h*.78, .63*r), (o+f*h*.80, .63*r), (o+f*h*.86, .60*r), (o+f*h*.70, .57*r), (o+f*(h*.30+d), .50*r), (o+f*(h*.30+d), .30*r), (o+f*(h*.52+d), .25*r), (o+f*(h*.56+d), .11*r), (o+f*(h*.50+d), .001)], (0, 0, 0), 'x', rim, 28)
                    for i in range(8 if r > .3 else 5): a = 2*pi*i/(8 if r > .3 else 5); X = o+f*(h*.30+d); s.cyl((X, math.cos(a)*.385*r, math.sin(a)*.385*r), (X+f*.022, math.cos(a)*.385*r, math.sin(a)*.385*r), .034*r+.004, 'rimd', 6, .002)
        s.cur = c0
    def pair(s, y, hw, r, w, rim='rim', dual=False, spin=None):
        for m in (-1, 1): s.wheel(m*hw, y, r, w, m, rim, dual, spin and spin+('L' if m < 0 else 'R'))
        s.cyl((-hw, y, r), (hw, y, r), .05, 'frame', 10)
    def fender(s, x, y, r, w, mat='black', a0=8, a1=172, t=.025):
        A = np.radians(np.linspace(a0, a1, 12)); O = [(y+math.cos(a)*(r+t), r*.86+math.sin(a)*(r+t)) for a in A]; I = [(y+math.cos(a)*r, r*.86+math.sin(a)*r) for a in A[::-1]]; return s.ext(O+I, x-w/2, x+w/2, mat, 'x', .006, 1)
    def rail(s, P, h=1.05, mat='orange', r=.018, levels=2, posts=True, toe=False):
        P = [np.array(p, float) for p in P]; U = np.array([0, 0, 1.])
        for k in range(1, levels+1): s.tube(s.bend([p+U*h*k/levels for p in P], .06) if k == levels and len(P) > 2 else [p+U*h*k/levels for p in P], r, mat)
        if posts:
            for a, b in zip(P, P[1:]):
                n = max(1, round(np.linalg.norm(b-a)/1.15))
                for i in range(n+(b is P[-1])): p = a+(b-a)*i/n; s.tube([p, p+U*h], r, mat)
        if toe:
            for a, b in zip(P, P[1:]): s.beam(a+U*.05, b+U*.05, .012, .1, mat)
    def beam(s, a, b, w, h, mat, bev=.008):
        """rectangular bar between two points, h measured in the vertical plane"""
        a, b = Vector(a), Vector(b); d = (b-a); L = d.length; q = d.to_track_quat('Y', 'Z').to_matrix().to_4x4(); return s.box((0, 0, 0), (w, L, h), mat, bev) if L < 1e-6 else s._beam(Matrix.Translation((a+b)/2) @ q, w, L, h, mat, bev)
    def _beam(s, M, w, L, h, mat, bev):
        s.X.append(s.X[-1] @ M); o = s.box((0, 0, 0), (w, L, h), mat, bev); s.X.pop(); return o
    def lamp(s, c, d=(.22, .05, .13), kind='lamp', face=1):
        s.box((c[0], c[1]-face*.012, c[2]), (d[0]+.03, d[1], d[2]+.03), 'black', .01); s.box(c, d, kind, .012)
    def rear(s, hw, y, z):
        for m in (-1, 1): s.box((m*hw, y+.02, z), (.34, .05, .16), 'black', .012); s.box((m*(hw+.09), y, z), (.14, .05, .12), 'rlamp', .012); s.box((m*(hw-.02), y, z), (.07, .05, .12), 'amber', .01); s.box((m*(hw-.10), y, z), (.06, .05, .12), 'lamp', .01)
    def beacon(s, x, y, z): s.cyl((x, y, z), (x, y, z+.04), .075, 'black', 16); s.lathe([(0, .062), (.075, .060), (.105, .045), (.118, .01)], (x, y, z+.04), 'z', 'amber', 20, 60)
    def mirror(s, a, b, size=(.17, .07, .30)):
        s.tube(s.bend([a, (b[0], a[1]+(b[1]-a[1])*.3, a[2]), b], .06), .014, 'black'); s.box(b, size, 'black', .03, 3); s.box((b[0], b[1]-size[1]*.5-.001, b[2]), (size[0]*.8, .006, size[2]*.86), 'chrome', .002)
    def cone(s, x, y):
        s.box((x, y, .02), (.38, .38, .04), 'black', .015); s.lathe([(0, .145), (.18, .115)], (x, y, .04), 'z', 'orange', 20); s.lathe([(0, .115), (.13, .092)], (x, y, .22), 'z', 'refl', 20); s.lathe([(0, .092), (.10, .072)], (x, y, .35), 'z', 'orange', 20); s.lathe([(0, .072), (.08, .058)], (x, y, .45), 'z', 'refl', 20); s.lathe([(0, .058), (.13, .036), (.14, .03)], (x, y, .53), 'z', 'orange', 20)
    def seat(s, x, y, z, w=.46): s.box((x, y, z), (w, .46, .13), 'seat', .045, 3); s.box((x, y-.25, z+.34), (w*.94, .12, .60), 'seat', .05, 3, ('X', math.radians(9))); s.box((x, y-.32, z+.73), (w*.55, .09, .17), 'seat', .04, 3); s.cyl((x, y, z-.3), (x, y, z-.05), .07, 'black', 12)
    def steering(s, x, y, z, tilt=62, r=.19):
        a = math.radians(tilt)
        with s.at(x, y, z, rx=a): s.tube([(math.cos(t)*r, math.sin(t)*r, 0) for t in np.linspace(0, 2*pi, 24, endpoint=False)], .015, 'black', 8, True); [s.beam((0, 0, 0), (math.cos(t)*r, math.sin(t)*r, 0), .025, .012, 'black', .003) for t in (pi*.5+pi, .15, pi-.15)]; s.cyl((0, 0, -.02), (0, 0, .02), .05, 'black', 14); s.cyl((0, 0, -.42), (0, 0, 0), .025, 'black', 10)
    def person(s, x, y, z, pose='stand', rz=0, top='hiviz', legs='navy', cap='hair', arms=None):
        """ramp worker, 1.78 m; pose: stand, sit"""
        ell = lambda c, a, b, n=14: [(c[0]+math.cos(t)*a, c[1]+math.sin(t)*b, c[2]) for t in np.linspace(0, 2*pi, n, endpoint=False)]
        with s.at(x, y, z, rz=rz):
            sit = pose == 'sit'; h = -.46 if sit else 0
            for m in (-1, 1):
                if sit: s.limb([(m*.10, .0, .50+h+.42), (m*.12, .42, .52+h+.42), (m*.12, .50, .10+h+.42)], (.090, .075, .055), legs); s.box((m*.12, .56, .06+h+.42), (.10, .27, .10), 'black', .04, 3)
                else: s.limb([(m*.095, .0, .92), (m*.105, .015, .50), (m*.11, -.01, .10)], (.092, .068, .056), legs); s.box((m*.11, .05, .05), (.10, .28, .10), 'black', .04, 3); s.lathe([(0, .068), (.05, .068)], (m*.107, .005, .33), 'z', 'refl', 14)
            b = .88+h+(.04 if sit else 0); prof = [(b, .160, .110, legs), (b+.06, .168, .118, top), (b+.18, .165, .118, top), (b+.23, .168, .120, 'refl'), (b+.28, .172, .121, top), (b+.36, .185, .125, top), (b+.41, .190, .125, 'refl'), (b+.50, .192, .118, top), (b+.57, .165, .098, top), (b+.61, .075, .070, 'skin'), (b+.67, .058, .060, 'skin')]
            for (z0, a0, b0, m0), (z1, a1, b1, _) in zip(prof, prof[1:]): s.loft([ell((0, 0, z0), a0, b0), ell((0, 0, z1), a1, b1)], m0, z0 == b, angle=70)
            H = b+.79; s.loft([ell((0, .012+q*.02, H+t), a, c) for t, a, c, q in ((-.135, .030, .035, 1), (-.11, .056, .070, .6), (-.05, .072, .088, .2), (.01, .077, .096, 0), (.06, .074, .092, 0), (.10, .055, .070, 0), (.12, .018, .022, 0))], 'skin', angle=80); s.box((0, .108, H-.03), (.022, .03, .04), 'skin', .01)
            if cap == 'hair': s.loft([ell((0, -.020, H+t), a, c) for t, a, c in ((-.03, .083, .094), (.03, .086, .102), (.075, .083, .103), (.115, .062, .082), (.138, .02, .025))], 'hair', angle=80)
            for m in (-1, 1): s.cyl((m*.070, -.0, H-.01), (m*.108, -.0, H-.01), .042, 'orange', 14, .012)
            s.tube([(math.cos(t)*.093, 0, H+.02+math.sin(t)*.115) for t in np.linspace(0, pi, 9)], .010, 'black', 6)
            for i, m in enumerate((-1, 1)):
                S = (m*.205, 0, b+.52); A = (arms or ([(m*.25, .22, b+.30), (m*.17, .46, b+.36)] if sit else [(m*.255, .02, b+.25), (m*.265, .09, b-.02)])); A = A[i] if arms else A; s.limb([S, *A], (.062, .050, .038), top); q = Vector(A[1])-Vector(A[0]); q = Vector(A[1])+q.normalized()*.06; s.box(tuple(q), (.07, .08, .10), 'skin', .028, 3)
    def limb(s, P, R, mat, n=10):
        P = [Vector(p) for p in P]; L = []
        for i, p in enumerate(P):
            t = (P[min(i+1, len(P)-1)]-P[max(i-1, 0)]).normalized(); u = (Vector((1, 0, 0))-t*t.x).normalized(); v = t.cross(u); L.append((p, u, v, R[i]))
        G = []
        for i in range(len(L)-1):
            for f in (0, .5) if i < len(L)-2 else (0, .5, 1): a, b = L[i], L[i+1]; G.append([tuple(a[0].lerp(b[0], f)+(a[1].lerp(b[1], f)*math.cos(q)+a[2].lerp(b[2], f)*math.sin(q))*(a[3]*(1-f)+b[3]*f)) for q in np.linspace(0, 2*pi, n, endpoint=False)])
        s.loft(G, mat, angle=80)
    # ------------------------------------------------ truck cab, front end at y = yf
    def truck(s, yf, w=2.24, z0=.50, top=2.62, L=1.72, col='white', driver=True, plate='ZH 418 207', ax=None):
        h = w/2; yb = yf-L; P = [(yb, z0+.28), (yf-.10, z0+.28), (yf-.02, z0+.50), (yf-.03, 1.42), (yf-.38, top-.16), (yf-.52, top), (yb+.10, top), (yb, top-.10)]
        o = s.ext(P, -h, h, col, 'x', .055, 3); I = [(yb+.05, z0+.42), (yf-.16, z0+.42), (yf-.10, 1.40), (yf-.42, top-.14), (yb+.05, top-.07)]
        iy = lambda z: yf-.03-(z-1.42)*(.35/(top-1.58)); wb, wt = 1.46, top-.24
        ws = [(-h+.13, wb), (h-.13, wb), (h-.19, wt), (-h+.19, wt)]; sw = [(yf-.30, 1.47), (iy(wt)-.17, wt-.02), (yb+.50, wt-.02), (yb+.44, 1.47)]
        s.cut(o, s.ext(I, -h+.055, h-.055, 'dash', 'x', 0), s.ext(ws, yf-.75, yf+.4, 'black', 'y', .03, 2), s.ext(sw, -h-.2, h+.2, 'black', 'x', .03, 2), *([s.cyl((m*(h+.2), ax[0], ax[1]), (m*(h-.42), ax[0], ax[1]), ax[1]+.085, 'black', 32) for m in (-1, 1)] if ax else []))
        s.glass([(x, iy(z)-.025, z) for x, z in [(-h+.10, wb-.03), (h-.10, wb-.03), (h-.16, wt+.03), (-h+.16, wt+.03)]])
        for m in (-1, 1):
            s.glass([(m*(h-.03), y, z) for y, z in [(yf-.27, 1.44), (iy(wt)-.14, wt), (yb+.47, wt), (yb+.41, 1.44)]])
            G = [(yf-.24, z0+.36), (yf-.24, 1.40), (iy(wt)-.11, wt+.05), (yb+.36, wt+.05), (yb+.36, z0+.36)]; s.tube([(m*(h+.001), y, z) for y, z in G], .006, 'black', 4, True); s.box((m*(h+.012), yb+.50, 1.30), (.03, .17, .035), 'black', .012)
            s.box((m*(h-.12), yf-.42, z0+.10), (.30, .44, .05), 'plate', .01); s.box((m*(h-.02), yf-.42, z0+.24), (.05, .62, .30), 'plast', .015)
            s.mirror((m*h, yf-.30, 1.62), (m*(h+.24), yf-.14, 2.0), (.20, .10, .42)); s.box((m*(h+.24), yf-.14, 1.66), (.20, .10, .18), 'black', .03, 3); s.box((m*(h-.27), yf+.035, z0+.26), (.36, .09, .20), 'black', .03); s.box((m*(h-.24), yf+.055, z0+.27), (.25, .08, .14), 'lamp', .03, 3); s.box((m*(h-.09), yf+.045, z0+.27), (.07, .08, .13), 'amber', .02)
            s.tube([(m*.38, iy(1.47)+.012, 1.45), (m*.38-.42, iy(1.86)+.012, 1.86)], .010, 'black', 6)
        s.box((0, yf-.01, z0+.20), (w+.02, .24, .40), 'plast', .05, 3); s.box((0, yf+.012, z0+.66), (w*.62, .035, .30), 'grille', .02); s.box((0, yf+.02, z0+.86), (w*.30, .02, .035), 'chrome', .008); s.box((0, yf+.118, z0+.16), (.52, .012, .115), 'decalw', .003); s.text(plate, (0, yf+.126, z0+.16), .088, 'decal', 'y+')
        s.box((0, yf-.20, 1.34), (w-.16, .34, .22), 'dash', .05, 3); s.seat(-h+.52, yb+.62, 1.18); s.seat(h-.50, yb+.62, 1.18); s.steering(-h+.52, yf-.52, 1.56, 58); s.box((0, yf-.45, top+.03), (w*.66, .12, .055), 'black', .02); s.beacon(-h+.35, yf-.78, top); s.beacon(h-.35, yf-.78, top)
        if driver: s.person(-h+.52, yb+.60, 1.22-.42, 'sit')
        return yb
    def chassis(s, y0, y1, z=.86, hw=.40, h=.20):
        for m in (-1, 1): s.box((m*hw, (y0+y1)/2, z), (.07, y1-y0, h), 'frame', .01)
        for y in np.arange(y0+.2, y1-.1, 1.1): s.box((0, y, z), (hw*2, .10, h*.7), 'frame', .01)
FONT = next((f for f in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf') if os.path.exists(f)), None)
