"""Specifications of all other aircraft. The airframe figures (length, span, wheelbase, chords ...) come from base.json,
the shape of nose, cockpit glazing, wing tips and engines is defined per family here."""
import json, math, os, copy
import numpy as np
import measured as ME
BASE = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'base.json')))
g = lambda u, p, q=None: (1-(1-u)**p)**(1/(q or p))

# l nose length, tip height, wb / wt lower / upper end of the windscreen (s, z), ps / pb plan and belly bluntness, xo half width of the windscreen
NOSE = {
 'a330': dict(l=10.4, tip=-.98, wb=(1.75,.66), wt=(2.85,1.36), ps=2.2, pb=2.15, xo=1.02, taper=.12, style='airbus'),
 'a350': dict(l=11.0, tip=-1.05, wb=(1.85,.66), wt=(3.05,1.42), ps=2.05, pb=2.05, xo=1.18, taper=.14, style='a350'),
 'a380': dict(l=13.5, tip=-1.95, wb=(1.75,-.42), wt=(2.75,.30), ps=2.2, pb=2.3, xo=1.12, taper=.12, style='airbus'),
 'b767': dict(l=9.6, tip=-.92, wb=(1.8,.62), wt=(2.65,1.32), ps=2.0, pb=2.0, xo=1.15, taper=.13, style='boeing'),
 'b777': dict(l=11.2, tip=-1.1, wb=(1.95,.70), wt=(2.85,1.42), ps=2.05, pb=2.05, xo=1.22, taper=.14, style='boeing'),
 'b787': dict(l=10.5, tip=-.80, wb=(1.75,.52), wt=(3.35,1.50), ps=1.9, pb=1.95, xo=1.32, taper=.20, style='b787'),
 'a220': dict(l=6.2, tip=-.50, wb=(1.35,.45), wt=(2.3,1.12), ps=2.05, pb=2.1, xo=1.05, taper=.13, style='four'),
 'ejet': dict(l=5.8, tip=-.46, wb=(1.35,.40), wt=(2.2,1.02), ps=1.95, pb=2.0, xo=.96, taper=.12, style='four'),
 'crj': dict(l=5.4, tip=-.34, wb=(1.5,.30), wt=(2.3,.80), ps=1.75, pb=1.85, xo=.80, taper=.10, style='four'),
}
# side panes: (metres aft of the lower outer windscreen corner, height as a fraction of the windscreen height)
STYLE = {
 'airbus': dict(s1=[(.13,.10),(.69,-.20),(.89,1.),(.65,1.)], s2=[(.81,-.21),(1.39,-.21),(1.39,.36),(1.20,.95),(1.01,.99)], r=[(.04,)*4,(.09,.03,.03,.03),(.03,.04,.03,.03,.03)], frame='white', wiper=-.012, tint=(.75,1.35,1.35)),
 'a350': dict(s1=[(.13,.06),(.78,-.10),(.98,.99),(.70,1.)], s2=[(.90,-.11),(1.55,.06),(1.60,.30),(1.38,.80),(1.10,.98)], r=[(.05,)*4,(.08,.03,.03,.03),(.03,.08,.10,.12,.03)], frame='seal', wiper=.01, tint=(.8,1.2,1.2), mask=.15),
 'boeing': dict(shear=.20, s1=[(.09,-.02),(.62,-.34),(.74,.96),(.29,.97)], s2=[(.74,-.32),(1.40,.10),(1.38,1.),(.86,.98)], r=[(.03,)*4,(.03,)*4,(.03,.08,.10,.03)], frame='frame', wiper=.03, tint=(1.5,1.7,1.7)),
 'b787': dict(s1=[(.11,.0),(1.36,.16),(1.44,.34),(1.10,.90),(.62,1.)], s2=None, r=[(.06,)*4,(.05,.08,.10,.14,.04)], frame='seal', wiper=.02, tint=(.9,1.3,1.3)),
 'four': dict(s1=[(.10,.0),(.96,-.10),(1.04,.22),(.86,.92),(.50,1.)], s2=None, r=[(.05,)*4,(.05,.06,.08,.10,.03)], frame='white', wiper=.0, tint=(.9,1.35,1.35)),
}
# family, centre-line height, window (z, width, height), door z, engine (kind, blades, z), wing tip
F = {
 'BCS1': ('a220', 3.05, (.42,.28,.40), .40, ('n',20), dict(h=1.05, r=1.1, ang=58, c=.30, sw=44)), 'BCS3': ('a220', 3.05, (.42,.28,.40), .40, ('n',20), dict(h=1.05, r=1.1, ang=58, c=.30, sw=44)),
 'E190': ('ejet', 2.90, (.38,.27,.39), .36, ('a',24), dict(h=1.55, r=.6, ang=72, c=.42, sw=38)), 'E195': ('ejet', 2.90, (.38,.27,.39), .36, ('a',24), dict(h=1.55, r=.6, ang=72, c=.42, sw=38)),
 'E295': ('ejet', 3.05, (.38,.27,.39), .36, ('n',18), 'raked'), 'CRJ9': ('crj', 2.02, (.33,.24,.34), .26, ('a',28), dict(h=1.15, r=.35, ang=76, c=.42, sw=42)),
 'B763': ('b767', 4.45, (.52,.25,.36), .42, ('a',38), dict(h=3.4, r=1.0, ang=80, c=.30, sw=38)), 'A333': ('a330', 4.95, (.55,.24,.34), .45, ('long',26), dict(h=1.9, r=.35, ang=62, c=.40, sw=46)),
 'A343': ('a330', 4.95, (.55,.24,.34), .45, ('long',36), dict(h=1.9, r=.35, ang=62, c=.40, sw=46)), 'A359': ('a350', 5.20, (.60,.27,.42), .48, ('n',22), dict(h=2.4, r=2.6, ang=68, c=.26, sw=44)),
 'B77W': ('b777', 5.30, (.55,.25,.38), .45, ('n',22), 'raked'), 'B789': ('b787', 4.95, (.60,.27,.47), .46, ('n',20), 'raked'), 'A388': ('a380', 6.75, (-.75,.25,.36), -.80, ('n',24), 'fence'),
}
TAIL = [(0,1,-1,1),(.12,1,-.93,.995),(.29,.995,-.725,.94),(.46,.97,-.47,.815),(.625,.913,-.18,.617),(.795,.81,.097,.39),(.92,.70,.29,.218),(1,.604,.396,.106)]

