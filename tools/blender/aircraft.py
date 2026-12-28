import sys as _s, os as _o; _s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
"""Builds detailed airliner models with Blender (pip install bpy numpy scipy pillow).

  python aircraft.py A320 OUTDIR   ->  OUTDIR/A320.blend, OUTDIR/A320.glb

Working frame: x = right wing, s = metres behind the nose, z = height above ground.
Exported glTF matches the game: x right, y up, z aft, origin on the ground at half length."""
import sys, os, math
import numpy as np
from scipy.interpolate import PchipInterpolator, CubicSpline
from PIL import Image
import bpy

D2R = math.pi / 180
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
lerp = lambda a, b, t: a + (b - a) * t

# fuselage profiles are relative to the fuselage centre line: (s, top, bottom, half width)
SPEC = {
 'A320': dict(L=37.57, Lf=37.45, Hc=3.80, H=11.76, tip=-.50,
  nose=[(.03,-.32,-.68,.17),(.1,-.18,-.81,.32),(.3,.05,-1.02,.58),(.6,.25,-1.21,.83),(1,.44,-1.38,1.05),(1.55,.64,-1.56,1.27),(2.05,.99,-1.68,1.43),(2.55,1.31,-1.78,1.56),(3,1.52,-1.85,1.66),(3.5,1.70,-1.92,1.75),(4.2,1.87,-1.99,1.85),(5,1.99,-2.04,1.92),(6,2.055,-2.065,1.96),(7,2.07,-2.07,1.975)],
  tail=[(25.6,2.07,-2.07,1.975),(27,2.07,-1.93,1.965),(29,2.06,-1.50,1.86),(31,2.01,-.97,1.61),(33,1.89,-.38,1.22),(35,1.68,.20,.77),(36.5,1.45,.60,.43),(37.45,1.25,.82,.21)],
  fair=dict(s=(10.4,13.6,20.2,24.6), z=-1.0, hw=2.06, hh=1.25, n=3.2),
  wing=dict(le=12.9, x0=1.975, cr=6.07, ct=1.55, sw=27.4, b=17.05, xk=6.4, tek=.2, z=-1.12, dih=5.1, glove=0, tr=.148, tt=.108, inc=3.2, tw=-1.0),
  wl=dict(h=2.43, r=.75, ang=80, c=.42, sw=34),
  eng=dict(x=5.75, s=11.65, d=2.37, z=1.76, k='a', n=36),
  fin=dict(le=30.35, c=5.95, ct=1.95, sw=39.8, fil=(1.6,.5)),
  hs=dict(le=31.35, x0=.9, c=3.75, ct=1.35, half=6.225, sw=32.3, dih=6, z=.92),
  ng=dict(s=5.07, d=.76), mg=dict(s=17.71, x=3.795, d=1.14, doors=True),
  win=dict(p=.533, z=.56, a=6.55, b=29.0, w=.235, h=.34), doors=[(5.05,.84,1.86,.50),(30.55,.84,1.86,.52)], exits=[(14.43,.54,1.04,.42),(15.29,.54,1.04,.42)],
  cargo=[(8.2,1.82,1.23,-1.02),(23.6,1.82,1.23,-1.02)],
  # window corners measured from a head-on photograph (perspective removed): windscreen (x, z), side panes (s, z)
  cockpit=dict(front=[(.05,.575),(.93,.61),(.825,1.08),(.045,1.045)], s1=[(2.10,.645),(2.66,.505),(2.86,1.07),(2.62,1.075)], s2=[(2.78,.50),(3.36,.50),(3.36,.77),(3.17,1.045),(2.98,1.065)], r=[(.04,)*4, (.09,.03,.03,.03), (.03,.04,.03,.03,.03)], frame='white', wiper=-.012, tint=(.75,1.35,1.35), radome=.98),
  aile=(13.2,16.75), flapEnd=13.1, slats=[(2.75,5.15),(6.5,9.0),(9.0,11.5),(11.5,14.0),(14.0,16.6)], spo=[(3.1,5.9),(7.0,8.5),(8.5,10.0),(10.0,11.5),(11.5,13.0)], ftf=[6.4,9.0,12.0]),
 'B738': dict(L=39.47, Lf=38.02, Hc=3.20, H=12.55, tip=-.60,
  nose=[(.03,-.47,-.73,.12),(.1,-.37,-.83,.24),(.23,-.24,-.95,.39),(.575,.0,-1.2,.66),(1,.19,-1.41,.92),(1.47,.37,-1.58,1.13),(1.8,.69,-1.68,1.25),(2.15,.96,-1.76,1.36),(2.5,1.17,-1.82,1.46),(3.04,1.42,-1.89,1.58),(3.86,1.68,-1.96,1.72),(5.2,1.90,-1.995,1.84),(6.9,2.005,-2.005,1.88)],
  tail=[(26.2,2.005,-2.005,1.88),(27.5,2.005,-1.86,1.87),(29.5,2.0,-1.42,1.78),(31.5,1.96,-.90,1.55),(33.5,1.85,-.34,1.20),(35.5,1.66,.22,.78),(37,1.46,.62,.46),(38.02,1.26,.86,.22)],
  fair=dict(s=(12.0,15.2,21.6,25.2), z=-1.05, hw=1.98, hh=1.08, n=3.0),
  wing=dict(le=15.15, x0=1.88, cr=5.95, ct=1.28, sw=27.6, b=17.16, xk=5.75, tek=-.15, z=-1.22, dih=6.0, glove=.95, tr=.15, tt=.105, inc=2.6, tw=-1.0),
  wl=dict(h=2.47, r=.95, ang=81, c=.36, sw=36),
  eng=dict(x=4.83, s=12.75, d=2.10, z=1.50, k='b', n=24),
  fin=dict(le=31.75, c=5.85, ct=1.95, sw=37.6, fil=(4.0,1.25)),
  hs=dict(le=33.1, x0=.9, c=3.95, ct=1.32, half=7.175, sw=38.2, dih=7, z=1.0),
  ng=dict(s=3.9, d=.69), mg=dict(s=19.6, x=2.86, d=1.13, doors=False),
  win=dict(p=.508, z=.47, a=6.30, b=31.6, miss=(14,16), w=.255, h=.36), doors=[(5.25,.86,1.83,.48),(32.15,.76,1.65,.56)], exits=[(17.0,.51,.97,.36),(17.95,.51,.97,.36)],
  cargo=[(9.3,1.22,.89,-1.05),(26.0,1.22,.84,-1.0)],
  # window corners measured from a side photograph: windscreen (x, z), side panes (s, z)
  cockpit=dict(front=[(.05,.385),(1.13,.34),(1.01,.652),(.05,.69)], s1=[(2.227,.334),(2.69,.211),(2.80,.638),(2.41,.638)], s2=[(2.80,.22),(3.37,.397),(3.345,.68),(2.904,.663)], r=[(.03,)*4, (.03,)*4, (.03,.07,.09,.03)], frame='frame', wiper=.03, tint=(1.7,1.9,1.9), radome=1.3),
  aile=(12.9,16.0), flapEnd=12.7, slats=[(5.7,8.4),(8.4,11.1),(11.1,13.8),(13.8,16.4)], spo=[(2.9,5.3),(6.4,7.9),(7.9,9.4),(9.4,10.9),(10.9,12.4)], ftf=[5.2,8.0,11.2]),
}

# A320neo: same airframe, larger LEAP-1A engines with 18 wide fan blades
SPEC['A20N'] = dict(SPEC['A320'], eng=dict(x=5.75, s=11.35, d=2.53, z=1.76, k='n', n=18))

import fleet; fleet.add_all(SPEC)
import innen

# ---------------------------------------------------------------- materials
MATS = {  # base colour (linear-ish sRGB), metallic, roughness, clearcoat
 'body':((.86,.87,.88),0,.28,.6),'tail':((.62,.02,.05),0,.28,.35),'engine':((.86,.87,.88),0,.28,.6),'winglet':((.62,.02,.05),0,.26,.7),
 'wing':((.50,.53,.56),.0,.42,0),'slat':((.62,.64,.66),.85,.36,0),'lip':((.82,.83,.85),1,.16,0),'metal':((.42,.41,.40),1,.38,0),'hot':((.20,.185,.17),1,.45,0),
 'glass':((.012,.016,.021),0,.05,0),'cabin':((.02,.025,.032),0,.08,0),'seal':((.10,.105,.11),0,.5,0),'frame':((.55,.57,.59),.3,.4,0),'mask':((.012,.013,.015),0,.55,.0),'dark':((.018,.019,.021),0,.8,0),
 'blind':((.70,.71,.70),0,.7,0),'in_wall':((.66,.66,.64),0,.8,0),'in_bin':((.74,.74,.72),0,.7,0),'in_floor':((.055,.065,.085),0,.95,0),'in_seat':((.10,.16,.30),0,.9,0),'in_head':((.62,.63,.65),0,.9,0),
 'in_hold':((.40,.41,.40),0,.7,0),'in_rim':((.30,.31,.32),.3,.5,0),'in_door':((.60,.60,.58),0,.7,0),'in_box':((.72,.74,.77),.2,.5,0),'in_bag1':((.022,.024,.03),0,.7,0),'in_bag2':((.26,.03,.035),0,.6,0),'in_bag3':((.04,.10,.27),0,.6,0),
 'in_deck':((.25,.27,.28),0,.8,0),'in_panel':((.13,.14,.15),0,.75,0),'in_dark':((.02,.021,.023),0,.85,0),'in_screen':((.03,.16,.26),0,.3,0),'in_light':((.75,.76,.74),0,.6,0),'in_fur':((.30,.27,.23),0,.95,0),'in_shirt':((.80,.82,.85),0,.85,0),'in_skin':((.58,.36,.25),0,.7,0),'in_hair':((.045,.03,.02),0,.8,0),
 'liner':((.30,.31,.33),.2,.55,0),'fan':((.085,.09,.10),.9,.30,0),'white':((.85,.85,.85),0,.35,0),'tyre':((.022,.022,.024),0,.82,0),'hub':((.60,.61,.62),.7,.38,0),
 'strut':((.60,.62,.63),.2,.42,0),'chrome':((.88,.88,.9),1,.08,0),'hyd':((.05,.05,.055),0,.5,0),'red':((.7,.01,.01),0,.2,0),'green':((.0,.45,.1),0,.2,0),'lamp':((.95,.95,.92),0,.08,0)}

