"""Tileable 3D noise for the volumetric clouds: R = puffy base shape (Perlin-Worley), G = fine Worley detail. Output: models/himmel/wolken.gz, 64^3 x 2 bytes"""
import numpy as np, gzip, sys
N = 64; r = np.random.default_rng(7); g = (np.arange(N)+.5)/N
def worley(k):
    P = r.random((k, k, k, 3)); X = np.stack(np.meshgrid(g, g, g, indexing='ij'), -1)*k; C = np.floor(X).astype(int); d = np.full((N,)*3, 9.)
    for o in np.ndindex(3, 3, 3):
        c = C+np.array(o)-1; q = P[c[..., 0] % k, c[..., 1] % k, c[..., 2] % k]+c; d = np.minimum(d, ((q-X)**2).sum(-1))
    return 1-np.clip(np.sqrt(d), 0, 1)
def perlin(k):
    G = r.normal(size=(k, k, k, 3)); G /= np.linalg.norm(G, axis=-1, keepdims=True); X = np.stack(np.meshgrid(g, g, g, indexing='ij'), -1)*k; C = np.floor(X).astype(int); f = X-C; u = f*f*f*(f*(f*6-15)+10); s = 0
    for o in np.ndindex(2, 2, 2):
        o = np.array(o); c = (C+o) % k; w = np.prod(np.where(o, u, 1-u), -1); s = s+w*(G[c[..., 0], c[..., 1], c[..., 2]]*(f-o)).sum(-1)
    return s
n = lambda a: (a-a.min())/(a.max()-a.min())
p = n(perlin(4)+.5*perlin(8)+.25*perlin(16)); w = .625*worley(4)+.25*worley(8)+.125*worley(16)
base = n(np.clip((p-(w.max()-w)*.75)/(1-(w.max()-w)*.75), 0, 1)*.6+w*.4); det = n(.625*worley(8)+.25*worley(16)+.125*worley(32))
a = (np.stack([base, det], -1).transpose(2, 1, 0, 3)*255).astype(np.uint8); open(sys.argv[1], 'wb').write(gzip.compress(a.tobytes(), 9)); print(a.shape, base.mean(), det.mean())
