"""python masken.py FLAECHEN.pkl  ->  where grass, forest floor, bare soil and hard ground are around the pavement, and how worn the pavement is.
  g_maske.webp   whole map box: R distance to the edge of hard ground (+-10 m), G trees and shrubs, B bare soil / gold fields
  g_ton.webp     soft tint of the vegetation (4 m, averaged over about 25 m)
  g_abnutzung.webp  airport: R tyre marks and rubber, G oil and fuel stains, B age of the surface
The class borders come from a classification of the terrain colours, the pictures themselves are not used."""
import re, sys, pickle, json, os, math
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import map_coordinates, gaussian_filter, distance_transform_edt as edt, median_filter, binary_opening, binary_closing, uniform_filter, zoom
from reg_t import fwd
Image.MAX_IMAGE_PIXELS = None; R0 = os.path.abspath(os.path.dirname(os.path.realpath(__file__))+'/../..')+'/'; O = R0+'models/flughafen/'; G = '/tmp/claude-0/s/014379636380/scratchpad/geo/'
sys.path.insert(0, R0+'tools/flughafen'); D = json.load(open(R0+'data.json'))
def svgmask(cls_fill, w, h, x0, y0, px):
    """rasterise roads and parking of the vector map"""
    S = open(R0+'map.svg').read(); im = Image.new('L', (w, h)); d = ImageDraw.Draw(im); T = lambda P: [((x-x0)/px, (y-y0)/px) for x, y in P]
    src = open(R0+'tools/flughafen/linien.py').read(); ns = {}; i = src.index('def flat'); exec('import re,math\nimport numpy as np\n'+src[i:src.index('# -----', i)], ns); flat, att = ns['flat'], ns['att']
    for c in cls_fill:
        i = S.find(f'<g class="{c}"'); b = S[i:S.find('</g>', i)]
        for m in re.finditer(r'<path([^>]*?)/?>', b):
            for P, cl in flat(att(m.group(1), 'd'), .3):
                if c == 'rd': w_ = float(att(m.group(1), 'stroke-width', '5'))/px; d.line(T(P), fill=255, width=max(1, round(w_)), joint='curve')
                elif len(P) > 2: d.polygon(T(P), fill=255)
    return np.asarray(im) > 0
