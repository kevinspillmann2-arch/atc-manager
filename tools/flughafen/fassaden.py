"""python fassaden.py OUT  -  procedural facade and tree textures for the Zürich airport scene.
Colour in <name>.webp, reflection in <name>_g.webp (green = roughness, blue = metalness)."""
import sys, os, numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter
O = sys.argv[1]; N = 1024; rng = np.random.default_rng(4)
def noise(s, k=1.): a = gaussian_filter(rng.normal(size=(N, N)), s, mode='wrap'); return a/a.std()*k
def save(name, img, rough, metal):
    Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(os.path.join(O, name+'.webp'), quality=82)
    g = np.zeros((N, N, 3)); g[..., 1] = rough*255; g[..., 2] = metal*255; Image.fromarray(np.clip(g, 0, 255).astype(np.uint8)).resize((512, 512), Image.BOX).save(os.path.join(O, name+'_g.webp'), quality=80)
def base(c, n=2.5): return np.ones((N, N, 3))*c+(noise(60, n)+noise(1.2, n*.5))[..., None]
def rect(a, x0, y0, x1, y1, c): a[int(y0):int(y1), int(x0) % N if x0 >= N else int(max(0, x0)):int(x1)] = c
Y, X = np.mgrid[0:N, 0:N]
def glazing(cols, rows, mull, spandrel, tint, frame, dark=.55, blinds=.12):
    """curtain wall: individually toned panes, mullions, floor slabs, a hint of the lit interior behind"""
    a = np.zeros((N, N, 3)); r = np.full((N, N), .10); m = np.full((N, N), .82); w, h = N/cols, N/rows
    for j in range(rows):
        for i in range(cols):
            x0, x1, y0, y1 = round(i*w), round((i+1)*w), round(j*h), round((j+1)*h); v = np.linspace(1.12, .82, y1-y0)[:, None, None]; k = 1+rng.normal()*.07
            a[y0:y1, x0:x1] = np.array(tint)*v*k; r[y0:y1, x0:x1] = .07+rng.random()*.07
            if rng.random() < blinds: b = y0+int((y1-y0)*rng.uniform(.3, .75)); a[y0:b, x0:x1] = np.array([168, 170, 166])*(1+.04*np.sign(np.sin(np.arange(b-y0)*1.3)))[:, None, None]; r[y0:b, x0:x1] = .5; m[y0:b, x0:x1] = .15
            elif rng.random() < .25: a[y1-int((y1-y0)*.3):y1, x0:x1] *= .7
    for j in range(rows+1):
        y = round(j*h); s = int(spandrel); a[max(0, y-s//2):y+s//2+1] = np.array(frame)*.94; r[max(0, y-s//2):y+s//2+1] = .45; m[max(0, y-s//2):y+s//2+1] = .5; a[min(N-1, y+s//2):min(N, y+s//2+3)] *= .55
    for i in range(cols+1): x = round(i*w); a[:, max(0, x-mull):x+mull] = frame; r[:, max(0, x-mull):x+mull] = .4; m[:, max(0, x-mull):x+mull] = .55; a[:, min(N-1, x+mull):min(N, x+mull+2)] *= .7
    return a+noise(40, 1.5)[..., None], r, m
# 0 docks and airside centre: tall panes; 1 terminal and offices: ribbon windows in light cladding; 3 The Circle: dark fins
save('f0', *glazing(8, 3, 4, 26, (74, 98, 112), (188, 194, 197)))
a = base((196, 197, 194)); r = np.full((N, N), .62); m = np.zeros((N, N))
for j in range(3):
    y0 = int(j*N/3+95); y1 = y0+175
    for i in range(8):
        x0, x1 = i*128+5, i*128+123; t = np.array([58, 74, 84])*(1+rng.normal()*.12); a[y0:y1, x0:x1] = t*np.linspace(1.25, .8, y1-y0)[:, None, None]; r[y0:y1, x0:x1] = .10; m[y0:y1, x0:x1] = .8
        if rng.random() < .3: b = y0+int(175*rng.uniform(.25, .9)); a[y0:b, x0:x1] = (186, 186, 180); r[y0:b, x0:x1] = .55; m[y0:b, x0:x1] = 0
    a[y0-9:y0] = (120, 126, 130); a[y1:y1+7] = (222, 223, 221); a[y1+7:y1+14] *= .72
for i in range(4): a[:, i*256:i*256+3] *= .72
for j in range(3): a[int(j*N/3)+20:int(j*N/3)+23] *= .75
save('f1', a, r, m)
save('f3', *glazing(20, 5, 5, 14, (46, 60, 70), (138, 143, 146), blinds=.05))
# 2 hangars: trapezoidal steel sheet; 4 logistics: sandwich panels, gates and dock levellers in the lowest strip
s = np.abs(((X/16) % 1)-.5)*2; a = base((176, 183, 188), 2)*(.84+.22*np.clip(s*2.2-.5, 0, 1))[..., None]; a -= (gaussian_filter(rng.normal(size=(N, N)), (70, 1.5), mode='wrap')*60)[..., None].clip(0, 14); a[330:336] *= .7; a[670:676] *= .7; save('f2', a, np.full((N, N), .42), np.full((N, N), .55))
a = base((203, 203, 198), 2); r = np.full((N, N), .55); m = np.full((N, N), .12)
for i in range(0, N, 128): a[:, i:i+3] *= .8
a[(Y % 64) < 2] *= .9; a[70:150] = np.array([70, 86, 96])*np.linspace(1.2, .85, 80)[:, None, None]; r[70:150] = .12; m[70:150] = .75
for i in range(0, N, 64): a[70:150, i:i+3] = (150, 155, 158)
for i in range(4): x0 = i*256+48; a[760:, x0:x0+150] = np.array([120, 128, 133])*(1+.05*np.sign(np.sin(Y[760:, x0:x0+150]*.35)))[..., None]; a[752:760, x0-6:x0+156] = (70, 74, 78); a[760:, x0-6:x0] = (205, 170, 40); a[760:, x0+150:x0+156] = (205, 170, 40)
save('f4', a, r, m)
a = base((222, 224, 223), 1.5); a[(Y % 170) < 3] *= .86; a[:, ::256] *= .9; a -= (gaussian_filter(rng.normal(size=(N, N)), (90, 3), mode='wrap')*110)[..., None].clip(0, 16)*np.array([.8, 1, 1.2]); save('f5', a, np.full((N, N), .38), np.full((N, N), .15))
a = base((176, 174, 167), 4)+noise(9, 2)[..., None]; a[(Y % 205) < 3] *= .84; a[:, 0:3] *= .85; a[:, 512:515] *= .85; a -= (gaussian_filter(rng.normal(size=(N, N)), (60, 2), mode='wrap')*90)[..., None].clip(0, 18); save('f6', a, np.full((N, N), .85), np.zeros((N, N)))
# 8 houses: plaster (tinted per building in the game), windows with frames, shutters, some balconies
a = base((226, 223, 214), 2); r = np.full((N, N), .88); m = np.zeros((N, N))
for j in range(3):
    for i in range(4):
        cx = i*256+128+rng.integers(-14, 14); y0 = int(j*N/3+85); w = 52 if rng.random() < .75 else 88; h = 165 if (i+j) % 5 else 215
        a[y0-7:y0+h+7, cx-w-7:cx+w+7] = (238, 238, 234); t = np.array([52, 62, 70])*(1+rng.normal()*.15); a[y0:y0+h, cx-w:cx+w] = t*np.linspace(1.3, .8, h)[:, None, None]; r[y0:y0+h, cx-w:cx+w] = .1; m[y0:y0+h, cx-w:cx+w] = .7; a[y0:y0+h, cx-3:cx+3] = (236, 236, 232)
        if rng.random() < .35: b = int(h*rng.uniform(.2, 1)); a[y0:y0+b, cx-w:cx+w] = np.array([176, 176, 168])*(1+.05*np.sign(np.sin(np.arange(b)*1.1)))[:, None, None]; r[y0:y0+b, cx-w:cx+w] = .6; m[y0:y0+b, cx-w:cx+w] = 0
        a[y0+h+7:y0+h+13, cx-w-10:cx+w+10] *= .7
        if i % 4 == 1: a[y0+h-20:y0+h+42, cx-118:cx+118] = np.array([150, 152, 150]); a[y0+h+34:y0+h+42, cx-122:cx+122] = (200, 199, 193); a[y0+h+42:y0+h+60, cx-122:cx+122] *= .62
save('f8', a, r, m)
# trees: left half broadleaf, right half conifer (RGBA)
T = Image.new('RGBA', (1024, 512)); G = ImageDraw.Draw(T)
G.polygon([(246, 512), (250, 330), (262, 330), (268, 512)], fill=(74, 62, 48, 255))
L = []
for _ in range(2600):
    t = rng.random(); y = 20+430*t**.9; w = 235*np.sin(np.pi*min(.985, .10+.86*t))**.62; x = 256+w*rng.uniform(-1, 1)*rng.random()**.35; d = np.hypot((x-256)/235, (y-230)/215); L.append((d+rng.random()*.5, x, y))
for d, x, y in sorted(L, reverse=True): r_ = rng.uniform(5, 13); l = np.clip(1.18-.75*(y-40)/420+.12*((256-x)/235)+rng.normal()*.13, .3, 1.35); G.ellipse((x-r_, y-r_*.75, x+r_, y+r_*.75), fill=(int(74*l), int(112*l), int(46*l), 255))
G.rectangle((762, 470, 774, 512), fill=(66, 54, 42, 255))
for k in range(46):
    y = 12+k*10.2; w = 8+k*4.1+rng.normal()*7
    for _ in range(26): x = 768+w*rng.uniform(-1, 1); l = np.clip(1.1-.45*abs(x-768)/max(w, 9)*0+rng.normal()*.16-.3*(k % 3 == 2), .35, 1.3); G.polygon([(x-7, y), (x+7, y), (x+rng.uniform(-6, 6)+(x-768)*.10, y+rng.uniform(16, 27))], fill=(int(44*l), int(78*l), int(44*l), 255))
A = np.array(T); al = A[..., 3] > 0; rgb = A[..., :3].astype(float)
for _ in range(1):  # bleed colours outwards so that mipmaps have no dark fringe
    w = al.astype(float)
    for s in (2, 6, 20, 60): b = gaussian_filter(w, s)+1e-6; f = np.stack([gaussian_filter(rgb[..., i]*w, s)/b for i in range(3)], -1); k = (~al)&(b > .004); rgb[k&(rgb.sum(2) == 0)] = f[k&(rgb.sum(2) == 0)]
A[..., :3] = np.clip(rgb, 0, 255); Image.fromarray(A).save(os.path.join(O, 'baum.webp'), quality=86, exact=True)
# ------------------------------------------------------------------ roofs (tinted per roof in the game)
def roof(name, a, r=.9, m=0.): save(name, a, np.full((N, N), r) if np.isscalar(r) else r, np.full((N, N), m) if np.isscalar(m) else m)
g1 = rng.normal(size=(N, N)); peb = gaussian_filter(g1, 1.6, mode='wrap'); peb /= peb.std(); fine = gaussian_filter(rng.normal(size=(N, N)), .7, mode='wrap'); fine /= fine.std()
stain = gaussian_filter(rng.normal(size=(N, N)), 45, mode='wrap'); stain /= stain.std(); st2 = gaussian_filter(rng.normal(size=(N, N)), 14, mode='wrap'); st2 /= st2.std()
a = np.array([168, 163, 154])+(peb*8+fine*9+stain*5+st2*3)[..., None]*np.array([1, .98, .94]); a[(peb < -2.1)] *= .88; roof('r0', a, .95)                      # gravel ballast
moss = np.clip(st2*.6+stain*.5+.3, 0, 1)[..., None]; a = np.array([112, 118, 72])*(1-moss)+np.array([128, 104, 74])*moss+(peb*12+fine*9)[..., None]; fl = (gaussian_filter(rng.random((N, N)), 1.1, mode='wrap') > .625); a[fl] = a[fl]*.5+np.array([176, 164, 92])*.5; roof('r1', a, 1.)     # sedum green roof
a = np.array([214, 215, 212])+(stain*4+st2*3+fine*1.5)[..., None]; a[:, ::256] *= .86; a[:, 1::256] *= .90; a[(Y % 1024) < 2] *= .86; pud = np.clip(stain*.8+st2*.4-1.1, 0, 1)[..., None]; a = a*(1-.16*pud); roof('r2', a, .62)                 # welded membrane
a = np.array([92, 93, 93])+(fine*7+st2*4+stain*5)[..., None]; a[:, ::170] *= .70; a[:, 1::170] *= .78; roof('r3', a, .88)                                                                        # bitumen sheets
s = (X % 128)/128; a = np.array([186, 190, 192])*(1-.05*np.cos(s*2*np.pi))[..., None]+(stain*3+st2*2)[..., None]; e = np.abs(s-.5) > .478; a[e] = (222, 225, 226); a[(s > .022) & (s < .045)] *= .66; a -= (np.clip(gaussian_filter(rng.normal(size=(N, N)), (70, 3), mode='wrap')*90, 0, 10))[..., None]; roof('r4', a, .40, .55)  # standing seam metal
row = Y//64; xx = (X+(row % 2)*32) % 64; prof = np.clip(np.sin(xx/64*np.pi), 0, 1)**.6; lap = (Y % 64)/64; tone = rng.normal(size=(17, 33)); a = np.array([164, 92, 68])*(.62+.38*prof)[..., None]*(.80+.26*lap)[..., None]*(1+.09*tone[np.minimum(row, 16), ((X+(row % 2)*32)//64) % 32])[..., None]+(fine*5+stain*4)[..., None]; a[(Y % 64) > 60] *= .55; roof('r5', a, .85)  # clay tiles
a = np.array([128, 124, 116])+(peb*9)[..., None]; r = np.full((N, N), .92); m = np.zeros((N, N)); gx, gy = X % 256, Y % 341.33; mod = (gx > 8) & (gx < 248) & (gy > 16) & (gy < 268); cell = np.zeros((N, N, 3))+np.array([24, 34, 58]); cell[((gx-8) % 40 < 2) | ((gy-16) % 42 < 2)] = (58, 70, 94); a[mod] = (cell*(1+.10*stain[..., None]))[mod]; r[mod] = .16; m[mod] = .5
fr = ((gx > 4) & (gx < 252) & (gy > 12) & (gy < 272)) & ~mod; a[fr] = (190, 193, 195); r[fr] = .4; sh = (gy >= 272) & (gy < 300) & (gx > 4) & (gx < 252); a[sh] *= .55; save('r6', a, r, m)                                                                   # photovoltaic field