def make(name, A320):
    B = BASE[name]; fam, Hc, win, dz, (ek, blades), tip = F[name]; N = NOSE[fam]; R, Rw, L = B['Hf']/2, B['W']/2, B['L']; W, V, H, G, E = B['wing'], B['vt'], B['ht'], B['gear'], B['eng']; wide = R > 2.3
    # nose
    pts, (sb, zb), (st, zt) = [], N['wb'], N['wt']; slope = (zt-zb)/(st-sb); pc = max(1.6, slope*(N['l']-st)/(R-zt))
    for s in [.03, .1, .25, .5, .8, 1.15, sb, (sb+st)/2, st, st+.5, st+1.1, st+2, st+3.3, st+5, N['l']]:
        if (s > N['l']-.3 and s != N['l']) or (pts and s <= pts[-1][0]+.02): continue
        u = s/N['l']; top = lerp(N['tip'], zb, g(s/sb, 1.7)) if s < sb else lerp(zb, zt, (s-sb)/(st-sb)) if s <= st else zt+(R-zt)*(1-(1-(s-st)/(N['l']-st))**pc)
        pts.append((s, top, N['tip']-(R+N['tip'])*g(u, N['pb']), Rw*g(u, N['ps'])))
    Lf = L-(.0 if fam not in ('crj', 'b767', 'ejet') else .9); tl = B['tail']['l']; tail = [(Lf-tl*(1-f), R*a, R*b, Rw*c) for f, a, b, c in TAIL]
    m = ME.M.get(name)
    if m: Hc = m.get('Hc', Hc)
    # wing: leading edge sweep and position (main gear leg at 73 % of the local chord)
    x0, b = Rw, W['bt']; d1 = (b-x0)*W['k']; d2 = b-x0-d1; tn = lambda a: math.tan(math.radians(a)); tLE = (tn(W['sw'])-.25*(W['ct']-W['cr']-d1*tn(W['tei']))/d2)/(1+.25*d1/d2); xk = x0+d1; tek = d1*tn(W['tei'])
    gx = G['tr']/2; f = max(0, gx-x0)/d1; ch = lerp(W['cr'], W['cr']+tek-d1*tLE, f); le = G['nz']+G['wb']-.73*ch-max(0, gx-x0)*tLE; q = lambda x: x0+(x-1.975)/(17.05-1.975)*(b-x0)
    if m and 'wing' in m: w_ = {}; ME.wing(m, w_); le, x0, cr_, xk, tek, b, ct_ = (w_[k] for k in ('le', 'x0', 'cr', 'xk', 'tek', 'b', 'ct')); W = dict(W, cr=cr_, ct=ct_, bt=b); tLE = math.tan(math.radians(w_['sw']))
    if tip == 'raked': ext = B['S']/2-b; r = 4.; a = 16; h = r*(1-math.cos(math.radians(a)))+max(.02, (ext/.93-r*math.sin(math.radians(a))))*tn(a); tip = dict(h=h, r=r, ang=a, c=.22, sw=54, grey=True)
    if tip == 'fence': tip = dict(h=.25, r=.6, ang=30, c=.7, sw=40, grey=True, fence=(1.35, 1.0))
    z = W['y']*R; ld = lambda x: le+(x-x0)*tLE; base = {'a': 2.37, 'n': 2.53, 'long': 2.37}[ek]; kk = E['d']/base; cl = {'A388': 1.9, 'A343': 1.05, 'B77W': .95}.get(name, E['cl'])
    if E.get('rear'): engs = [dict(x=Rw+E['d']/2+.42, s=E['rear']['z']-.9, z=Hc+E['rear']['y']*R, rear=True)]
    else: engs = [dict(x=x, s=ld(x)-(3.35 if ek != 'long' else 3.0)*kk, z=cl+E['d']/2+(x-E['x'][0])*tn(W['dih'])) for x in E['x']]
    if m and 'eng' in m: engs = [dict(x=x, s=s, z=Hc+z, d=d, rear=bool(E.get('rear'))) for s, x, z, d in m['eng']]
    # tail surfaces
    topz = R*.97+Hc; vh = B['H']-topz; te = V.get('te', .4); fle = L-te-V['ct']-vh*tn(V['sw']); tee = H.get('tee')
    hx = .45*R; hle = L-H['z']+hx*tn(H['sw']); u = np.interp(hle+H['c']*.4, [p[0] for p in tail], [(p[1]+p[2])/2 for p in tail])
    hs = dict(le=hle, x0=hx, c=H['c']*.94, ct=H['ct'], half=H['s']/2, sw=H['sw'], dih=H['dih'], z=float(u)+.07*R)
    if tee: hs = dict(le=fle+vh*tn(V['sw'])+.05+.12*tn(H['sw']), x0=.12, c=H['c'], ct=H['ct'], half=H['s']/2, sw=H['sw'], dih=H['dih'], z=B['H']-Hc-.10)
    # cockpit glazing from the family template
    ck = dict(copy.deepcopy(STYLE[N['style']])); z0, hh, xo = zb-.02, (zt-zb)*.70, N['xo']; ck.update(front=[(.05, z0-.02), (xo, z0), (xo-N['taper'], z0+hh), (.05, z0+hh-.01)], rel=(z0, hh), radome=sb*.62)
    # cabin
    d0 = max(B['doors'][0], sb+2.0+(1.25 if fam != 'crj' else 1.0)+.55); D = [d0]+B['doors'][1:]; dw, dh = (1.07, 1.93) if wide else (.80, 1.83) if fam == 'a220' else (.74, 1.78); mid = D[1:-1]; exits = []
    if fam == 'crj': D = D[:1]
    if not wide and mid: exits = [(m, .52, .98, dz-.08) for m in mid]; D = [D[0], D[-1]]
    if fam in ('ejet', 'crj'): exits = [(le+W['cr']*k, .50, .92, dz-.05) for k in ((.30, .50) if fam == 'crj' else (.38,))]
    rows = [dict(z=win[0], a=D[0]+dw/2+.55, b=min(B['win']['rows'][0][2], D[-1]+(3 if wide else -.8) if len(D) > 1 else 99))]; doors = [(d, dw, dh, dz) for d in D]
    if B.get('ud'): rows.append(dict(z=2.05, a=8.6, b=61.5)); doors += [(d, dw, dh, 1.98) for d in B['ud']]
    cr = W['cr']; mg = dict(s=G['nz']+G['wb'], x=gx, d=G['dm'], doors=True, w=G['w'])
    if G.get('c'): mg['centre'] = G['c'][1]
    if G.get('b'): mg['body'] = G['b']
    P = dict(L=L, Lf=Lf, Hc=Hc, H=B['H'], tip=N['tip'], nose=pts, tail=tail, fair=dict(s=(le-.41*cr, le+.115*cr, le+1.2*cr, le+1.85*cr), z=-.483*R, hw=1.043*Rw, hh=.615*R, n=3.2),
      wing=dict(le=le, x0=x0, cr=cr, ct=W['ct'], sw=math.degrees(math.atan(tLE)), b=b, xk=xk, tek=tek, z=z, dih=W['dih'], glove=0, tr=.145, tt=.105, inc=3., tw=-1.), wl=tip,
      eng=dict(d=E['d'], k=ek, n=blades, chev=name == 'B789'), engs=engs, fin=dict(le=fle, c=V['c'], ct=V['ct'], sw=V['sw'], fil=(.27*V['c'], .09*V['c']) if fam != 'crj' else (2.6, .9)), hs=hs, tee=tee,
      ng=dict(s=G['nz'], d=G['dn']), mg=mg, win=dict(p=B['win']['p'], w=win[1], h=win[2], rows=rows), doors=doors, exits=exits, cargo=[(c, 2.7 if wide else 1.25, 1.7 if wide else .95, -.52*R) for c in (B['cg'] if fam != 'crj' else [L*.70])], cockpit=ck,
      aile=(q(13.2), q(16.75)), flapEnd=q(13.1), slats=[(q(a), q(c)) for a, c in A320['slats']], spo=[(q(a), q(c)) for a, c in A320['spo']], ftf=[xk]+[q(x) for x in ((9.0, 12.0) if not wide else (8.6, 10.8, 12.8))])
    if m: apply(P, name, m, B, wide)
    return P

