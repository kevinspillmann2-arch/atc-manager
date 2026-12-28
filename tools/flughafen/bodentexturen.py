"""python bodentexturen.py  ->  models/flughafen/b_*.webp : self-made tiling ground textures. RGB = colour (mean 128 grey, the shader sets the real colour), alpha-free; *_n = normal map.
asphalt 4 x 4 m, concrete 5 x 5 m (one surface without joints), grass 5 x 5 m, soil 6 x 6 m"""
import os, sys, numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, zoom
from scipy.spatial import cKDTree
from concurrent.futures import ProcessPoolExecutor as PE
O = os.path.abspath(os.path.dirname(__file__)+'/../../models/flughafen')+'/'; N = 1024
def noise(r, beta, lo=1, hi=1e9):
    """tiling noise with spectrum 1/f^beta between two frequencies"""
    f = np.hypot(*np.meshgrid(np.fft.fftfreq(N)*N, np.fft.fftfreq(N)*N)); a = np.where((f >= lo) & (f <= hi), 1/np.maximum(f, 1)**beta, 0); v = np.fft.ifft2(np.fft.fft2(r.normal(size=(N, N)))*a).real; return (v-v.mean())/v.std()
def save(n, rgb, h, k):
    rgb = rgb*(128/rgb.reshape(-1, 3).mean(0)); Image.fromarray(np.clip(rgb, 0, 255).round().astype(np.uint8)).save(O+f'b_{n}.webp', quality=84, method=6)
    dx = (np.roll(h, -1, 1)-np.roll(h, 1, 1))*k; dy = (np.roll(h, -1, 0)-np.roll(h, 1, 0))*k; l = np.sqrt(dx*dx+dy*dy+1); Image.fromarray(np.stack([(-dx/l*.5+.5)*255, (-dy/l*.5+.5)*255, (1/l*.5+.5)*255], -1).clip(0, 255).astype(np.uint8)).save(O+f'b_{n}_n.webp', quality=82, method=6); print(n, rgb.std(), os.path.getsize(O+f'b_{n}.webp')//1024, os.path.getsize(O+f'b_{n}_n.webp')//1024)
def stones(r, n, jitter=1):
    P = r.random((n, 2))*N; T = cKDTree(P, boxsize=N); g = np.stack(np.meshgrid(np.arange(N)+.5, np.arange(N)+.5), -1).reshape(-1, 2); d, i = T.query(g, k=2); return d[:, 0].reshape(N, N), d[:, 1].reshape(N, N), i[:, 0].reshape(N, N)
def asphalt():
    r = np.random.default_rng(1); d0, d1, i = stones(r, 36000); e = np.clip((d1-d0)/2.4, 0, 1); q = r.normal(size=36000); tone = np.where(r.random(36000) < .10, r.uniform(18, 62, 36000), q*11)[i]; warm = (r.normal(size=36000)*4)[i]
    h = e*.8+.25*(r.random(36000)[i])*e; b = 112+tone*e-(1-e)*30+noise(r, 1.1, 2, 60)*4.5+noise(r, 0, 100)*3; pore = (noise(r, .3, 40, 260) > 2.1); b = np.where(pore, b-34, b); h = np.where(pore, h-.7, h)
    save('asphalt', np.stack([b+warm, b+warm*.3, b-warm*.8], -1), gaussian_filter(h, .7, mode='wrap'), .95)
def beton():
    r = np.random.default_rng(2); b = 128+noise(r, 1.5, 1, 40)*3.6+noise(r, .5, 20, 400)*5+noise(r, 0, 150)*4; f = np.fft.fft2(r.normal(size=(N, N))); fx, fy = np.meshgrid(np.fft.fftfreq(N)*N, np.fft.fftfreq(N)*N); br = np.fft.ifft2(f*np.exp(-(fx/7)**2)*((abs(fy) > 20) & (abs(fy) < 330))).real; br /= br.std(); b += br*3.6
    pit = noise(r, .4, 60, 340); k = pit > 2.7; b = np.where(k, b-38, b); d0, _, i = stones(r, 5200); s = (d0 < r.uniform(.3, 2.6, 5200)[i])*r.normal(0, 16, 5200)[i]; b += s*.8; c = noise(r, 1.8, 1, 10)*.6
    save('beton', np.stack([b+1.5+c, b, b-3-c], -1), gaussian_filter(br*.12-k*.9+noise(r, 0, 120)*.10, .7, mode='wrap'), .8)
def blades(seed, n, col, L, soil):
    r = np.random.default_rng(seed); K = 2; W = N*K; im = Image.new('RGB', (W, W), tuple(soil)); d = ImageDraw.Draw(im); hi = Image.new('L', (W, W), 20); dh = ImageDraw.Draw(hi); C = np.array(col, float); den = noise(r, 1.4, 1, 14)
    for j in range(n):
        x, y = r.random(2)*W; a = r.random()*2*np.pi; l = r.uniform(*L)*K*(1+.25*den[int(y/K) % N, int(x/K) % N]); t = j/n; c = C[r.integers(len(C))]*(.50+.62*t)*r.uniform(.85, 1.15); c = tuple(int(v) for v in np.clip(c, 0, 255)); b = a+r.normal(0, .5); p = [(x, y), (x+np.cos(a)*l*.55, y+np.sin(a)*l*.55), (x+np.cos(a)*l*.55+np.cos(b)*l*.45, y+np.sin(a)*l*.55+np.sin(b)*l*.45)]; w = r.choice([2, 2, 3])
        for ox in ((0, -W) if x > W-l*1.2 else (0, W) if x < l*1.2 else (0,)):
            for oy in ((0, -W) if y > W-l*1.2 else (0, W) if y < l*1.2 else (0,)): P = [(u+ox, v+oy) for u, v in p]; d.line(P, fill=c, width=int(w)); dh.line(P, fill=int(60+190*t), width=int(w))
    return r, np.asarray(im.resize((N, N), Image.BOX)).astype(float), np.asarray(hi.resize((N, N), Image.BOX)).astype(float)/255
def gras():
    r, A, h = blades(3, 150000, [(112, 138, 62), (98, 126, 52), (128, 146, 70), (88, 116, 48), (150, 152, 86), (170, 160, 104), (104, 134, 60)], (9, 30), (62, 58, 38)); A *= 1+.05*noise(r, 1.5, 1, 9)[..., None]; A = A.mean(2, keepdims=True)*(.8+.2*A/A.mean(2, keepdims=True)*A.mean()/A.reshape(-1, 3).mean(0)); save('gras', A, gaussian_filter(h, .8, mode='wrap'), 2.6)
def erde():
    r = np.random.default_rng(4); d0, d1, i = stones(r, 9000); e = np.clip((d1-d0)/3, 0, 1); h = noise(r, 1.15, 2, 300); b = 120+h*15+e*r.normal(0, 9, 9000)[i]; k = (d0 < r.uniform(0, 5, 9000)[i]) & (r.random(9000)[i] < .30); b = np.where(k, b+26, b); save('erde', np.stack([b*1.10, b, b*.84], -1), gaussian_filter(h*.35+k*.5, 1, mode='wrap'), 1.1)
def go(f): globals()[f]()
if __name__ == '__main__':
    with PE(4) as p: list(p.map(go, sys.argv[1:] or ['asphalt', 'beton', 'gras', 'erde']))
