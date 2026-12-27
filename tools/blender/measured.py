"""Dimensions read from the manufacturers' published airport planning drawings (metres).
Sources: Boeing three-view CAD files (737-800W, 767-300W, 777-300ER, 787-9), Airbus Aircraft Characteristics (A321, A330, A350),
Embraer Airport Planning Manuals (E190, E195-E2), Bombardier CRJ900 Airport Planning Manual. profiles.json holds the fuselage outlines.
wing: s at the fuselage side (le, te), LE slope, kink (x, te), tip (x, chord) | fin: root z above centre line, le, te, LE slope, tip chord
stab: x, le, te, LE slope, half span, tip chord | eng: inlet s, x, z above centre line, diameter | panes: z above centre line"""
import json, os, math
import numpy as np
PROF = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'profiles.json')))
r4 = lambda *a: list(a)
AB = dict(fs=(1.80,.55,2.20,.96), fi=(.49,.93), s1=[(1.93,.545),(2.60,.42),(2.60,.97),(2.31,.965)], s2=[(2.72,.42),(3.12,.42),(3.23,.51),(3.23,.87),(3.12,.97),(2.72,.97)], r=[(.04,)*4,(.06,.04,.04,.04),(.03,.03,.04,.04,.03,.03)])
def shift(P, ds, dz, k=1.): f = lambda Q: [(s*k+ds, z*k+dz) for s, z in Q]; a = P['fs']; return dict(fs=(a[0]*k+ds, a[1]*k+dz, a[2]*k+ds, a[3]*k+dz), fi=tuple(z*k+dz for z in P['fi']), s1=f(P['s1']), s2=f(P['s2']), r=P['r'])
EJ = dict(fs=(2.28,.49,2.66,.97), fi=(.50,.97), s1=[(2.50,.46),(3.30,.43),(3.30,.96),(2.82,.97)], s2=None, r=[(.05,)*4,(.12,.07,.07,.10)])
M = {
 'A321': dict(prof='A321', Hc=3.80, te=1.40, panes=AB),
 'E190': dict(prof='E190', Hc=3.20, H=10.10, Lf=36.1, te=1.25, panes=EJ, wing=(1.5,13.78,19.21,.511,5.15,19.22,13.65,1.50), eng=[(12.07,4.45,-1.55,2.0)], fin=(1.65,29.85,34.42,.84,1.47), stab=(.75,31.4,34.46,.68,6.04,.92), ng=4.13, mg=17.96, doors=[4.95,28.0], exits=[15.6], win=(.62,.79,5.95,27.3,.30,.41), dz=.50, cargo=[7.2,25.0]),
 'E295': dict(prof='E295', Hc=3.35, H=10.15, Lf=41.4, te=1.12, panes=dict(EJ, fs=(2.22,.46,2.62,.95), fi=(.47,.94), s1=[(2.46,.42),(3.20,.39),(3.20,.95),(2.72,.96)]), wing=(1.5,15.21,21.03,.551,5.7,21.05,15.5,1.45), eng=[(13.38,4.82,-1.66,2.45)], fin=(1.64,35.0,39.7,.862,1.45), stab=(.75,36.7,39.8,.67,5.0,1.1), ng=4.55, mg=20.26, doors=[5.15,33.25], exits=[16.65,17.65], win=(.64,.79,6.6,32.2,.30,.41), dz=.50, cargo=[7.4,30.3]),
 'CRJ9': dict(prof='CRJ9', Hc=2.65, H=6.95, Lf=33.4, te=.75, wing=(1.345,15.47,20.39,.578,4.7,20.57,11.3,1.30), eng=[(25.3,2.42,.62,1.5)], fin=(1.30,30.0,33.2,.90,2.3), stab=(.12,32.1,34.75,.66,4.27,1.13), ng=2.25, mg=19.6, doors=[4.6], exits=[17.2,18.25], win=(.50,.79,5.75,24.8,.27,.36), dz=.28, cargo=[25.9],
   panes=dict(fs=(2.10,.42,2.48,.80), fi=(.38,.80), s1=[(2.27,.42),(3.20,.40),(3.20,.80),(2.58,.80)], s2=None, r=[(.05,)*4,(.05,.05,.05,.05)])),
 'B763': dict(prof='B763', Hc=4.45, te=1.67, ds=.0, wing=(2.515,19.38,29.55,.680,9.0,30.23,23.3,2.33), eng=[(18.64,7.9,-2.15,2.75)], fin=(2.6,44.24,51.8,.988,2.35), stab=(1.2,46.5,52.43,.79,9.3,1.6), ng=4.72, mg=27.5, doors=[5.93,42.7], exits=[30.6], win=(.70,.508,7.2,41.4,.25,.36), dz=.58, cargo=[12.5,37.4],
   panes=dict(fs=(1.98,.79,2.28,1.22), fi=(.78,1.17), s1=[(2.07,.76),(2.56,.62),(2.70,1.24),(2.38,1.24)], s2=[(2.69,.62),(3.20,.73),(3.20,1.19),(2.85,1.24)], r=[(.03,)*4,(.03,)*4,(.03,.06,.06,.03)])),
 'B77W': dict(prof='B77W', c0=-.19, Hc=5.30, H=17.85, te=2.10, wing=(3.095,27.08,40.14,.688,10.0,40.25,30.0,1.90), eng=[(25.4,9.6,-2.62,4.05)], fin=(3.05,61.3,69.4,1.0,2.4), stab=(1.4,64.2,70.5,.81,10.6,2.3), ng=5.9, mg=37.1, doors=[6.8,17.1,33.0,46.5,59.7], win=(.55,.508,8.2,66.0,.25,.38), dz=.42, cargo=[11.8,51.5],
   panes=dict(fs=(1.80,.58,2.15,1.05), fi=(.58,1.0), s1=[(1.91,.57),(2.42,.44),(2.60,1.06),(2.23,1.06)], s2=[(2.53,.41),(3.05,.51),(3.05,1.01),(2.71,1.06)], r=[(.03,)*4,(.03,)*4,(.03,.05,.06,.03)])),
 'B789': dict(prof='B789', Hc=4.95, H=16.5, te=1.80, wing=(2.885,21.9,33.82,.698,11.5,34.5,26.9,2.2), eng=[(20.9,9.85,-2.25,3.65)], fin=(2.95,51.1,58.65,.993,2.3), stab=(1.3,54.1,59.64,.835,9.9,1.6), ng=5.47, mg=31.3, doors=[6.4,18.5,35.0,49.7], win=(.76,.61,8.3,48.6,.28,.47), dz=.57, cargo=[11.2,43.4],
   panes=dict(fs=(2.15,.47,2.68,1.07), fi=(.43,1.02), s1=[(2.33,.45),(3.10,.38),(3.48,.55),(3.38,1.0),(2.92,1.08)], s2=None, r=[(.07,)*4,(.05,.08,.08,.08,.05)])),
 'A333': dict(prof='A333', Hc=4.95, te=2.72, flat=5., wing=(2.82,22.8,33.35,.623,9.5,34.25,29.0,2.30), eng=[(21.2,9.35,-2.55,3.1)], fin=(2.8,52.4,60.15,.905,2.95), stab=(1.27,56.0,60.7,.70,9.53,1.8), ng=6.6, mg=31.7, doors=[5.76,17.7,36.1,51.1], win=(.75,.533,7.0,49.9,.24,.34), dz=.58, cargo=[12.5,42.0], panes=shift(AB, -.12, .04, 1.04)),
 'A359': dict(Hc=5.45, wing=(2.98,22.3,35.8,.72,10.5,36.3,29.0,2.6), eng=[(21.97,10.5,-2.70,3.7)], fin=(2.8,55.0,62.4,.977,3.0), stab=(1.34,58.0,63.4,.74,9.4,2.3), ng=4.63, mg=33.29, doors=[6.8,18.8,37.9,52.6], win=(.65,.533,8.1,51.4,.27,.42), dz=.60, cargo=[13.0,45.5]),
}
M['A343'] = dict(M['A333'], eng=[(21.9,9.4,-2.65,2.37),(28.3,19.45,-1.75,2.37)])