def apply(P, name, m, B, wide):
    if 'prof' in m: q = ME.profile(name, B['W']); P.update(nose=q['nose'], tail=q['tail'], tip=q['tip'], Lf=q['Lf'])
    if 'top' in m: P.update(ME.outline(m, B['W']))
    if 'cabin' in m: d, a, z = m['cabin']; P['doors'][0] = (d,)+tuple(P['doors'][0][1:]); P['win']['rows'][0].update(a=a, z=z)
    if 'H' in m: P['H'] = m['H']
    if 'fin' in m:
        f = ME.fin(m, B['Hf']/4.1); P['fin'].update(f); x, a, b, sl, half, ct = m['stab']; z = np.interp(a+(b-a)*.4, [t[0] for t in P['tail']], [(t[1]+t[2])/2 for t in P['tail']])+.05*B['Hf']
        P['hs'].update(x0=x, le=a, c=b-a, ct=ct, half=half, sw=math.degrees(math.atan(sl)), z=P['H']-P['Hc']-.10 if P.get('tee') else float(z))
        P['ng']['s'] = m['ng']; P['mg']['s'] = m['mg']; D = P['doors'][0]; P['doors'] = [(d, D[1], D[2], m['dz']) for d in m['doors']]; E = (P['exits'] or [(0, .52, .98)])[0]; P['exits'] = [(e, E[1], E[2], m['dz']-.06) for e in m.get('exits', [])]
        z, p, a, b, w, h = m['win']; P['win'] = dict(p=p, w=w, h=h, rows=[dict(z=z, a=a, b=b)]); C = P['cargo'][0]; P['cargo'] = [(c,)+tuple(C[1:]) for c in m['cargo']]
    if 'panes' in m:
        K = P['cockpit']; K.pop('rel', None); K.update(m['panes']); K['radome'] = m['panes']['fs'][0]*.55

