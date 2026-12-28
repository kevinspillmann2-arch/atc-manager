"""python sync_game.py  -  copies the dimensions the game needs (height, wing, gear, engines, doors) into ../../models3d.js"""
import os, re, sys
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H); import aircraft as A
def sill(P):  # lower edge of the forward cargo door: height above the ground, half width of the hull there
    s, w, h, z = P['cargo'][0]; import numpy as np; c = A.Craft.__new__(A.Craft); n = next(k for k, v in A.SPEC.items() if v is P); c = A.Craft(n); return P['Hc']+z-h/2, float(c.fus(s, c.th_at(s, z-h/2))[0])
p = os.path.join(H, '../../models3d.js'); s = open(p).read()
for n, P in A.SPEC.items():
    i = s.index(' '+n+':{L:'); j = s.index('cg:[', i); t = s[i:j]; Hf = float(re.search(r'Hf:([\d.]+)', t)[1])
    def sub(pat, v):
        global t
        t, k = re.subn(pat, lambda m: m[1]+v, t, count=1); assert k, (n, pat)
    W = P['win'].get('rows') or [dict(z=P['win']['z'], a=P['win']['a'], b=P['win']['b'])]; E = P.get('engs') or [P['eng']]; w = P['wing']
    sub(r'(c0:)[\d.]+', '%.2f' % (P['Hc']-Hf/2)); sub(r'(wing:\{le:)[\d.]+', '%.2f' % w['le']); sub(r'(wing:\{le:[\d.]+,cr:)[\d.]+', '%.2f' % w['cr'])
    sub(r'(gear:\{nz:)[\d.]+,wb:[\d.]+', '%.2f,wb:%.2f' % (P['ng']['s'], P['mg']['s']-P['ng']['s'])); sub(r'(rows:\[\[)[-\d.]+,[\d.]+,[\d.]+', '%.2f,%.1f,%.1f' % (W[0]['z']/(Hf/2), W[0]['a'], W[0]['b']))
    if not E[0].get('rear'): sub(r'(eng:\{x:\[)[^\]]*', ','.join('%.2f' % e['x'] for e in E))
    sub(r'(doors:\[)[^\]]*', ','.join('%.2f' % d for d in sorted([d[0] for d in P['doors'] if d[3] < 1]+[d[0] for d in P['exits']])))
    k = s.index(']', j); s = s[:i]+t+'cg:['+','.join('%.1f' % c[0] for c in (P['cargo'] if len(P['cargo']) > 1 else P['cargo']*2))+re.sub(r'^\],cs:\[[^\]]*', ']', s[k:]).replace(']', '],cs:[%.2f,%.2f]' % sill(P), 1)
open(p, 'w').write(s)
