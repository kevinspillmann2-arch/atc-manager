"""Tree atlas for the 3D view, all self-made: 8 trees (5 leaf trees, 3 conifers), 512 px each, in 4 x 2 cells.
baum.webp   = colour + outline          baum_n.webp = R,G direction of the surface (x, y), B = how much light shines through
Every tree is grown from branches; leaves are small polygons, drawn from back to front."""
import sys, os
import numpy as np
from PIL import Image, ImageDraw
O = sys.argv[1]; S = 1024; C = 512
rng = np.random.default_rng(7)
def tree(kind, w, h, y0, blobs, hue, leaf, n):
    P, N = [], []
    if kind == 'leaf':
        # crown = many overlapping clumps placed on an uneven envelope, so that the outline has bays and gaps
        cs = []
        while len(cs) < blobs:
            i = len(cs); a = i*3.5796+rng.uniform(-.9, .9); t = -.92+1.84*((i*.7548+.31) % 1); r = np.sqrt(1-t*t); q = rng.uniform(.62, .9) if i % 4 else rng.uniform(.15, .5)
            sh = 1 - .28*max(0, t)
            c = np.array([np.cos(a)*r*w*q*sh, y0+h/2+t*h/2*q, np.sin(a)*r*w*q*sh]); cs.append((c, rng.uniform(.20, .36)*min(w, h/2)*(1.15-.35*abs(t))))
        for c, r in cs:
            m = n//blobs; d = rng.normal(size=(m, 3)); d /= np.linalg.norm(d, axis=1)[:, None]
            d[:, 1] = np.where(d[:, 1] < -.6, -d[:, 1]*.8, d[:, 1]); rr = r*rng.uniform(.55, 1.12, m)[:, None]
            p = c+d*rr*np.array([1.1, .92, 1.1]); P.append(p)
            o = (p-np.array([0, y0+h*.42, 0]))/np.array([w, h/2, w]); o /= np.linalg.norm(o, axis=1)[:, None]+1e-6
            N.append(d*.55+o*.75)
    else:
        lay = blobs
        for i in range(lay):
            t = i/(lay-1); y = y0+h*t; R = w*(1-t)**.85*rng.uniform(.85, 1.08)+.01
            for b in range(int(5+9*(1-t))):
                a = rng.uniform(0, 2*np.pi); L = R*rng.uniform(.7, 1.1); m = max(6, int(n/lay/9*(L/w+.25)))
                s = np.sqrt(rng.uniform(0, 1, m)); side = rng.normal(0, .17, m)*L*(1.15-s)
                p = np.stack([np.cos(a)*s*L-np.sin(a)*side, y-s*L*.36+.10*L*s**3+rng.normal(0, .006, m)-abs(side)*.3, np.sin(a)*s*L+np.cos(a)*side], 1); P.append(p)
                N.append(np.stack([np.cos(a)*np.ones(m)*.8, .45+rng.normal(0, .3, m), np.sin(a)*np.ones(m)*.8], 1))
    P = np.concatenate(P); N = np.concatenate(N); N += rng.normal(0, .25, N.shape); N /= np.linalg.norm(N, axis=1)[:, None]
    col = Image.new('RGBA', (S, S), (0, 0, 0, 0)); nor = Image.new('RGBA', (S, S), (0, 0, 0, 0)); dc, dn = ImageDraw.Draw(col), ImageDraw.Draw(nor)
    X = lambda x: S/2+x*S*.98; Y = lambda y: S-y*S*.99
    bark = (74, 62, 50)
    def limb(a, b, r0, r1):
        k = 70
        for i in range(k):
            t = i/(k-1); x = X(a[0]+(b[0]-a[0])*t); y = Y(a[1]+(b[1]-a[1])*t); r = (r0+(r1-r0)*t)*S
            for q in range(5):
                s = -1+q*.5; f = .65+.45*(1-abs(s+.25)); dc.rectangle([x+(s-.3)*r, y-S/130, x+(s+.3)*r, y+S/130], fill=tuple(int(v*f) for v in bark)+(255,))
            dn.rectangle([x-1.3*r, y-S/130, x+1.3*r, y+S/130], fill=(128, 128, 0, 255))
    limb((0, 0), (0, y0+h*(.55 if kind == 'leaf' else .9)), .017 if kind == 'leaf' else .012, .005)
    if kind == 'leaf':
        for c, r in cs: limb((0, max(y0*.8, min(c[1]-.12, y0+h*.45))), (c[0], c[1]), .0045, .0018)
    o = np.argsort(P[:, 2]); P, N = P[o], N[o]
    # leaves deep inside get less light; thin outer ones let the sun through
    e = P/np.array([w, 1, w]); e[:, 1] = (P[:, 1]-(y0+h/2))/(h/2); dep = np.clip(np.linalg.norm(e, axis=1), 0, 1.1)
    if kind != 'leaf': dep = np.clip(np.hypot(P[:, 0], P[:, 2])/(w*(1.02-np.clip((P[:, 1]-y0)/h, 0, 1))+.01), 0, 1.1)
    ao = (.30+.70*np.clip((dep-.25)/.7, 0, 1)**1.3)*(.72+.28*np.clip((P[:, 1]-y0)/h, 0, 1)); thin = np.clip((dep-.45)/.5, 0, 1)
    a = rng.uniform(0, 2*np.pi, len(P)); s = leaf*rng.uniform(.6, 1.35, len(P)); br = rng.normal(1, .13, len(P)); ye = rng.normal(0, .09, len(P))
    base = np.array(hue, float)
    for i in range(len(P)):
        x, y = X(P[i, 0]), Y(P[i, 1]); q = s[i]*S; f = .55+.45*abs(N[i, 2])
        if kind == 'leaf':
            c1, s1 = np.cos(a[i])*q, np.sin(a[i])*q; g = [(x+c1, y+s1), (x-s1*.5*f+c1*.2, y+c1*.5*f+s1*.2), (x-c1, y-s1), (x+s1*.5*f, y-c1*.5*f)]
        else:
            dx = np.sign(P[i, 0]+1e-6)*q*(.4+min(1, abs(P[i, 0])/w)); g = [(x, y), (x+dx, y+q*.75), (x+dx*.35, y+q*1.1), (x-dx*.4, y+q*.6)]
        c = base*ao[i]*br[i]*np.array([1+ye[i], 1, 1-ye[i]]); dc.polygon(g, fill=tuple(int(v) for v in np.clip(c, 0, 255))+(255,))
        n0 = N[i] if N[i, 2] > -.2 else N[i]*np.array([1, 1, -1]); dn.polygon(g, fill=(int(128+127*n0[0]), int(128+127*n0[1]), int(255*thin[i]), 255))
    out = []
    for im in (col, nor):
        A = np.asarray(im, float); al = A[..., 3:]/255; k = A.copy(); k[..., :3] *= al; B = k.reshape(C, 2, C, 2, 4).mean((1, 3)); al = B[..., 3:]/255
        rgb = B[..., :3]/np.maximum(al, 1e-3); m = al[..., 0] > .02
        # carry the colour outwards, otherwise far away trees get dark rims
        from scipy.ndimage import distance_transform_edt as edt
        j = edt(~m, return_distances=False, return_indices=True); rgb = rgb[j[0], j[1]]; out.append((rgb, B[..., 3]))
    return out