def lerp(a, b, t): return a+(b-a)*t

def stretch(S, fwd, total, exits, doors):
    """plugs ahead of the wing and total change of length"""
    P = copy.deepcopy(S); P['L'] += total; P['Lf'] += total; P['tail'] = [(s+total,)+tuple(r) for s, *r in S['tail']]; P['fair']['s'] = tuple(s+fwd for s in S['fair']['s']); P['wing']['le'] += fwd; P['fin']['le'] += total; P['hs']['le'] += total; P['mg']['s'] += fwd
    for e in P.get('engs') or [P['eng']]: e['s'] += fwd
    for r in P['win'].get('rows') or [P['win']]: r['b'] += total
    P['exits'] = exits; P['doors'] = [S['doors'][0]]+doors+[(S['doors'][1][0]+total,)+S['doors'][1][1:]]; a, b = S['cargo']; P['cargo'] = [(a[0]+(1.7 if total > 3 else 0),)+tuple(a[1:]), (b[0]+total*.8,)+tuple(b[1:])]
    return P

def add_all(SPEC):
    """A320 family and 737-800 corrected with the measured drawings, everything else generated"""
    A = SPEC['A320']; q = ME.profile('A321', 3.95); A.update(nose=q['nose'], tail=[(s-6.94, *r) for s, *r in q['tail']], tip=q['tip'], Lf=q['Lf']-6.94); A['cockpit'].pop('s1'); A['cockpit'].update(ME.AB, radome=1.0)
    A['eng']['s'] = 11.2; A['fin'].update(le=29.65, c=5.55, ct=1.84, sw=40.3); A['hs'].update(le=32.26, c=3.55, ct=1.24, sw=32.5); A['win'].update(b=28.9); A['doors'] = [(5.07, .84, 1.95, .55), (29.68, .84, 1.95, .68)]
    N = SPEC['A20N']; keep = dict(N['eng'], s=10.95); N.update(copy.deepcopy({k: v for k, v in A.items() if k != 'eng'})); N['eng'] = keep
    V = SPEC['B738']; V['Hc'] = 3.08; V['wing'].update(le=15.76, cr=5.67, ct=1.17, sw=27.3, xk=5.5, tek=.01, glove=.64); V['eng'].update(s=13.35, z=1.52); V['fin'].update(le=31.85, c=5.25, ct=1.25, sw=36.4); V['hs'].update(le=33.2, c=4.3, ct=1.42); V['mg']['s'] = 19.65; V['ng']['s'] = 3.95
    V['doors'] = [(5.12, .86, 1.83, .48), (30.55, .76, 1.65, .56)]; V['exits'] = [(16.7, .51, .97, .36), (17.8, .51, .97, .36)]; V['win'].update(b=29.8); V['cargo'] = [(8.6, 1.22, .89, -1.05), (28.1, 1.22, .84, -.95)]
    nx = lambda s: (s, .54, 1.04, .46); d2 = lambda s: (s, .84, 1.9, .55)
    SPEC['A319'] = stretch(A, -1.6, -3.73, [nx(12.85)], []); SPEC['A321'] = stretch(A, 4.27, 6.94, [], [d2(13.9), d2(24.85)]); SPEC['A21N'] = copy.deepcopy(SPEC['A321']); SPEC['A21N']['eng'] = dict(SPEC['A20N']['eng'], s=10.95+4.27)
    for n in F:
        if n != 'E195': SPEC[n] = make(n, A)
    E = SPEC['E190']; SPEC['E195'] = stretch(E, .81, 2.41, [(e[0]+.81,)+e[1:] for e in E['exits']], [])