def srgb(c): return np.where(np.asarray(c) <= .0031308, np.asarray(c)*12.92, 1.055*np.power(np.maximum(c, 1e-6), 1/2.4)-.055)

def material(name, tex=None, nrm=None):
    col, met, rough, coat = MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Metallic'].default_value = met; b.inputs['Roughness'].default_value = rough
    b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .06
    if tex:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = tex; t.extension = 'EXTEND'; nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    if nrm:
        nrm.colorspace_settings.name = 'Non-Color'
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = nrm; t.extension = 'EXTEND'; k = nt.nodes.new('ShaderNodeNormalMap'); k.inputs['Strength'].default_value = .7
        nt.links.new(t.outputs['Color'], k.inputs['Color']); nt.links.new(k.outputs['Normal'], b.inputs['Normal'])
    m.use_backface_culling = False
    return m

class Obj:
    """collects geometry for one exported object"""
    def __init__(s, name, pivot=(0, 0, 0)): s.name, s.pivot, s.v, s.f, s.m, s.uv, s.n, s.flat = name, np.array(pivot, float), [], [], [], [], 0, []
    def add(s, v, f, mat, uv=None, outward=None, flat=False):
        v = np.asarray(v, float); f = [list(q) for q in f]
        if outward is not None:
            for i, q in enumerate(f):
                p = v[q]; nn = np.cross(p[1]-p[0], p[2]-p[0]) if len(q) == 3 else np.cross(p[2]-p[0], p[3]-p[1])
                ref = outward(p.mean(0)) if callable(outward) else np.asarray(outward)
                if nn @ ref > 0: pass
                else: f[i] = q[::-1]
        s.v.append(v); s.f += [[i+s.n for i in q] for q in f]; s.m += [mat]*len(f) if isinstance(mat, str) else list(mat)
        s.uv.append(np.zeros((len(v), 2)) if uv is None else np.asarray(uv, float)); s.flat += [flat]*len(f); s.n += len(v)

def grid(nu, nv, closed=False):
    f = []
    for i in range(nu-1):
        for j in range(nv if closed else nv-1): f.append((i*nv+j, i*nv+(j+1) % nv, (i+1)*nv+(j+1) % nv, (i+1)*nv+j))
    return f