T = [('leaf', .40, .80, .17, 46, (104, 124, 58), .0085, 24000), ('leaf', .30, .86, .12, 44, (92, 118, 56), .0080, 22000), ('leaf', .46, .72, .20, 54, (112, 124, 54), .0085, 25000),
     ('leaf', .36, .76, .22, 36, (128, 134, 62), .0075, 15000), ('leaf', .20, .90, .09, 40, (98, 122, 62), .0070, 18000),
     ('nadel', .24, .92, .05, 30, (58, 82, 52), .0110, 13000), ('nadel', .19, .93, .05, 34, (66, 88, 58), .0095, 12000), ('nadel', .27, .80, .17, 20, (78, 94, 60), .0110, 9000)]
W = np.zeros((C*2, C*4, 4), np.uint8); M = np.zeros((C*2, C*4, 3), np.uint8)
for i, t in enumerate(T):
    (c, a), (n, _) = tree(*t); r, k = divmod(i, 4); s = (slice(r*C, r*C+C), slice(k*C, k*C+C)); a = a.copy(); a[:3] = a[:, :3] = a[:, -3:] = 0
    W[s][..., :3] = np.clip(c, 0, 255); W[s][..., 3] = a; M[s] = np.clip(n, 0, 255)
Image.fromarray(W).save(os.path.join(O, 'baum.webp'), quality=88, exact=True); Image.fromarray(M).save(os.path.join(O, 'baum_n.webp'), quality=88)