def box():
    px = .8; w, h = 7375, 8750; ys, xs = np.mgrid[0:h//2, 0:w//2]; M = np.load(G+'m2022.npy', mmap_mode='r'); A = np.zeros((h//2, w//2, 3), np.float32); E, N = fwd(xs*1.6-2599.2, ys*1.6-3999.2); c = [(1261000-N)/.8-.5, (E-2681000)/.8-.5]
    for i in range(3): A[..., i] = map_coordinates(uniform_filter(np.asarray(M[..., i]).astype(np.float32), 2), c, order=1, mode='nearest')
    l = A.mean(2); sat = A.max(2)-A.min(2); gn = A[..., 1]-np.maximum(A[..., 0], A[..., 2]); half = lambda k: np.asarray(Image.open(G+f'k_{k}8.png'))
    red = lambda a: (np.asarray(Image.fromarray(a).resize((w//2, h//2), Image.BOX))); pav = red(half('p')[..., 3]) > 110; rw = red(half('r')[..., 3]) > 110; bld = red(half('b') if half('b').ndim == 2 else half('b')[..., 3]) > 110
    ds, dt = np.load(G+'dsm.npy', mmap_mode='r'), np.load(G+'dtm.npy', mmap_mode='r'); hh = map_coordinates(np.asarray(ds)-np.asarray(dt), [(1261000-N)/2-.5, (E-2681000)/2-.5], order=1, mode='nearest')
    lm = median_filter(l, 3); sm = median_filter(sat, 3); g_ = median_filter(gn, 3); hard = (sm < 27) & (lm > 82) & (g_ < 9) & (hh < 3); hard = binary_opening(hard, iterations=1); hard = binary_closing(hard, iterations=2); dp = edt(~(pav | rw))*1.6; hard &= dp > 14  # on the airfield only the drawn pavement counts
    road = svgmask(('rd', 'pr'), w//2, h//2, -2600, -4000, 1.6); hard = hard | road | pav | rw | (bld & (dp > 3)); out = (c[0] > M.shape[0]-12) | (c[0] < 12) | (c[1] < 12) | (c[1] > M.shape[1]-12); hard = np.where(out, road | pav | rw, hard); hh = np.where(out, 0, hh)
    hs = gaussian_filter(hard.astype(np.float32), 1.1) > .5; hs |= road
    s = np.clip((edt(hs)-edt(~hs))*1.6/10*127+128, 0, 255); s = gaussian_filter(s, .8)
    tree = gaussian_filter(((hh > 2.5) & ~bld & (g_ > -6)).astype(np.float32), 3); veg = ~hs & (hh < 2.5); bare = np.clip((A[..., 0]-A[..., 1]+2)/22, 0, 1)*np.clip((l-70)/40, 0, 1); W = gaussian_filter(veg.astype(np.float32), 5)+1e-4; bare = gaussian_filter(bare*veg, 5)/W
    Q = Image.fromarray(np.stack([s, np.clip(tree*255, 0, 255), np.clip(bare*255, 0, 255)], -1).astype(np.uint8)).resize((4096, 4860), Image.BICUBIC); Q.save(O+'g_maske.webp', quality=86, method=6); Q.resize((2048, 2430), Image.LANCZOS).save(O+'g_maske_s.webp', quality=84, method=6)
    v = veg & (tree < .4) & (dp > 4); t = [None]*3
    for i in range(3):
        a = np.where(v, A[..., i], 0); n = v.astype(np.float32); r = 0; q = 0
        for sg, k in ((7, 1), (30, .02), (120, .0005)): r = r+k*gaussian_filter(a, sg); q = q+k*gaussian_filter(n, sg)
        t[i] = r/np.maximum(q, 1e-9)
    T = np.stack(t, -1)[::3, ::3]; Image.fromarray(T.clip(0, 255).astype(np.uint8)).save(O+'g_ton.webp', quality=88, method=6)
    P = pav & ~rw; print('colours: grass', [round(float(np.median(A[..., i][v & (dp < 150) & (dp > 10)]))) for i in range(3)], 'asphalt/concrete', [round(float(np.median(A[..., i][P]))) for i in range(3)], 'runway', [round(float(np.median(A[..., i][rw]))) for i in range(3)]); f = pickle.load(open(sys.argv[1], 'rb'))
    im = Image.new('L', (w//2, h//2)); d = ImageDraw.Draw(im)
    for k, g in f['keep']:
        for q in (g.geoms if hasattr(g, 'geoms') else [g]):
            if q.geom_type == 'Polygon': d.polygon([((x+2600)/1.6, (y+4000)/1.6) for x, y in q.exterior.coords], fill=1 if k == 'pa' else 2)
    k = np.asarray(im)*(~rw); print({n: [round(float(np.median(A[..., i][k == c]))) for i in range(3)] for n, c in (('asphalt', 1), ('concrete', 2))})
def wear():
    x0, y0, px = -1200, -2950, 1.25; w, h = 2560, 4544; K = 2; I = lambda: Image.new('F', (w*K, h*K)); T = lambda P: [((x-x0)/px*K, (y-y0)/px*K) for x, y in P]; f = pickle.load(open(sys.argv[1], 'rb')); r = np.random.default_rng(8); small = lambda im: np.asarray(im.resize((w, h), Image.BOX))
    src = open(R0+'tools/flughafen/linien.py').read(); ns = {}; i = src.index('def flat'); exec('import re,math\nimport numpy as np\n'+src[i:src.index('# -----', i)], ns); flat, att = ns['flat'], ns['att']; S = open(R0+'map.svg').read()
    # tyre tracks: along the centre lines of the taxi routes (yellow .55 lines and the stand lines)
    tr = np.zeros((h, w), np.float32); j = S.find('<g stroke-linecap="butt"'); taxi = S[j:S.find('</g>', j)]; j = S.find('<g class="yl"', S.find('id="signs"')); L = [(P, 1.) for m in re.finditer(r'<path class="yl"([^>]*?)/?>', taxi) if float(att(m.group(1), 'stroke-width', '0')) in (.55, .6) for P, _ in flat(att(m.group(1), 'd'), .2)]+[(P, .8) for m in re.finditer(r'<path([^>]*?)/?>', S[j:S.find('</g>', j)]) for P, _ in flat(att(m.group(1), 'd'), .2)]
    nd = D['N']; L += [([nd[e[0]][:2] if isinstance(e, list) else nd[e['a']][:2], nd[e[1]][:2] if isinstance(e, list) else nd[e['b']][:2]], 1.) for e in D['E']]
    print('taxi lines', len(L))
    for off, ww, a in ((-3.6, 1.6, .5), (3.6, 1.6, .5), (0, 1.0, .35), (0, 9., .30), (0, 16., .16)):
        im = I(); d = ImageDraw.Draw(im)
        for P, s in L:
            P = np.array(P, float); q = np.diff(P, axis=0); l = np.hypot(*q.T); ok = l > .01; P = P[np.r_[True, ok]]; q = q[ok]/l[ok][:, None]
            if len(P) < 2: continue
            n = np.c_[-q[:, 1], q[:, 0]]; m = np.vstack([n[:1], n])+np.vstack([n, n[-1:]]); m /= np.maximum(np.hypot(*m.T), .3)[:, None]; d.line(T(P+m*off), fill=s, width=max(1, round(ww/px*K)), joint='curve')
        tr = np.maximum(tr*1., 0)+gaussian_filter(small(im), .9 if ww < 3 else 3.)*a
    ys, xs = np.mgrid[0:h, 0:w]; X, Y = xs*px+x0, ys*px+y0; nz = lambda s, o=1: gaussian_filter(r.normal(size=(h, w)).astype(np.float32), s)*s*3.5*o; tr *= np.clip(.85+.35*nz(18), .3, 1.4)
    oil = np.zeros((h, w), np.float32); im = I(); d = ImageDraw.Draw(im)
    for s in D['S']:
        (sx, sy), hd = s['p'], math.radians(s['h']); u = (math.sin(hd), -math.cos(hd)); v = (math.cos(hd), math.sin(hd))
        for a, b, rad, k in ((0, 0, 2.2, .5), (-2, 5.6, 1.6, .7), (-2, -5.6, 1.6, .7), (8, 0, 1.2, .5), (-9, 2.8, 1.5, .6), (-9, -2.8, 1.5, .6)):
            for _ in range(5): q = rad*r.uniform(.2, .8); x, y = (sx+u[0]*a+v[0]*b+r.normal(0, rad), sy+u[1]*a+v[1]*b+r.normal(0, rad)); (px_, py_), = T([(x, y)]); q = q/px*K; d.ellipse([px_-q, py_-q, px_+q, py_+q], fill=k*r.uniform(.4, 1))
    oil = gaussian_filter(small(im), .8); age = .5+.17*nz(40)+.12*nz(9)
    Image.fromarray(np.stack([np.clip(tr*190, 0, 255), np.clip(oil*230, 0, 255), np.clip(age*255, 0, 255)], -1).astype(np.uint8)).save(O+'g_abnutzung.webp', quality=82, method=6)
if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor as PE
    with PE(2) as p: [q.result() for q in (p.submit(box), p.submit(wear))]
    os.system(f'ls -la {O}g_*')