def loft(o, rings, mat, capA=False, capB=False, uv=None, flat=False, matfn=None):
    """closed rings -> skin, consistently oriented outwards (orientation decided by signed volume)"""
    R = np.asarray(rings, float); nu, nv = R.shape[:2]; V = R.reshape(-1, 3); f = grid(nu, nv, True)
    c = V.mean(0); vol = 0
    A, B, C, D = (V[[q[k] for q in f]]-c for k in range(4))
    # compare against local ring centres instead of the global centre (robust for bent lofts)
    rc = R.mean(1); mid = np.array([(rc[i]+rc[i+1])/2 for i in range(nu-1) for _ in range(nv)])
    vol = np.einsum('ij,ij->', np.cross(C-A, D-B), (A+B+C+D)/4+c-mid)
    if vol < 0: f = [q[::-1] for q in f]
    mats = [mat]*len(f) if matfn is None else [matfn(k//nv, k % nv) for k in range(len(f))]
    o.add(V, f, mats, uv, flat=flat)
    for on, i, j in ((capA, 0, 1), (capB, -1, -2)):
        if on: o.add(np.vstack([R[i], R[i].mean(0)]), [(k, (k+1) % nv, nv) for k in range(nv)], mat, outward=rc[i]-rc[j], flat=True)

def tube(o, a, b, r0, mat, r1=None, n=16, cap=True):
    a, b = np.array(a, float), np.array(b, float); d = b-a; d /= np.linalg.norm(d); u = np.cross(d, [0, 0, 1] if abs(d[2]) < .9 else [1, 0, 0]); u /= np.linalg.norm(u); w = np.cross(d, u)
    t = np.linspace(0, 2*math.pi, n, endpoint=False)[:, None]; k = np.cos(t)*u+np.sin(t)*w; loft(o, [a+k*r0, b+k*(r1 or r0)], mat, cap, cap)

def box(o, c, size, mat, rot=None):
    h = np.array(size)/2; v = np.array([[x, y, z] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)])*h
    if rot is not None:
        ax, an = rot; ax = np.array(ax, float); K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]); v = v @ (np.eye(3)+math.sin(an)*K+(1-math.cos(an))*K@K).T
    cc = np.zeros(3); v = v+cc
    f = [(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]; o.add(v+np.array(c), f, mat, outward=lambda p, c=np.array(c): p-c, flat=True)

def lathe(o, prof, c, mat, n=48, axis='s', shape=None, close=False):
    """prof: [(axial, radius)], axis 's' (along the aircraft) or 'x' (wheel axle)"""
    t = np.linspace(0, 2*math.pi, n, endpoint=False); rings = []
    for ax, r in prof:
        a, b = np.sin(t)*r, np.cos(t)*r
        if shape: a, b = shape(a, b, ax)
        rings.append(np.stack([c[0]+a, np.full(n, c[1]+ax), c[2]+b], 1) if axis == 's' else np.stack([np.full(n, c[0]+ax), c[1]+a, c[2]+b], 1))
    if close: rings.append(rings[0])
    loft(o, rings, mat)

# ---------------------------------------------------------------- airframe
class Craft:
    def __init__(c, name, far=False):
        c.far = far; c.holes = []; c.door_h = []; c.cargo_h = []; c.leaf = {}; c.P = P = SPEC[name]; c.name = name; c.objs = []; c.R = P['tail'][0][1]; c.k = c.R/2.05; c.nl = P['nose'][-1][0]
        pts = np.array(P['nose']+P['tail']); s = np.concatenate([[0], pts[:, 0]]); u = np.sqrt(s)
        nn = len(P['nose']); mid = s[nn]  # constant section between nose and tail
        def prof(k, tip):
            y = np.concatenate([[tip], pts[:, k]]); a = PchipInterpolator(u[:nn+1], y[:nn+1]); b = CubicSpline(s[nn+1:], y[nn+1:], bc_type=((1, 0), (2, 0)))
            return lambda q: np.where(q <= mid, a(np.sqrt(np.clip(q, 0, mid))), np.where(q >= s[nn+1], b(np.clip(q, s[nn+1], P['Lf'])), y[nn]))
        c.top, c.bot, c.hw = prof(1, P['tip']), prof(2, P['tip']), prof(3, 0)
        F = P['fair']; ang = np.linspace(0, math.pi, 721); dx, dz = np.sin(ang), np.cos(ang); lo, hi = np.zeros(721), np.full(721, 3*c.R)
        for _ in range(40):
            m = (lo+hi)/2; ins = np.abs(m*dx/F['hw'])**F['n']+np.abs((m*dz-F['z'])/F['hh'])**F['n'] < 1; lo = np.where(ins, m, lo); hi = np.where(ins, hi, m)
        c.fr = lambda a: np.interp(np.abs(a), ang, lo)
    def o(c, name, pivot=(0, 0, 0)): x = Obj(name, pivot); c.objs.append(x); return x
    def fus(c, s, th, off=0.):
        """fuselage surface; th from the crown, positive to the right"""
        s, th = np.broadcast_arrays(np.asarray(s, float), np.asarray(th, float)); T, B, W = c.top(s), c.bot(s), c.hw(s); cy = (T+B)/2
        x, z = W*np.sin(th), cy+(T-B)/2*np.cos(th); F = c.P['fair']; e = smooth(F['s'][0], F['s'][1], s)*(1-smooth(F['s'][2], F['s'][3], s))
        r = np.hypot(x, z)+1e-9; a = np.arctan2(np.abs(x), z); g = c.fr(a)-r; k = .05; add = e*np.where(np.cos(a) < .25, np.where(g > -.3, k*np.logaddexp(0, g/k), 0), 0)
        q = 1+(add+off)/r if np.any(e) else 1+off/r; nx, nz = np.sin(th)*(T-B)/2, np.cos(th)*W; nl = np.hypot(nx, nz)+1e-9
        x, z = x*(1+add/r)+off*nx/nl, z*(1+add/r)+off*nz/nl
        return np.stack([x, s, z+c.P['Hc']], -1)
    def th_at(c, s, z):  # angle on the right side at height z (relative to the centre line)
        T, B = c.top(s), c.bot(s); return np.arccos(np.clip((z-(T+B)/2)/((T-B)/2), -1, 1))
    def s_front(c, x, z):  # projection of a front-view point onto the nose
        x, z = np.asarray(x, float), np.asarray(z, float); a, b = np.zeros_like(x), np.full_like(x, 7.)
        for _ in range(40):
            m = (a+b)/2; T, B, W = c.top(m), c.bot(m), c.hw(m)+1e-9; out = (x/W)**2+((z-(T+B)/2)/((T-B)/2+1e-9))**2 > 1; a = np.where(out, m, a); b = np.where(out, b, m)
        return (a+b)/2

    def patch(c, o, outline, mapf, mat, off, rings=3, tile=None):
        """convex outline (2D) -> disc mapped onto the surface"""
        Q = np.asarray(outline); m = Q.mean(0); n = len(Q); T = np.linspace(1, 0, rings+1)[:-1]
        P2 = np.vstack([m+(Q-m)*t for t in T]+[m[None]]); V = mapf(P2, off); uv = None
        if tile: a, b = Q.min(0), Q.max(0); uv = np.array(tile[:2])+(P2-a)/(b-a)*np.array(tile[2:])  # tile of the pane atlas: u0, v0, width, height
        f = grid(rings, n, True)+[((rings-1)*n+i, (rings-1)*n+(i+1) % n, len(V)-1) for i in range(n)]
        o.add(V, f, mat, uv, outward=lambda p: np.array([p[0], (p[1]-6)*.6 if p[1] < 5 else 0, p[2]-c.P['Hc']]))
    def band(c, o, a, b, mapf, mat, off):
        n = len(a); o.add(np.vstack([mapf(np.asarray(a), off), mapf(np.asarray(b), off)]), [(i, (i+1) % n, n+(i+1) % n, n+i) for i in range(n)], mat, outward=lambda p: np.array([p[0], (p[1]-6)*.6 if p[1] < 5 else 0, p[2]-c.P['Hc']]))
    def openings(c):
        """doors that open in the game: first and last on the left, last on the right (catering), all cargo doors"""
        P = c.P; D = [i for i, d in enumerate(P['doors']) if d[3] < 1]; n = len(D)-1; stairs = c.name[:3] == 'CRJ'
        for sg, i, nm in [(-1, D[0], 'tuerL1')]+[(-1, D[n], 'tuerL2'), (1, D[n], 'tuerR2')]*(n > 0):
            s, w, h, z = P['doors'][i]; q = innen.dense(innen.rrect(s, z, w, h, .13)); H = np.stack([q[:, 0], sg*c.th_at(q[:, 0], q[:, 1])], 1); c.door_h.append(H)
            p = c.fus(s, sg*float(c.th_at(s, z-h/2 if stairs else z))); o = c.o(nm, tuple(p)); o.extra = ('treppe' if stairs else 'schieben', sg, w, math.degrees(math.asin(min(1, (p[2]-.12)/h)))+90 if stairs else 0); c.leaf[(sg, i)] = (o, H)
        for j, d in enumerate(P['cargo']):
            s, w, h, z = d; q = innen.dense(innen.rrect(s, z, w, h, .10)); H = np.stack([q[:, 0], c.th_at(q[:, 0], q[:, 1])], 1); c.cargo_h.append(H); p = c.fus(s, float(c.th_at(s, z+h/2)))
            o = c.o('tor%d' % (j+1), tuple(p)); innen.door(c, o, H, [], .10, 'in_hold'); o.extra = ('klappe', 1, w, -78. if c.name[:3] == 'B73' else 118.)
    def interior(c, o):
        P = c.P; K = P['cockpit']; nc = len(c.holes)-2*c.np_; cab, pan = c.holes[:nc], c.holes[nc:]; i = c.o('innen'); s_end = max(h[:, 0].max() for h in pan)
        sb, zf = innen.deck(c, i, box, tube, c.wsc, s_end, P['cockpit'].get('yoke', c.name[0] == 'B' and c.name[:3] != 'BCS' or c.name[0] in 'EC')); end = innen.cabin(c, i, box, sb+.05)
        lo = min(r['z'] for r in (P['win'].get('rows') or [P['win']]))-1.0; s0 = min(h[:, 0].min() for h in pan)-.05
        for a, b, H, z, mat, d, k in ((s0, sb, pan, zf-.02, 'in_deck', .055, 9), (sb+.05, end, cab+c.door_h, lo, 'in_wall', .085, 26)):
            m = (a+b)/2; tm = float(c.th_at(m, z-(.18 if mat == 'in_wall' else 0))); V, f, uv, N = innen.skin(c, np.linspace(a, b, k), np.linspace(-tm, tm, 29), H, -d, True); g = c.o('wand'+mat[3:]); g.add(V, f, mat); g.nrm = N
            for h in H: innen.tunnel(c, i, h, d, 'in_dark' if H is pan else 'in_bin')
        innen.wall(c, i, end, 'in_wall', .11, lo)
        for (sg, k), (_, H) in c.leaf.items(): innen.sill(c, i, H, P['doors'][k], sg, box)
        for j, d in enumerate(P['cargo']): innen.hold(c, i, d, box, P['cargo'][0][1] > 2.2, 7+j)
    def ring(c, o, inner, outer, mapf, mat, off):
        n = len(inner); V = np.vstack([mapf(np.asarray(inner), off*.4), mapf(np.asarray(outer), 0.001), mapf((np.asarray(inner)+outer)/2, off)])
        f = [(i, (i+1) % n, 2*n+(i+1) % n, 2*n+i) for i in range(n)]+[(2*n+i, 2*n+(i+1) % n, n+(i+1) % n, n+i) for i in range(n)]
        o.add(V, f, mat, outward=lambda p: np.array([p[0], (p[1]-6)*.6 if p[1] < 5 else 0, p[2]-c.P['Hc']]))

    def fuselage(c):
        P = c.P; o = c.o('body'); Lf = P['Lf']; F = P['fair']['s']
        S = np.unique(np.concatenate([np.linspace(0, 1, 26)**2*2.8, np.linspace(1.15, 3.6, 62), np.linspace(2.8, c.nl, 26), np.linspace(c.nl, F[0], 5), np.linspace(F[0], F[1], 12), np.linspace(F[1], F[2], 8), np.linspace(F[2], F[3], 14), np.linspace(F[3], Lf, 28)])); S[0] = 0
        n = 80; th = np.linspace(-math.pi, math.pi, n+1); th_ = th
        # APU exhaust
        e = c.fus(np.full(33, Lf), np.linspace(0, 2*math.pi, 33))[:-1]; m = e.mean(0); loft(o, [e, m+(e-m)*.86+[0, .05, 0], m+(e-m)*.8+[0, -.5, 0]], 'metal', False, True)
        c.S_, c.A_ = S, th_; far_ = c.far or c.openings(); c.windows(o); V, f, uv, N = innen.skin(c, S, th_, c.holes+c.door_h+c.cargo_h); k = c.o('haut'); k.add(V, f, 'body', uv); k.nrm = N
        if not c.far: c.interior(o)
        # aerials, probes, beacons, drains
        def blade(s, top, h=.34, l=.34):
            z = P['Hc']+(c.top(s) if top else c.fus(s, math.pi)[2]-P['Hc']); d = 1 if top else -1; t = np.linspace(0, 2*math.pi, 12, endpoint=False)
            loft(o, [np.stack([np.sin(t)*.028*(1-.5*k), s+k*.16+np.cos(t)*l/2*(1-.35*k), np.full(12, z-d*.03+d*h*k)], 1) for k in (0, .5, 1)], 'white', False, True)
        fr_ = P['L']/37.57
        for s, t in ((8.6, 1), (13.4, 1), (9.7, 0), (25.4, 0)): blade(s*fr_, t)
        s0 = np.linspace(19.2*fr_, 19.2*fr_+2.4*c.k, 14); t = np.linspace(-1, 1, 11)  # satcom / wifi fairing on the crown
        R = [[(x*.42*math.sin(math.pi*min(1, (i+.02)/13)**.8)**.6, s, float(P['Hc']+c.top(s))-.10+(.27*(1-abs(x)**2.6))*math.sin(math.pi*min(.999, (i+.05)/13.1)**.75)**.6) for x in t] for i, s in enumerate(s0)]
        o.add(np.array(R).reshape(-1, 3), grid(14, 11), 'body', np.full((154, 2), (.45, .5)), outward=(0, 0, 1)) if c.R > 1.4 else None
        for x in (-1, 1):
            for s, z in ((2.15, -.35), (2.35, -.62), (3.1, -.45)):
                z += min(0, P['tip']+.5)*.8
                p = c.fus(s, x*c.th_at(s, z)); q = p+[x*.12, 0, 0]; tube(o, p, q, .018, 'metal', n=8); tube(o, q+[0, .05, 0], q+[0, -.2, 0], .014, 'metal', .009, n=8)
        for z, s in ((c.top(15.5*fr_)+.02, 15.5*fr_), (c.fus(16.5*fr_, math.pi)[2]-P['Hc']-.02, 16.5*fr_)):
            d = 1 if z > 0 else -1; lathe_v(o, [(0, .10), (.06, .095), (.11, .06), (.125, .004)], (0, s, P['Hc']+float(z)-.02*d), 'red', d)

    def windows(c, o):
        P = c.P; W = P['win']; t = np.linspace(0, 2*math.pi, 16, endpoint=False); se = lambda w, h, n=3.4: np.stack([np.sign(np.cos(t))*np.abs(np.cos(t))**(2/n)*w/2, np.sign(np.sin(t))*np.abs(np.sin(t))**(2/n)*h/2], 1)
        ss, allw = [], []
        for W_ in W.get('rows') or [W]:
            skip = [(d[0], d[1]/2+.19) for d in P['doors'] if abs(d[3]-W_['z']) < 1]; n = int((W_['b']-W_['a'])/W['p'])+1
            ss += [(W_['a']+i*W['p'], W_['z']) for i in range(n) if i not in W.get('miss', ()) and all(abs(W_['a']+i*W['p']-a) > b for a, b in skip)]
        allw = [(s, z, W['w'], W['h']) for s, z in ss]+[(d[0], d[3]+.36, .15, .22) for d in P['doors']]
        for sg in (-1, 1):
            m = lambda q, off, sg=sg: c.fus(q[:, 0], sg*(c.th_at(q[:, 0], q[:, 1])), off)
            rnd_ = np.random.default_rng(11 if sg > 0 else 5)
            o_ = o
            for i, (s, z, w, h) in enumerate(allw):
                lf = None if c.far else c.leaf.get((sg, i-len(ss))) if i >= len(ss) else None; o = lf[0] if lf else o_
                k = 0 if i >= len(ss) else rnd_.choice(6, p=[.40, .20, .13, .11, .06, .10])  # open, open with seat, blinds pulled by different amounts
                a = se(w, h)+[s, z]; b = se(w+.018, h+.018)+[s, z]; h_ = np.stack([a[:, 0], sg*c.th_at(a[:, 0], a[:, 1])], 1)
                if lf:
                    innen.door(c, o, lf[1], [h_], .11, 'in_door'); d_ = P['doors'][i-len(ss)]; g_ = lambda e, u: tuple(c.fus(d_[0]+e, sg*float(c.th_at(d_[0]+e, d_[3]+u)), -.17))
                    if c.name[:3] == 'CRJ': [box(o, g_(0, u), (.16, d_[1]*.72, .03), 'in_rim') for u in np.arange(-d_[2]/2+.22, d_[2]/2-.1, .24)]
                    else: box(o, g_(0, -d_[2]/2+.22), (.12, d_[1]*.80, .30), 'in_bin'); box(o, g_(.12, .02), (.06, .26, .05), 'in_rim')
                c.patch(o, a, m, 'cabin', .003 if c.far else -.012, 1)
                if not c.far:
                    if not lf: c.holes.append(h_)
                    if k > 1: zt = z+h/2; fr_ = (0, 0, .30, .55, .80, 1.)[k]; c.patch(o, np.stack([a[:, 0], np.maximum(a[:, 1], zt-fr_*h)], 1), m, 'blind', -.035, 1)
                c.ring(o, a, b, m, 'seal', .005); c.ring(o, b, se(w+.062, h+.062)+[s, z], m, 'frame', .008)
            o = o_
        # flight deck glazing: front panes are drawn in the front view, side panes in the side view
        K = P['cockpit']
        def rnd(poly, rs, k=5, sub=5):
            poly = np.array(poly, float); out = []
            for i in range(len(poly)):
                p, a, b = poly[i], poly[i-1], poly[(i+1) % len(poly)]; r = rs[i]; r2 = rs[(i+1) % len(poly)]; A = p+(a-p)/np.linalg.norm(a-p)*r; B = p+(b-p)/np.linalg.norm(b-p)*r
                out += [(1-q)**2*A+2*q*(1-q)*p+q*q*B for q in np.linspace(0, 1, k)]
                C = b+(p-b)/np.linalg.norm(p-b)*r2; out += [B+(C-B)*q for q in np.linspace(0, 1, sub+2)[1:-1]]
            return np.array(out)
        def grow(q, d):
            a = np.roll(q, 1, 0); b = np.roll(q, -1, 0); t_ = b-a; nrm = np.stack([t_[:, 1], -t_[:, 0]], 1); nrm /= np.linalg.norm(nrm, axis=1)[:, None]; 
            if ((q-q.mean(0))*nrm).sum() < 0: nrm = -nrm
            return q+nrm*d
        fr, s1, s2 = K['front'], K['s1'], K['s2']
        if 'fs' in K:  # windscreen edge taken from the side view
            a = K['fs']; xo = [float(c.fus(a[i], c.th_at(a[i], a[i+1]))[0]) for i in (0, 2)]; fr = [(.05, K['fi'][0]), (xo[0], a[1]), (xo[1], a[3]), (.05, K['fi'][1])]
        if 'rel' in K:  # family template: place the side panes behind the windscreen edge, sheared to its rake
            z0, hh = K['rel']; sb, st = (float(c.s_front(*fr[i])) for i in (1, 2)); pl = lambda Q: [(sb+d+f*(st-sb-K.get('shear', .59))*max(0, 1-d/1.3), z0+f*hh) for d, f in Q]
            s1, s2 = pl(s1), s2 and pl(s2)
        fr = [tuple(p) for p in fr]; fr[0] = (fr[0][0], max(fr[0][1], fr[1][1]+.012*c.k))  # the lower edge must never drop towards the middle
        for _ in range(8):  # ... and must not run out into a point on the nose: limit its sweep
            if math.atan2(float(c.s_front(*fr[1]))-float(c.s_front(*fr[0])), fr[1][0]-fr[0][0]) < math.radians(29): break
            fr[0] = (fr[0][0], fr[0][1]+.01*c.k)
        c.wsc = fr; c.np_ = 2+(s2 is not None)
        for sg in (-1, 1):
            def mf(q, off, sg=sg):
                x = np.maximum(q[:, 0], 0.); s = c.s_front(x, q[:, 1]); T, B, Wd = c.top(s), c.bot(s), c.hw(s); th = np.arctan2(x/Wd, (q[:, 1]-(T+B)/2)/((T-B)/2)); return c.fus(s, sg*th, off)
            ms = lambda q, off, sg=sg: c.fus(q[:, 0], sg*c.th_at(q[:, 0], q[:, 1]), off)
            for k, (poly, mp) in enumerate(((fr, mf), (s1, ms), (s2, ms))):
                if poly is None: continue
                q = rnd(poly, K['r'][k]); e1, e2 = grow(q, .020), grow(q, .048)
                if K.get('mask'):
                    if c.far: c.patch(o, grow(q, K['mask']), mp, 'mask', .010, 7)
                    else: G_ = [grow(q, K['mask']*u) for u in (.02, .35, .7, 1.)]; [c.band(o, x_, y_, mp, 'mask', .010) for x_, y_ in zip(G_, G_[1:])]
                if not c.far: v_ = mp(q, 0.); sq = c.s_front(np.maximum(q[:, 0], 0.), q[:, 1]) if k == 0 else q[:, 0]; Tq, Bq, Wq = c.top(sq), c.bot(sq), c.hw(sq); c.holes.append(np.stack([sq, sg*(np.arctan2(np.maximum(q[:, 0], 0.)/Wq, (q[:, 1]-(Tq+Bq)/2)/((Tq-Bq)/2)) if k == 0 else c.th_at(sq, q[:, 1]))], 1)); c.panes_n = len(c.holes)
                c.patch(o, q, mp, 'glass', (.020 if K.get('mask') else .007) if c.far else -.004, 5); c.ring(o, q, e1, mp, 'seal', .024 if K.get('mask') else .011); c.ring(o, e1, e2, mp, K['frame'], .026 if K.get('mask') else .012 if K['frame'] == 'frame' else .008)
                for t_ in range(0, len(e1), 3):  # retaining screws
                    v = mp((e1[t_:t_+1]+e2[t_:t_+1])/2, .0125)[0]; n_ = mp((e1[t_:t_+1]+e2[t_:t_+1])/2, .0165)[0]; tube(o, v, n_, .006, 'seal', n=6)
            # wiper parked along the lower edge, following the glass
            t_ = np.linspace(.17, .78, 9); xz = np.stack([lerp(fr[0][0], fr[1][0], t_), lerp(fr[0][1], fr[1][1], t_)+.055*c.k+.08*t_], 1); w_ = mf(xz, .022)
            for a, b in zip(w_[:-1], w_[1:]): tube(o, a, b, .008, 'dark', n=6)
            arm = mf(np.array([[lerp(fr[0][0], fr[1][0], q), lerp(fr[0][1], fr[1][1], q)+dz] for q, dz in ((.10, -.045), (.40, K['wiper']+.012+(.04 if K['wiper'] > 0 else 0)))]), .032); tube(o, arm[0], arm[1], .011, 'dark', n=6)

    # ------------------------------------------------ wing
    def wingdef(c):
        W = c.P['wing']; tl = math.tan(W['sw']*D2R)
        c.sp = max(11.6 if c.name in ('A320', 'A20N', 'B738') else 0, W['cr']+3.2, (W['b']-W['x0'])*tl+W['ct']+2.1); ex_ = P_['x'] if (P_ := c.P['eng']).get('x') else W['xk']
        c.le = lambda x: W['le']+(np.asarray(x, float)-W['x0'])*tl-W['glove']*np.clip((ex_-.7-np.asarray(x, float))/(ex_-.7-W['x0']), 0, 1.15)**1.25
        te0 = W['le']+W['cr']; tek = te0+W['tek']; teT = W['le']+(W['b']-W['x0'])*tl+W['ct']
        c.te = lambda x: np.where(np.asarray(x) < W['xk'], lerp(te0, tek, (np.asarray(x, float)-W['x0'])/(W['xk']-W['x0'])), lerp(tek, teT, (np.asarray(x, float)-W['xk'])/(W['b']-W['xk'])))
        c.wz = lambda x: c.P['Hc']+W['z']+(np.asarray(x, float)-W['x0'])*math.tan(W['dih']*D2R)+.35*np.clip((np.asarray(x, float)-W['x0'])/(W['b']-W['x0']), 0, 1)**2
        c.tc = lambda x: np.interp(x, [W['x0'], W['xk'], W['b']], [W['tr'], .118, W['tt']]); c.tw = lambda x: np.interp(x, [W['x0'], W['xk'], W['b']], [W['inc'], 1.2, W['tw']])*D2R
    @staticmethod
    def foil(u, t, up, cam=.018):
        yt = 5*t*(.2969*np.sqrt(u)-.1260*u-.3516*u**2+.2843*u**3-.1036*u**4); aft = np.clip((u-.55)/.45, 0, 1)
        return cam*4*u*(1-u)*.6+.012*np.sin(math.pi*aft)*(t/.12)+(yt if up else -yt)
    def wp(c, x, u, up):  # point on the wing surface
        ch = c.te(x)-c.le(x); y = c.foil(np.asarray(u, float), c.tc(x), up)*ch; d = (np.asarray(u)-.35)*ch; a = c.tw(x)
        return np.stack(np.broadcast_arrays(x, c.le(x)+.35*ch+d*np.cos(a)+y*np.sin(a), c.wz(x)+y*np.cos(a)-d*np.sin(a)), -1)
    def wuv(c, p, up):  # planar map: upper skin in the lower half of the image, lower skin in the upper half
        W = c.P['wing']; s0 = W['le']-1.4-W['glove']*0; sp = c.sp; return np.stack([np.abs(p[..., 0])/(W['b']*1.032), ((p[..., 1]-s0)/sp)*.5+(0 if up else .5)], -1)
    def wing(c):
        c.wingdef(); P = c.P; W = P['wing']; CUT = .735; o = c.o('wings'); ne = 15
        ua = lambda e: (1-np.cos(np.linspace(0, math.pi, ne)))/2*e
        def seg(o, xs, u1, mir, u0=0.):
            rr, uv, mt = [], [], []
            for x in xs:
                u = u0+ua(1)*(u1-u0) if u0 == 0 else np.linspace(u0, u1, ne); a, b = c.wp(x, u[::-1], True), c.wp(x, u[1:], False)
                if u0 > 0:  # flap: rounded nose slightly below the skin
                    f = np.clip((u-u0)/.06, 0, 1)**.5; A, B = c.wp(x, u, True), c.wp(x, u, False); M = (A+B)/2; A = M+(A-M)*f[:, None]; B = M+(B-M)*f[:, None]; a, b = A[::-1], B[1:]
                p = np.vstack([a, b]); uv.append(np.vstack([c.wuv(a, True), c.wuv(b, False)])); p = p*[mir, 1, 1]; rr.append(p)
            slat = lambda i, j: 'slat' if u0 == 0 and xs[0] > W['x0']+.5 and (j in (ne-2, ne-3, ne-4, ne-5) or j in (ne-1,)) else 'wing'
            loft(o, rr, 'wing', True, True, np.vstack(uv), matfn=slat)
        fe = P['flapEnd']; k = W['xk']
        for mir in (-1, 1):
            seg(o, [.3, 1.2, W['x0'], W['x0']+.25], .995, mir)
            seg(o, list(np.linspace(W['x0']+.25, k-.05, 7)), CUT, mir); seg(o, [k-.05, k+.05], .995, mir); seg(o, list(np.linspace(k+.05, fe, 8)), CUT, mir)
            seg(o, list(np.linspace(fe, W['b'], 7)), .995, mir)
            for nm, a, b in (('flapIn', W['x0']+.28, k-.07), ('flapOut', k+.07, fe-.02)):
                A, B = c.wp(a, CUT+.01, False)*[mir, 1, 1], c.wp(b, CUT+.01, False)*[mir, 1, 1]; f = c.o(nm+('L' if mir < 0 else 'R'), A); f.axis = (B-A)*mir; seg(f, list(np.linspace(a, b, 6)), .998, mir, CUT+.008)
            # spoilers: thin plates on the upper skin, hinged at their front edge
            for i, (a, b) in enumerate(P['spo']):
                h0, h1 = c.wp(a, .585, True)*[mir, 1, 1], c.wp(b, .585, True)*[mir, 1, 1]; f = c.o(f'spoiler{i+1}'+('L' if mir < 0 else 'R'), h0); f.axis = (h1-h0)*mir
                us = np.linspace(.585, CUT+.03, 6); G = np.array([[c.wp(x, u, True)*[mir, 1, 1] for u in us] for x in np.linspace(a+.015, b-.015, 4)]); uv = c.wuv(G, True).reshape(-1, 2); up = G+[0, 0, .012]
                f.add(up.reshape(-1, 3), grid(4, 6), 'wing', uv, outward=(0, 0, 1)); f.add((G-[0, 0, .012]).reshape(-1, 3), grid(4, 6), 'wing', uv, outward=(0, 0, -1))
                E = [(i_, 5) for i_ in range(4)]; e = np.array([up[i_] for i_ in E]+[G[i_]-[0, 0, .012] for i_ in E]); f.add(e, [(q, q+1, q+5, q+4) for q in range(3)], 'wing', outward=(0, 1, 0))
            c.wingtip(o, mir)
            # flap track fairings
            for x in P['ftf']:
                ch = float(c.te(x)-c.le(x)); s1 = float(c.te(x))+.55; s0 = s1-max(2.7, ch*.72); rr = []; t = np.linspace(0, 2*math.pi, 18, endpoint=False)
                for q in np.linspace(0, 1, 16):
                    s = lerp(s0, s1, q); r = (math.sin(math.pi*q**.72)**.62) if 0 < q < 1 else .02; u = np.clip((s-float(c.le(x)))/ch, 0, 1); z = float(c.wp(x, u, False)[2])-.02-.20*c.k*r-.1*max(0, q-.75)
                    rr.append(np.stack([mir*x+np.sin(t)*.165*c.k*r, np.full(18, s), z+np.cos(t)*.30*c.k*r], 1))
                loft(o, rr, 'wing', True, True, np.full((16*18, 2), (.01, .02)))
            # static wicks, navigation light, landing light
            for x in np.linspace(P['aile'][0], W['b']-.2, 6): p = c.wp(x, 1., True)*[mir, 1, 1]; tube(o, p, p+[0, .17, 0], .006, 'dark', n=5)
    def wingtip(c, o, mir):
        P = c.P; W, K = P['wing'], P['wl']; b = W['b']; ne = 15; u = (1-np.cos(np.linspace(0, math.pi, ne)))/2*.995; ct = W['ct']; le = float(c.le(b)); A = K['ang']*D2R; r = K['r']; H = K['h']; arc = r*A; ln = (H-r*(1-math.cos(A)))/math.sin(A)
        wd = math.atan(math.tan(W['dih']*D2R)+.7/(W['b']-W['x0'])); rr, tot = [], arc+ln; N = 20; base = c.wp(b, np.array([.35]), True)[0]; zc = float(c.wz(b))
        for i in range(N+1):
            q = tot*i/N
            if q < arc: ph = q/r; dx, dz = r*math.sin(ph), r*(1-math.cos(ph))
            else: ph = A; dx, dz = r*math.sin(A)+(q-arc)*math.cos(A), r*(1-math.cos(A))+(q-arc)*math.sin(A)
            f = q/tot; ch = ct*lerp(1, K['c'], f**.85); l = le+q*lerp(math.tan(W['sw']*D2R), math.tan(K['sw']*D2R), min(1, q/arc))
            if f > .93: k = (f-.93)/.07; l += ch*.45*k*k; ch *= 1-.5*k*k
            t = lerp(W['tt'], .08, f); a = c.foil(u[::-1], t, True, .01)*ch; d = c.foil(u[1:], t, False, .01)*ch; h = np.concatenate([a, d]); s = l+np.concatenate([u[::-1], u[1:]])*ch; tw = (np.concatenate([u[::-1], u[1:]])-.35)*ch*W['tw']*D2R*(1-min(1, f*3))
            rr.append(np.stack([mir*(b+dx-np.sin(ph)*h), s, zc+dz+np.cos(ph)*h-tw], 1))
        sw = int(N*arc*.55/tot)+1; loft(o, rr[:sw+1], 'wing', uv=np.full(((sw+1)*rr[0].shape[0], 2), (.01, .02))); loft(o, rr[sw:], 'wing' if K.get('grey') else 'winglet', False, True, np.full(((N+1-sw)*rr[0].shape[0], 2), (.01, .02)))
        if K.get('fence'):  # A380 wing tip fence
            up, dn = K['fence']; e = rr[-1]; X, sl, ch, zz = e[:, 0].mean(), e[:, 1].min(), np.ptp(e[:, 1]), e[:, 2].mean(); F_ = []
            for f in (-1, -.5, 0, .5, 1): h = f*(up if f > 0 else dn); k_ = 1-.62*abs(f); F_.append(np.stack([X+np.sin(np.linspace(0, 2*math.pi, 16, endpoint=False))*.05*k_, sl+ch*(.5+.5*np.cos(np.linspace(0, 2*math.pi, 16, endpoint=False))*k_+.42*abs(f)), np.full(16, zz+h)], 1))
            loft(o, F_, 'winglet', True, True)
        p = rr[2][ne-1]; tube(o, p+[0, -.03, 0], p+[mir*.03, .34, .0], .045, 'red' if mir < 0 else 'green', .03, n=10)

    # ------------------------------------------------ engines
    def engine(c, mir, pos=None, idx=''):
        E = dict(c.P['eng'], **(pos or {})); o = c.o('engine'+('L' if mir < 0 else 'R')+idx); long = E['k'] == 'long'; D0 = {'a': 2.37, 'long': 2.37, 'n': 2.53, 'b': 2.10}[E['k']]; kk = E['d']/D0; r = D0/2; X, S, Z = mir*E['x'], E['s'], E['z']; b = E['k'] == 'b'; wide_ = E['k'] in 'bn'; C = (X, S, Z)
        def shp(x, z, ax):
            if not b: return x, z
            k = 1-smooth(1.2, 3.1, ax); lo = z < 0; z2 = np.where(lo, z*(1-.15*k), z); rr = np.hypot(x, z)+1e-9; bulge = np.where(lo, np.abs(np.sin(2*np.arctan2(x, -z)))*.055*k, 0); return x*(1+bulge+.02*k), z2*(1+bulge*.6)
        LN = 4.35 if long else 3.35 if wide_ else 3.05; q = lambda pr: [(a, k*r) for a, k in pr]
        lip = q([(.16, .925), (.09, .895), (.035, .862), (0, .825), (.02, .79), (.07, .765), (.14, .752)]); lathe(o, lip, C, 'lip', 72, shape=shp)
        cowl = q([(.16, .925), (.32, .958), (.55, .985), (.9, 1.), (1.4, 1.), (1.9, .982), (2.3, .95), (2.65, .905), (LN, .80)] if not long else [(.16, .925), (.32, .958), (.55, .985), (.9, 1.), (1.4, 1.), (2.0, .985), (2.7, .945), (3.4, .87), (LN, .72)]); lathe(o, cowl, C, 'engine', 72, shape=shp)
        y_ = .72 if long else .80; lathe(o, q([(LN, y_), (LN-.015, y_-.015), (LN-.5, y_), (LN-1., y_)]), C, 'metal', 72, shape=shp)
        FS = .92; lathe(o, q([(.14, .752), (.3, .742), (.6, .755), (FS-.08, .765)]), C, 'liner', 72, shape=shp); lathe(o, q([(FS-.08, .765), (FS+.45, .765)]), C, 'dark', 72, shape=shp)
        # fan: twisted blades, hub, spinner with its spiral mark, stator disc behind
        R0, R1 = .24*r, .745*r; n = E['n']; V, F = [], []; wide = 1.25 if b else 1.75 if wide_ else .92
        for i in range(n):
            a0 = 2*math.pi*i/n; base = len(V)
            for j, f in enumerate(np.linspace(0, 1, 8)):
                rad = lerp(R0, R1, f); st = lerp(20, 62, f**.9)*D2R; cw = lerp(.17, .235, math.sin(f*2.2)/.81 if b else f)*wide*(1.25 if b else 1)
                for g_ in (-.5, 0, .5):
                    tang = g_*cw*math.sin(st)+.02*(1-4*g_*g_); axl = g_*cw*math.cos(st)-(.05*math.sin(f*math.pi) if b else 0); an = a0+tang/rad; V.append((X+math.sin(an)*rad, S+FS+axl, Z+math.cos(an)*rad*1.))
            F += [(base+3*j+k, base+3*j+k+1, base+3*j+k+4, base+3*j+k+3) for j in range(7) for k in range(2)]
        o.add(np.array(V), F, 'fan', outward=(0, -1, 0)); lathe(o, [(FS+.32, .76*r), (FS+.33, .02)], C, 'dark', 48)
        sp = [(FS-.50, .004), (FS-.485, .035), (FS-.42, .09), (FS-.28, .165), (FS-.1, .235), (FS+.03, .265), (FS+.3, .27)] if b else [(FS-.52, .004), (FS-.50, .03), (FS-.36, .10), (FS-.18, .19), (FS-.03, .262), (FS+.08, .28), (FS+.3, .28)]; lathe(o, sp, C, 'hyd', 40)
        ax, rd = np.array([p[0] for p in sp]), np.array([p[1] for p in sp]); t = np.linspace(0, 1, 40); an = t*2*math.pi*1.05; rad = lerp(.05, .20, t); w = .011+.02*np.sin(math.pi*t)**.5; V = []
        for a, rr, ww in zip(an, rad, w):
            for k in (-1, 1): rk = rr+k*ww; V.append((X+math.sin(a)*(rk+.003), S+np.interp(rk, rd[:-1], ax[:-1])-.006, Z+math.cos(a)*(rk+.003)))
        o.add(np.array(V), grid(40, 2), 'white', outward=(0, -1, 0))
        # core: cowl, hot nozzle, plug
        if long:  # mixed exhaust: only the plug is visible inside the common nozzle
            lathe(o, q([(LN-.95, .40), (LN-.5, .42), (LN-.1, .30), (LN+.25, .12), (LN+.38, .005)]), C, 'hot', 40); lathe(o, q([(LN-.9, .74), (LN-.89, .01)]), C, 'dark', 48)
        else:
            lathe(o, q([(LN-1., .62), (LN-.4, .635), (LN, .60), (LN+.35, .535), (LN+.62, .475)]), C, 'metal', 56); lathe(o, q([(LN+.62, .475), (LN+.8, .43), (LN+.95, .395), (LN+.94, .38), (LN+.4, .40)]), C, 'hot', 56)
            lathe(o, q([(LN+.35, .27), (LN+.75, .275), (LN+1.0, .22), (LN+1.25, .12), (LN+1.4, .055), (LN+1.43, .005)]), C, 'hot', 40); lathe(o, q([(LN+.42, .42), (LN+.43, .01)]), C, 'dark', 32)
            lathe(o, q([(LN-.95, .80), (LN-.94, .60)]), C, 'dark', 48)
        # cowl split lines, latches, strakes
        pr = np.array(cowl); sr = lambda s, a, off=.0: (lambda R_: (lambda x, z: np.array([X+x, S+s, Z+z]))(*[float(v) for v in shp(np.array(math.sin(a)*R_), np.array(math.cos(a)*R_), s)]))(np.interp(s, pr[:, 0], pr[:, 1])+off)
        for s, w in ((.56, .010), (1.55, .012), (2.62, .012)):
            an = np.linspace(0, 2*math.pi, 73); V = [sr(s+d, a, .007) for a in an for d in (-w, w)]; o.add(np.array(V), grid(73, 2), 'seal', outward=lambda p: p-np.array([X, p[1], Z]))
        for a0 in (.16, -.16, math.pi):
            ss = np.linspace(.56, LN-.03, 18); V = [sr(s, a0+d/r, .007) for s in ss for d in (-.008, .008)]; o.add(np.array(V), grid(18, 2), 'seal', outward=lambda p: p-np.array([X, p[1], Z]))
        a = -mir*55*D2R; V = []
        for f in np.linspace(0, 1, 9): V += [sr(.75+f*1.05, a, -.01), sr(.75+f*1.05, a, .26*math.sin(math.pi*min(1, f*.62+.0))**.9)]
        o.add(np.array(V), grid(9, 2), 'engine', outward=(0, 0, 1))
        if E.get('chev'):  # serrated fan nozzle
            for i in range(18): a = 2*math.pi*i/18; h_ = math.pi/18; o.add(np.array([sr(LN-.02, a-h_), sr(LN-.02, a+h_), sr(LN, a, -.02)+[0, .30, 0]]), [(0, 1, 2)], 'engine', outward=(math.sin(a), 0, math.cos(a)))
        for i in range(len(o.v)): o.v[i] = (o.v[i]-np.array(C))*kk+np.array(C)
        LN *= kk; sr0 = sr; sr = lambda s, a, off=0.: (sr0(s/kk, a, off)-np.array(C))*kk+np.array(C); r *= kk
        if E.get('rear'):  # stub pylon to the rear fuselage
            t = np.linspace(0, 2*math.pi, 20, endpoint=False); y_ = 5*.11*(.2969*np.sqrt((1+np.cos(t))/2)-.126*(1+np.cos(t))/2-.3516*((1+np.cos(t))/2)**2+.2843*((1+np.cos(t))/2)**3-.1036*((1+np.cos(t))/2)**4)*np.sign(np.sin(t)+1e-9); cp = LN*.78
            loft(o, [np.stack([np.full(20, mir*x_), S+LN*.25+(1+np.cos(t))/2*cp, Z-.05+y_*cp*1.2], 1) for x_ in (E['x']-r*.8, c.R*.62)], 'engine', True, True); return
        # pylon
        x = E['x']; le, te = float(c.le(x)), float(c.te(x)); s0, s1 = S+.95*kk, le+.68*(te-le); rr = []; t = np.linspace(0, 2*math.pi, 20, endpoint=False)
        for f in np.linspace(0, 1, 26):
            s = lerp(s0, s1, f); u = (s-le)/(te-le); top0 = float(sr(min(s-S, LN), 0)[2]); wl = float(c.wp(x, max(0., u), False)[2]) if u > 0 else float(c.wz(x))
            zt = lerp(top0-.05, float(c.wz(x))+.10, smooth(s0, le+.25, s)) if u < .06 else wl+.10
            zt = max(zt, top0-.05) if u < .0 else zt
            nz = S+LN+(.35*kk if not long else -.3); zb = Z+.45*r if s < nz else lerp(Z+.45*r, wl+.0, smooth(nz, s1, s)); wd = .19*max(.75, kk)*min(1, (f+.02)*4.5)**.6*min(1, (1.03-f)*3.2)**.7
            cs, sn = np.cos(t), np.sin(t); rr.append(np.stack([X+np.sign(cs)*np.abs(cs)**.45*wd, np.full(20, s), (zt+zb)/2+np.sign(sn)*np.abs(sn)**.45*(zt-zb)/2], 1))
        loft(o, rr, 'engine', True, True)

    # ------------------------------------------------ tail
    def tail(c):
        P = c.P; F, H = P['fin'], P['hs']; o = c.o('fin'); ne = 14; u = (1-np.cos(np.linspace(0, math.pi, ne)))/2; tl = math.tan(F['sw']*D2R); y = lambda uu, t: 5*t*(.2969*np.sqrt(uu)-.126*uu-.3516*uu**2+.2843*uu**3-.1036*uu**4)
        z0 = float(P['Hc']+c.top(F['le']+F['c']*.34))-.25*c.k; hh = P['H']-z0; rr = []; zs = np.concatenate([np.linspace(0, .95, 14), [.975, .99, 1.]])
        rootz = lambda s: float(P['Hc']+c.top(s))
        for q in zs:
            z = z0+q*hh; ch = lerp(F['c']+.2, F['ct'], q); l = F['le']-.2+q*hh*tl
            if q > .95: k = (q-.95)/.05; l += .2*k**2.2*ch; ch *= 1-.2*k**2.2
            t = lerp(.115, .09, q)*(1 if q < .97 else 1-.55*((q-.97)/.03)**2); a = y(u[::-1], t)*ch; rr.append(np.stack([np.concatenate([a, -a[::-1][1:-1]]), l+np.concatenate([u[::-1], u[1:-1]])*ch, np.full(2*ne-2, z)], 1))
        loft(o, rr, 'tail', False, True)
        fl, fh = F['fil']; rr = []  # dorsal fillet
        for f in np.linspace(0, 1, 18):
            s = F['le']-fl+f*(fl+fh*tl+.35); zt = rootz(s)+(fh*(max(0, s-(F['le']-fl))/(fl+fh*tl+.0))**(1.7 if fl < 3 else 1.35)); w = .015+.13*f*c.k; rr.append([(-w*1.5, s, rootz(s)-.12), (-w*.75, s, lerp(rootz(s), zt, .45)), (-w*.25, s, zt-.03), (0, s, zt), (w*.25, s, zt-.03), (w*.75, s, lerp(rootz(s), zt, .45)), (w*1.5, s, rootz(s)-.12)])
        o.add(np.array(rr).reshape(-1, 3), grid(18, 7), 'tail', outward=lambda p: np.array([p[0]*4, -.1, .3]))
        def seam(o, A, B, w, mat='seal'):  # thin dark line between two surface points per side
            A, B = np.array(A), np.array(B); d = np.array([0, w, 0]); o.add(np.array([A-d, A+d, B+d, B-d]), [(0, 1, 2, 3)], mat, outward=(A+B)/2*[1, 0, 0]+[0, 0, .001])
        def fp(q, uu, sg, off=.004): z = z0+q*hh; ch = lerp(F['c']+.2, F['ct'], q); return (sg*(float(y(np.array(uu), lerp(.115, .09, q)))*ch+off), F['le']-.2+q*hh*tl+uu*ch, z)
        for sg in (-1, 1):
            for i in range(8): seam(o, fp(.07+i*.1075, .69, sg), fp(.07+(i+1)*.1075, .69, sg), .013)
            for i in range(4): a, b = fp(.93, .69+i*.0775, sg), fp(.93, .69+(i+1)*.0775, sg); o.add(np.array([a, b, np.array(b)+[0, 0, .022], np.array(a)+[0, 0, .022]]), [(0, 1, 2, 3)], 'seal', outward=(sg, 0, 0))
        o = c.o('stab'); t2 = math.tan(H['sw']*D2R); hz = lambda x: P['Hc']+H['z']+(x-H['x0'])*math.tan(H['dih']*D2R)
        def hp(x, uu, up): f = (x-H['x0'])/(H['half']-H['x0']); ch = lerp(H['c'], H['ct'], f); return H['le']+(x-H['x0'])*t2+uu*ch, hz(x)+(1 if up else -1)*y(uu, lerp(.11, .09, f))*ch
        for m in (-1, 1):
            rr = []
            for x in np.concatenate([[.15, .5], np.linspace(H['x0'], H['half']-.25, 8), [H['half']-.12, H['half']-.03, H['half']]]):
                k = max(0, (x-(H['half']-.25))/.25); s1, za = hp(x, u[::-1], True); s2, zb = hp(x, u[1:-1], False); s, z = np.concatenate([s1, s2]), np.concatenate([za, zb]); sm, zm = s.max(), hz(x); s = sm-(sm-s)*(1-.5*k**2.4); z = zm+(z-zm)*(1-.6*k**2.4); rr.append(np.stack([np.full(len(s), m*x), s, z], 1))
            loft(o, rr, 'wing', True, True, np.full((len(rr)*len(rr[0]), 2), (.01, .02)), matfn=lambda i, j: 'slat' if j in (ne-2, ne-1, ne-3, ne) and i > 2 else 'wing')
            for up in (True, False):
                for i in range(6):
                    xa, xb = lerp(1.35, H['half']-.35, i/6), lerp(1.35, H['half']-.35, (i+1)/6); a, b = hp(xa, np.array(.70), up), hp(xb, np.array(.70), up); e = .004 if up else -.004
                    o.add(np.array([(m*xa, a[0]-.012, a[1]+e), (m*xa, a[0]+.012, a[1]+e), (m*xb, b[0]+.012, b[1]+e), (m*xb, b[0]-.012, b[1]+e)]), [(0, 1, 2, 3)], 'seal', outward=(0, 0, e))

    # ------------------------------------------------ landing gear
    def wheel(c, o, x, s, z, d, w, side):
        r = d/2; pr = [(-.5*w, .60*r), (-.5*w, .72*r), (-.47*w, .86*r), (-.38*w, .95*r), (-.2*w, .992*r), (-.13*w, .998*r), (-.12*w, .978*r), (-.09*w, .978*r), (-.08*w, r), (.08*w, r), (.09*w, .978*r), (.12*w, .978*r), (.13*w, .998*r), (.2*w, .992*r), (.38*w, .95*r), (.47*w, .86*r), (.5*w, .72*r), (.5*w, .60*r)]
        lathe(o, pr, (x, s, z), 'tyre', 40, 'x'); k = side; lathe(o, [(k*.5*w, .60*r), (k*.46*w, .57*r), (k*.30*w, .53*r), (k*.24*w, .42*r), (k*.26*w, .24*r), (k*.40*w, .20*r), (k*.44*w, .15*r), (k*.44*w, .004)], (x, s, z), 'hub', 32, 'x'); lathe(o, [(-k*.46*w, .60*r), (-k*.35*w, .5*r), (-k*.35*w, .004)], (x, s, z), 'hyd', 24, 'x')
        for i in range(9):
            a = 2*math.pi*i/9; p = np.array([x+k*.245*w, s+math.sin(a)*.34*r, z+math.cos(a)*.34*r]); tube(o, p, p+[k*.012, 0, 0], .065*r, 'dark', n=10)
    def bogie(c, o, X, s, d, w, g):
        nm = o.name[4:]
        ax = d/2; n = w//2; sp = d*1.13; k_ = d/1.14
        if n > 1: tube(o, (X, s-(n-1)/2*sp-.12, ax), (X, s+(n-1)/2*sp+.12, ax), .12*k_, 'strut')
        for i in range(n):
            y = s+(i-(n-1)/2)*sp; tube(o, (X-g, y, ax), (X+g, y, ax), .075*k_, 'strut')
            wo = c.o(f'wheel{nm}{i}', (X, y, ax))
            for k in (-1, 1): c.wheel(wo, X+k*g, y, ax, d, .35*d, k); lathe(o, [(-k*.21*k_, .30*k_), (-k*.30*k_, .28*k_), (-k*.30*k_, .1)], (X+k*g, y, ax), 'metal', 24, 'x')
    def gear(c):
        kn = c.P['ng']['d']/.76; kg = c.P['mg']['d']/1.14*(1.35 if c.P['mg'].get('w', 2) > 2 else 1)
        P = c.P; N, M = P['ng'], P['mg']; top = float(c.fus(N['s'], math.pi)[2])+.30; o = c.o('gearNose', (0, N['s'], top)); ax = N['d']/2; s = N['s']
        tube(o, (0, s, top), (0, s, ax+.62), .095*kn, 'strut'); so = c.o('steerNose', (0, s, top)); wo = c.o('wheelNose', (0, s, ax)); tube(so, (0, s, ax+.66), (0, s, ax+.58), .115*kn, 'strut'); tube(so, (0, s, ax+.62), (0, s, ax), .06*kn, 'chrome'); tube(so, (-.30*kn, s, ax), (.30*kn, s, ax), .055*kn, 'strut')
        for m in (-1, 1): c.wheel(wo, m*.215*kn, s, ax, N['d'], .225*kn, m)
        for a, b in (((0, s+.10, ax+.70), (0, s+.30, ax+.36)), ((0, s+.30, ax+.36), (0, s+.05, ax+.06))): tube(so, a, b, .028, 'strut', n=8)
        tube(o, (0, s, ax+1.0), (0, s-.95, top-.02), .045*kn, 'strut', n=10); tube(so, (-.14, s-.02, ax+.86), (.14, s-.02, ax+.86), .05, 'strut', n=10)
        for m in (-1, 1):
            tube(so, (m*.20, s-.04, ax+1.02), (m*.20, s-.13, ax+1.02), .085, 'metal', .10, n=16); tube(so, (m*.20, s-.13, ax+1.02), (m*.20, s-.135, ax+1.02), .092, 'lamp', n=16); tube(o, (m*.07, s+.09, top-.1), (m*.05, s+.09, ax+.15), .011, 'hyd', n=6)
        W = .40*kn; zb = top-.30  # doors and the open bay
        for m in (-1, 1):
            for a, b, h in (((s-.12), s+.95, .40), (s-1.75, s-.2, .44)):
                z = [float(c.fus(q, math.pi-.1)[2]) for q in (a, b)]; V = [(m*W, a, z[0]+.03), (m*W, b, z[1]+.03), (m*(W+.06), b-.05, z[1]-h), (m*(W+.06), a+.05, z[0]-h)]; V += [(x+m*.025, y, zz) for x, y, zz in V]
                if (b < s) == P['mg']['doors']: continue  # A320: only the aft doors stay open; 737: long doors ahead of the leg
                o.add(np.array(V), [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'white', outward=lambda p, m=m, V=np.array(V): p-V.mean(0), flat=True)
        B = c.o('bay'); a0 = s-.15 if P['mg']['doors'] else s-1.8; V = np.array([[c.fus(q, math.pi+t, .004) for t in np.linspace(-.215, .215, 7)] for q in np.linspace(a0, s+.98, 8)]); B.add(V.reshape(-1, 3), grid(8, 7), 'dark', outward=(0, 0, -1))
        for m in (-1, 1):
            X = m*M['x']; s = M['s']; ax = M['d']/2; top = float(c.wz(abs(X)))-.02; o = c.o('gearMain'+('L' if m < 0 else 'R'), (X, s, top)); z1 = ax+.62
            tube(o, (X, s, top), (X, s, z1), .135*kg, 'strut', .125*kg); tube(o, (X, s, z1+.05), (X, s, z1-.05), .155*kg, 'strut'); tube(o, (X, s, z1), (X, s, ax), .085*kg, 'chrome'); c.bogie(o, X, s, M['d'], M.get('w', 2), .43 if c.name in ('A320', 'A20N') else .40 if not M['doors'] else .38*M['d'])
            for a, b in (((X, s+.14, z1+.12), (X, s+.46, ax+.42)), ((X, s+.46, ax+.42), (X, s+.08, ax+.02))): tube(o, a, b, .04, 'strut', n=8)
            tube(o, (X, s, z1+.35), (X-m*1.25, s+.05, top+.08), .06, 'strut', n=10); tube(o, (X-m*.62, s+.03, (z1+.35+top)/2), (X-m*.1, s+.05, top-.1), .035, 'strut', n=8); tube(o, (X, s, z1+.45), (X, s-.75, top+.02), .05, 'strut', n=10)
            for q in (.05, -.06): tube(o, (X+q, s+.15, top-.2), (X+q*.6, s+.13, ax+.25), .013, 'hyd', n=6)
            h = .95 if P['mg']['doors'] else .55; t = np.linspace(0, 1, 5); V = []  # leg door
            for e in (0, .025): V += [(X+m*(.21+.05*math.sin(math.pi*q)+e), s+dy*lerp(.52, .40, q), top-.12-q*h) for q in t for dy in (-1, 1)]
            o.add(np.array(V[:10]), grid(5, 2), 'white', outward=(-m, 0, 0)); o.add(np.array(V[10:]), grid(5, 2), 'white', outward=(m, 0, 0))
            # wheel bay in the wing root
            xs = np.linspace(P['wing']['x0']+.12, abs(X)+.22, 6); V = np.array([[c.wp(x, u, False)*[m, 1, 1]-[0, 0, .006] for u in np.linspace((s-.42-float(c.le(x)))/float(c.te(x)-c.le(x)), min(.73, (s+.42-float(c.le(x)))/float(c.te(x)-c.le(x))), 4)] for x in xs]); B.add(V.reshape(-1, 3), grid(6, 4), 'dark', outward=(0, 0, -1))
            if not P['mg']['doors']:  # 737: open round wheel wells in the belly
                t = np.linspace(0, 2*math.pi, 32, endpoint=False); q = np.stack([s+np.cos(t)*.62, .85+np.sin(t)*.56], 1)
                def under(p_, off):  # project straight up onto the belly
                    a = np.linspace(math.pi/2, math.pi, 200); out = []
                    for ss, xx in p_: g_ = c.fus(np.full(200, ss), a, off); out.append([m*xx, ss, np.interp(-xx, -g_[:, 0], g_[:, 2])])
                    return np.array(out)
                c.patch(c.objs[0], q, under, 'dark', .008, 8)
        # A340 centre gear, A380 six-wheel body gears
        extra = [('gearCentre', 0, M['s']+M['centre'], 2)] if 'centre' in M else [('gearBody'+'LR'[m > 0], m*M['body'][0]/2, M['s']-M['body'][2]*.9, M['body'][1]) for m in (-1, 1)] if 'body' in M else []
        for nm, X, s, w in extra:
            ax = M['d']/2; th = math.pi-math.asin(min(.9, abs(X)/c.R)); top = float(c.fus(s, th)[2])+.35; o = c.o(nm, (X, s, top)); tube(o, (X, s, top), (X, s, ax+.55), .14*kg, 'strut'); tube(o, (X, s, ax+.55), (X, s, ax), .09*kg, 'chrome'); c.bogie(o, X, s, M['d'], w, .38*M['d']); tube(o, (X, s, ax+.8), (X, s-1.1, top), .06*kg, 'strut', n=10)

    # ------------------------------------------------ textures
    def textures(c, out, w=4096):
        P = c.P; h = w//2; Lf = P['Lf']; S = (np.arange(w)+.5)/w*Lf; V = (np.arange(h)+.5)/h; TH = V*2*math.pi-math.pi; s, th = np.meshgrid(S, TH); z = ((c.top(S)+c.bot(S))/2)[None]+((c.top(S)-c.bot(S))/2)[None]*np.cos(th); rz = c.hw(S)[None]+.05
        px = Lf/w; img = np.full((h, w), .90, np.float32); hgt = np.zeros((h, w), np.float32); rng = np.random.default_rng(7)
        def line(d, wd, dark, depth=1.):  # d: signed distance field in metres
            nonlocal img, hgt; k = np.clip((wd/2+px*.7-np.abs(d))/(px*1.4), 0, 1); img = img*(1-k*dark); hgt = hgt-k*depth
        ring_s = [x for x in np.arange(max(7.0, c.nl), Lf-1.5, 2.54)]
        for q in [P['cockpit']['radome']]+ring_s: line(s-q, .008, .16, .5)
        for a in (0, 38, 74, 118, 150): line(np.where(s > c.nl-.5, (np.abs(th)-a*D2R)*rz, 9), .008, .13, .5)
        rr = lambda s0, z0, w_, h_, r: (lambda q, t: np.minimum(np.maximum(q, t), 0)+np.hypot(np.maximum(q, 0), np.maximum(t, 0))-r)(np.abs(s-s0)-w_/2+r, np.abs((np.abs(th)-float(c.th_at(s0, z0)))*rz)-h_/2+r)
        for d in P['doors']:
            f = rr(d[0], d[3], d[1], d[2], .13); line(f, .020, .72); line(f-.07, .008, .22, .4); line(rr(d[0]+.24, d[3]+.02, .17, .05, .02), .015, .6)
        for d in P['exits']: f = rr(d[0], d[3], d[1], d[2], .11); line(f, .016, .62); line(f-.05, .006, .18, .3)
        R = th > 0
        for d in P['cargo']: f = rr(d[0], d[3], d[1], d[2], .10); line(np.where(R, f, 9), .020, .66)
        for q, zz, a, b in ((3.2, -1.2, .7, .5), (6.6, -1.35, .5, .4), (27.8, -.7, .7, .45), (11.0, -1.3, .45, .45), (34.0, .45, .9, .35)): q, zz = (q*Lf/37.45, zz*c.k) if q > 7 else (q, zz*c.k); line(rr(q, zz, a, b, .05), .010, .30, .6)
        F = P['fair']['s']; fz = np.where((s > F[0]+.9) & (s < F[3]-1.), z-(-.72*c.k+.35*np.cos((s-(F[0]+F[3])/2)/(F[3]-F[0])*2.6)*.3), 9); line(fz, .012, .34)
        for q in np.linspace(F[0]+2, F[3]-2.4, 6): line(np.where(np.cos(th) < -.45, s-q, 9), .010, .24)
        # belly grime and streaks behind the drains and the gear bay
        from scipy.ndimage import gaussian_filter, zoom
        n1 = zoom(rng.normal(size=(h//32, w//128)), (32, 128), order=1)[:h, :w]; n2 = zoom(rng.normal(size=(h//4, w//256)), (4, 256), order=1)[:h, :w]; dirt = smooth(-.55, -1., np.cos(th))*smooth(4, 16, s)*(1-.5*smooth(.72*Lf, .91*Lf, s)); img *= 1-dirt*np.clip(.10+.05*n1+.045*n2, 0, .35); img *= 1-.006*np.abs(n1)
        rgb = np.stack([img, img*1.002, img*1.005], -1)
        soot = np.exp(-((s-Lf)/.45)**2); rgb *= (1-.35*soot)[..., None]
        save = lambda a, n: Image.fromarray((np.clip(a, 0, 1)[::-1]*255).astype(np.uint8)).save(os.path.join(out, n), quality=88)
        nm = lambda g_, k: (lambda gy, gx: np.stack([.5-gx*k, .5-gy*k, np.ones_like(gx)], -1))(*np.gradient(gaussian_filter(g_, .7)))
        save(rgb, 'body.jpg'); save(nm(hgt, .28), 'body_n.jpg')
        # wing: planar atlas, lower half of the image = upper skin
        W = P['wing']; w2, h2 = 3072, 2048; x = (np.arange(w2)+.5)/w2*W['b']*1.032; v = (np.arange(h2//2)+.5)/(h2//2)*c.sp+W['le']-1.4; xx, ss = np.meshgrid(x, v); le, te = c.le(x)[None], c.te(x)[None]; u = (ss-le)/(te-le); ch = te-le; px = c.sp/(h2//2); halves = []; hs = []
        for up in (True, False):
            img = np.full(xx.shape, .735, np.float32); hgt = np.zeros_like(img)
            nn = zoom(rng.normal(size=(9, 13)), (h2//2/9, w2/13), order=1)[:h2//2, :w2]; img *= 1+.012*nn
            inb = lambda a, b: (xx > a) & (xx < b); us = .16 if up else .10
            if up: sl = (u < us) & (xx > P['slats'][0][0]); img = np.where(sl, .80, img); wk = inb(W['x0'], W['b']*.8) & (u > .22) & (u < .56); line(np.where(inb(W['x0'], W['b']-.6), np.minimum(np.abs(u-.2), np.abs(u-.575))*ch, 9), .035, .55, .1)
            for a, b in P['slats']: line(np.where(inb(a, b), (u-us)*ch, 9), .016, .5); [line(np.where(u < us, xx-q, 9), .016, .5) for q in (a, b)]
            a, b = P['aile']; line(np.where(inb(a, b), (u-.755)*ch, 9), .018, .6); [line(np.where(u > .755, xx-q, 9), .018, .6) for q in (a, b)]
            for q in np.arange(W['x0']+1, W['b']-.3, 1.42): line(np.where((u > .22) & (u < .56), xx-q-(u-.4)*-.6, 9), .007, .12, .3)
            for q in (.33, .45): line(np.where(inb(W['x0']+.2, W['b']-.3), (u-q)*ch, 9), .007, .11, .3)
            if not up:
                for q in np.arange(W['x0']+1.6, W['b']-1, 1.05): e = np.hypot((xx-q)/.17, (ss-(le+.40*ch))/.27)-1; line(e*.2, .010, .28, .4)
            img *= 1-.10*smooth(.6, 1., u)*np.clip(.6+.4*nn, 0, 1); halves.append(img); hs.append(hgt)
        g_ = np.vstack(halves); save(np.stack([g_*.985, g_*1.0, g_*1.018], -1), 'wing.jpg'); save(nm(np.vstack(hs), .28), 'wing_n.jpg')

def lathe_v(o, prof, c, mat, d=1, n=20):
    t = np.linspace(0, 2*math.pi, n, endpoint=False); loft(o, [np.stack([c[0]+np.sin(t)*r, c[1]+np.cos(t)*r*1.6, np.full(n, c[2]+d*z)], 1) for z, r in prof], mat)

def build(name, out):
    build_one(name, out, True); build_one(name, out)
def build_one(name, out, far=False):
    os.makedirs(out, exist_ok=True); tx = os.path.join(out, name+'_tex'); os.makedirs(tx, exist_ok=True)
    c = Craft(name, far); c.fuselage(); c.wing(); [c.engine(m, p_, str(i) if i else '') for i, p_ in enumerate(c.P.get('engs') or [None]) for m in (-1, 1)]; c.tail(); c.gear(); far or c.textures(tx)
    bpy.ops.wm.read_factory_settings(use_empty=True); img = lambda n: bpy.data.images.load(os.path.join(tx, n)); used = {m for o in c.objs for m in o.m}
    mats = {m: material(m, img(m+'.jpg'), img(m+'_n.jpg')) if m in ('body', 'wing') and not far else material(m) for m in used}
    root = bpy.data.objects.new(name, None); bpy.context.scene.collection.objects.link(root); L = c.P['L']; tris = 0
    conv = lambda v: np.stack([v[..., 0], L/2-v[..., 1], v[..., 2]], -1)
    for o in c.objs:
        V = conv(np.vstack(o.v))-(piv := conv(o.pivot) if np.any(o.pivot) else np.zeros(3)); me = bpy.data.meshes.new(o.name); me.from_pydata(V.tolist(), [], [q[::-1] for q in o.f]); names = sorted(set(o.m))
        for m in names: me.materials.append(mats[m])
        me.polygons.foreach_set('material_index', [names.index(m) for m in o.m]); me.polygons.foreach_set('use_smooth', [not f for f in o.flat]); uv = np.vstack(o.uv); l = me.uv_layers.new(name='UV'); idx = np.zeros(len(me.loops), int); me.loops.foreach_get('vertex_index', idx); l.data.foreach_set('uv', uv[idx].ravel()); me.update(); me.validate()
        if hasattr(o, 'nrm'): me.normals_split_custom_set_from_vertices(np.vstack([o.nrm*[1, -1, 1], np.zeros((len(V)-len(o.nrm), 3))]).tolist())
        ob = bpy.data.objects.new(o.name, me); bpy.context.scene.collection.objects.link(ob); ob.parent = root; ob.location = piv.tolist(); tris += sum(len(q)-2 for q in o.f)
        if hasattr(o, 'extra'): ob['tuer'] = ','.join([o.extra[0]]+['%.3f' % x for x in o.extra[1:]])
        if hasattr(o, 'axis'): a = np.array([o.axis[0], -o.axis[1], o.axis[2]]); a /= np.linalg.norm(a); ob['axis'] = [float(a[0]), float(a[2]), float(-a[1])]  # in glTF coordinates
    P = c.P; root['L'] = L; root['Hc'] = P['Hc']; print(name, 'triangles', tris, 'objects', len(c.objs))
    far or bpy.ops.file.pack_all(); far or bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(os.path.join(out, name+('_far' if far else '')+'.blend')))
    bpy.ops.export_scene.gltf(filepath=os.path.join(out, name+('_far' if far else '')+'.glb'), export_format='GLB', export_extras=True, export_yup=True, export_image_format='AUTO')
    print('glb', os.path.getsize(os.path.join(out, name+('_far' if far else '')+'.glb'))//1024, 'kB')

if __name__ == '__main__': build(sys.argv[1], sys.argv[2])