def profile(name, W):
    m = M[name]; p = PROF[m['prof']]; q = p if m['prof'] != 'E295' else dict(p, nose=[(a[0], a[1], a[2], b[3]) for a, b in zip(p['nose'], [(s, 0, 0, float(np.interp(s, [n[0] for n in PROF['E190']['nose']], [n[3] for n in PROF['E190']['nose']]))) for s, *_ in p['nose']])], tail=[(s, b, float(np.interp(s-5.3, [t[0] for t in PROF['E190']['tail']], [t[2] for t in PROF['E190']['tail']]))) for s, b, _ in p['tail']], W=PROF['E190']['W'])
    c = m.get('c0', 0); k = W/2/(q['W']-c); N = q['nose']; top = np.maximum.accumulate([n[1] for n in N]); bot = np.minimum.accumulate([n[2] for n in N]); hw = np.maximum.accumulate([max(.02+.9*n[0]**.5*.55, (n[3]-c)*k) if n[0] < .3 else (n[3]-c)*k for n in N]); R = p['R']
    nose = [(n[0], min(float(t), R), max(float(b), -R), min(float(h), W/2)) for n, t, b, h in zip(N, top, bot, hw)]; nose[-1] = (N[-1][0], R, -R, W/2)
    # the drawings are coarse at the very tip: close the nose with a round cap from s = c0 forward
    sc = 1.4 if name == 'B763' else .8; tip = {'B763': -.62, 'B789': -1.22, 'E190': -.80, 'E195': -.80, 'E295': -.80}.get(name, p['tip']); keep = [n for n in nose if n[0] >= sc-.01 and not (name == 'B763' and n[0] in (1.7, 2.7, 3.8, 5.6))]; f = keep[0]
    pw = lambda y, e: [(s_/f[0])**e*(y-tip)+tip for s_ in (.03, .1, .25, .5)]; t_, b_ = pw(f[1], .56), pw(f[2], .50); nose = [(s_, t_[i], b_[i], f[3]*(s_/f[0])**.50) for i, s_ in enumerate((.03, .1, .25, .5))]+keep; p = dict(p, tip=tip)
    if name == 'B763': nose = [(s_, t, tip-(R+tip)*(1-(1-s_/nose[-1][0])**2)**.5, h) for s_, t, b, h in nose]  # that CAD file draws the chin with three straight lines
    T = q['tail']; Lf = m.get('Lf', T[-1][0]+.05)
    if m['prof'] == 'CRJ9': T = [(26.6, -1.335, W/2)]+T[4:]
    s0 = T[0][0]-1.5; tail = [(s0, R, -R, W/2)]; u = lambda s: (s-s0)/(Lf-s0); topf = lambda s: R-(R-m['te'])*max(0, u(s))**m.get('flat', 2.4); hwm = W/2; bm = -R
    for s, b, h in T:
        bm = max(bm, b); hwm = min(hwm, (h-c)*k); s_ = min(s, Lf); e = .10*R+.05
        if s_ > Lf-.25: continue
        tail.append((s_, topf(s_), min(bm, topf(s_)-2*e), max(hwm, .16*R*(1-u(s_))+e)))
    eb = bm+(Lf-T[-1][0])*.25; tail.append((Lf, topf(Lf), min(topf(Lf)-2*(.10*R+.05), eb) if topf(Lf)-eb < .6 else topf(Lf)-.55, .10*R+.05))
    return dict(nose=nose, tail=tail, tip=p['tip'], R=R, Lf=Lf)

def wing(m, W):
    x0, le, te, sl, xk, tk, b, ct = m['wing']; W.update(le=le, x0=x0, cr=te-le, sw=math.degrees(math.atan(sl)), xk=xk, tek=tk-te, b=b, ct=ct)
def fin(m, k):
    z, a, b, sl, ct = m['fin']; return dict(le=a+.2-.25*k*sl, c=b-a-.2+.12*k, ct=ct, sw=math.degrees(math.atan(sl)))
