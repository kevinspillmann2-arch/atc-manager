"""python normalen.py ../../models/flughafen  -  normal maps (*_n.webp) of facades f* and roofs r*: glass lies behind its frame, joints and ribs come from the drawing"""
import sys, os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G
D = sys.argv[1]
for n in [f'f{i}' for i in (0, 1, 2, 3, 4, 5, 6, 8)]+[f'r{i}' for i in range(7)]:
    a = np.asarray(Image.open(f'{D}/{n}.webp').convert('L'), float)/255; o = Image.open(f'{D}/{n}_g.webp').convert('RGB').resize(a.shape[::-1]); r = np.asarray(o, float)[..., 1]/255
    glass = G((r < .28).astype(float), 1.1, mode='wrap'); fine = a-G(a, 9, mode='wrap'); k = {'f2': 5, 'r0': 2.2, 'r1': 3, 'r4': 4, 'r5': 5}.get(n, 2.5)
    h = G(fine, .7, mode='wrap')*k*(1-.85*glass)+(3. if n == 'r6' else -3.5)*glass
    dx = (np.roll(h, -1, 1)-np.roll(h, 1, 1))/2; dy = (np.roll(h, -1, 0)-np.roll(h, 1, 0))/2; v = np.stack([-dx, dy, np.ones_like(h)], -1); v /= np.linalg.norm(v, axis=-1, keepdims=True)
    Image.fromarray(((v*.5+.5)*255).round().astype(np.uint8)).save(f'{D}/{n}_n.webp', quality=78, method=6); print(n, os.path.getsize(f'{D}/{n}_n.webp')//1000, 'kB', 'tilt', round(float(np.abs(v[..., :2]).mean()), 3))
