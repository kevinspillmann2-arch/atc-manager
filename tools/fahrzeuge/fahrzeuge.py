"""The ground vehicles of Zürich airport, built after photos and data sheets (see README). x right, y forward, z up."""
import math
import numpy as np
from kit import Kit, pi
R = math.radians
def treppe():
    """self-propelled passenger stairs (TLD ABS-580 pattern): the cab is at the front, under the platform, next to the aircraft; the steps go down to the rear.
    Three flights telescope along a fixed slope. Origin: middle of the chassis; the lowest flight belongs to the chassis."""
    k = Kit('treppe', 3); k.meta.update(rise=.175, run=.31, n=11); a = math.atan2(.175, .31); W = 1.55
    # chassis 5.55 m: low white side boxes with wheel arches
    yf, yr = 2.75, -2.80; axf, axr = 1.55, -2.05; rw = .39
    P = [(-.62, yf+.02), (.62, yf+.02), (1.02, yf-.75), (1.04, yr+.06), (-1.04, yr+.06), (-1.02, yf-.75)]; o = k.ext(P, .30, .76, 'white', 'z', .03, 2)
    k.cut(o, *[k.cyl((m*1.3, y, rw), (m*.62, y, rw), rw+.09, 'black', 28) for m in (-1, 1) for y in (axf, axr)]); k.box((0, -.1, .30), (1.2, 5.2, .16), 'frame', .02)
    for m in (-1, 1):
        k.box((m*1.045, axf, .72), (.05, 1.15, .06), 'black', .02); k.box((m*1.045, axr, .72), (.05, 1.15, .06), 'black', .02); k.box((m*.45, yf+.05, .40), (.34, .08, .13), 'black', .03); k.box((m*1.045, -.25, .52), (.012, 1.5, .012), 'black', .002)
    [k.box((m*.83, y, .80), (.44, 1.06, .16), 'white', .04, 3) for m in (-1, 1) for y in (axf, axr)]
    k.pair(axf, .84, rw, .24, 'rim'); k.pair(axr, .84, rw, .24, 'rim'); k.box((0, yf+.08, .36), (.12, .14, .12), 'red', .02); k.rear(.80, yr+.04, .55)
    # cab
    zc = 1.93; yb = 1.02; w = .60; C = [(yb, .74), (yf-.02, .74), (yf-.05, 1.12), (yf-.33, zc-.05), (yf-.40, zc), (yb+.05, zc), (yb, zc-.05)]; o = k.ext(C, -w, w, 'white', 'x', .035, 3); fy = lambda z: yf-.05-(z-1.12)*.28/(zc-1.17)
    k.cut(o, k.ext([(yb+.05, .80), (yf-.10, .80), (yf-.12, 1.12), (yf-.38, zc-.06), (yb+.05, zc-.06)], -w+.045, w-.045, 'dash', 'x', 0), k.ext([(-w+.09, 1.17), (w-.09, 1.17), (w-.10, zc-.12), (-w+.10, zc-.12)], yf-.6, yf+.3, 'black', 'y', .02), k.ext([(yb+.12, .98), (yf-.22, .98), (fy(zc-.14)-.12, zc-.14), (yb+.12, zc-.14)], -w-.2, w+.2, 'black', 'x', .02), k.ext([(-w+.10, 1.20), (w-.10, 1.20), (w-.10, zc-.14), (-w+.10, zc-.14)], yb-.2, yb+.2, 'black', 'y', .02))
    k.glass([(x, fy(z)-.02, z) for x, z in ((-w+.07, 1.15), (w-.07, 1.15), (w-.08, zc-.10), (-w+.08, zc-.10))]); k.glass([(x, yb+.02, z) for x, z in ((-w+.08, 1.18), (w-.08, 1.18), (w-.08, zc-.12), (-w+.08, zc-.12))]); k.glass([(w-.02, y, z) for y, z in ((yb+.10, .96), (yf-.20, .96), (fy(zc-.14)-.10, zc-.12), (yb+.10, zc-.12))])
    for m in (-1, 1): k.box((m*.43, yf-.030, .98), (.20, .05, .13), 'black', .015); k.box((m*.41, yf-.012, .98), (.12, .05, .10), 'lamp', .02, 3); k.box((m*.51, yf-.012, .98), (.04, .05, .10), 'amber', .01); k.mirror((m*w, yf-.35, 1.62), (m*(w+.20), yf-.26, 1.72), (.15, .07, .24))
    k.tube([(.05, fy(1.18)+.015, 1.18), (.26, fy(1.62)+.015, 1.62)], .009, 'black', 6); k.seat(0, yb+.45, .81, .44); k.steering(0, yf-.58, 1.13, 60, .17); k.box((0, yf-.28, 1.12), (1.0, .30, .16), 'dash', .04, 3); k.person(0, yb+.42, .42, 'sit'); k.text('ZRH 72', (0, yf-.016, .845), .10, 'decal', 'y+')
    # machinery, lift arms
    k.box((0, -.10, .92), (1.25, 1.75, .34), 'dgrey', .04); k.box((0, .55, 1.12), (.9, .5, .25), 'dgrey', .04)
    H0 = np.array([0, yr-1.55, .30]); u = np.array([0, math.cos(a), math.sin(a)]); nrm = np.array([0, -math.sin(a), math.cos(a)]); k.meta['foot'] = [float(H0[1]), float(H0[2])]
    for m in (-1, 1): k.beam((m*.62, .85, .80), tuple(H0+u*6.05+np.array([m*.62, 0, -.42])), .10, .14, 'dgrey'); k.beam((m*.62, -1.2, .80), tuple(H0+u*4.1+np.array([m*.62, 0, -.42])), .10, .12, 'dgrey'); k.cyl((m*.42, 0.1, .95), tuple(H0+u*5.6+np.array([m*.42, 0, -.42])), .05, 'chrome', 12)
    def flight(hw, n, first):
        """steps + solid side panels with a handrail; starts at the origin"""
        for i in range(n):
            y, z = i*.31, (i+1)*.175; k.box((0, y+.16, z-.02), (hw*2-.04, .33, .035), 'plate', .006, 1); k.box((0, y+.005, z-.022), (hw*2-.06, .025, .045), 'stripe' if i == 0 else 'black', .005, 1); k.box((0, y+.02, z-.105), (hw*2-.06, .012, .15), 'lgrey', .003, 1)
        L = n*.31/math.cos(a)
        for m in (-1, 1):
            q = lambda t, d: (u*t+nrm*d); pts = [q(-.12, -.24), q(L+.05, -.24), q(L+.05, .86), q(.10, .86), q(-.12, .55)]; k.ext([(p[1], p[2]) for p in pts], m*hw, m*(hw+.045), 'white', 'x', .012, 2)
            for d in (.12, .48): A, B = q(.05, d), q(L-.05, d); k.beam((m*(hw+.050), A[1], A[2]), (m*(hw+.050), B[1], B[2]), .012, .02, 'lgrey', .003)
            A, B = q(.15, .97), q(L, .97); k.tube([(m*(hw+.02), A[1], A[2]), (m*(hw+.02), B[1], B[2])], .022, 'alu', 10)
            for t in np.linspace(.4, L-.3, 4): A, B = q(t, .85), q(t, .97); k.tube([(m*(hw+.02), A[1], A[2]), (m*(hw+.02), B[1], B[2])], .012, 'alu', 6)
            A, B = q(0, -.24), q(L, -.24); k.beam((m*(hw-.06), A[1], A[2]), (m*(hw-.06), B[1], B[2]), .06, .12, 'dgrey')
    with k.at(0, H0[1], H0[2]): flight(.86, 11, 1)
    for m in (-1, 1): k.wheel(m*.80, H0[1]+.25, .13, .08, m, 'rimd')
    k.part('mitte')
    with k.at(0, 0, 0): flight(.80, 12, 0)
    k.part('oben')
    with k.at(0, 0, 0): flight(.74, 12, 0)
    # platform: origin = top of the last step
    k.part('plattform'); k.box((0, 1.25, -.05), (2.5, 2.5, .10), 'plate', .01); k.box((0, 1.25, -.17), (2.3, 2.4, .16), 'dgrey', .02); k.box((0, 2.44, .005), (2.4, .12, .012), 'stripe', .003); k.box((0, 2.56, -.07), (2.6, .13, .17), 'rubber', .06, 3)
    for m in (-1, 1):
        k.box((m*1.255, 1.18, .40), (.045, 2.45, 1.10), 'white', .015); k.tube(k.bend([(m*1.255, .02, .92), (m*1.255, .02, 1.34), (m*1.255, 2.28, 1.34), (m*1.255, 2.42, .92)], .10), .024, 'white', 10); k.box((m*1.02, .02, .40), (.52, .05, 1.10), 'white', .015); k.box((m*1.282, .55, .86), (.012, .42, .10), 'yellow', .003); k.tube([(m*1.20, .4, 1.10), (m*1.20, 2.2, 1.10)], .014, 'alu', 6)
        k.text('ZRH AIRPORT', (m*1.281, 1.35, .42), .20, 'decalb', 'x+' if m > 0 else 'x-')
    k.beacon(-1.12, .15, 1.36) if 0 else None
    return k, 2048
def foerderband():
    """belt loader (TLD NBL pattern): driver on the open seat front left, belt on the right side. Boom 7.8 m, own part: origin at its rear end, belt surface z = 0, runs forward."""
    k = Kit('foerderband', 4); yf, yr = 2.55, -2.60; rw = .37; axf, axr = 1.05, -1.95; k.meta.update(boom=7.8, pivot=[-3.25, 1.0], x=.44)
    P = [(yr+.02, .34), (yf-.05, .34), (yf, .42), (yf, .80), (yr, .80), (yr, .42)]; o = k.ext(P, -1.03, 1.03, 'white', 'x', .035, 3); k.cut(o, *[k.cyl((m*1.3, y, rw), (m*.66, y, rw), rw+.09, 'black', 28) for m in (-1, 1) for y in (axf, axr)], k.box((-.62, .98, .82), (.80, .98, .52), 'dash', 0), k.box((.45, 0, .80), (1.02, 6, .28), 'frame', 0))
    k.box((0, 0, .30), (1.3, 4.9, .14), 'frame', .02); k.pair(axf, .84, rw, .25, 'rimd'); k.pair(axr, .84, rw, .25, 'rimd'); [k.box((m*.84, axr, .82), (.40, 1.0, .12), 'white', .03) for m in (-1, 1)]
    # dash console at the front left, seat behind it
    k.ext([(yf-.02, .78), (yf-.05, 1.36), (yf-.18, 1.46), (yf-.62, 1.20), (yf-.70, .78)], -1.02, -.20, 'white', 'x', .035, 3); k.quad([(-.95, yf-.24, 1.440), (-.95, yf-.60, 1.225), (-.27, yf-.60, 1.225), (-.27, yf-.24, 1.440)][::-1], 'dash'); k.steering(-.60, yf-.72, 1.32, 52, .18); k.seat(-.60, .75, .98); k.person(-.60, .72, .58, 'sit'); k.box((-.62, 1.0, .575), (.78, .94, .02), 'plate', .004)
    for x in (-.95, -.25): k.tube(k.bend([(x, .50, .95), (x, .52, 1.30), (x, .92, 1.28)], .06), .018, 'black')
    k.mirror((-1.0, yf-.15, 1.42), (-1.12, yf-.02, 1.66), (.17, .06, .24)); k.box((-.62, -1.05, .84), (.78, 1.1, .10), 'dgrey', .02); k.box((-.62, -.05, .87), (.80, .85, .16), 'white', .03); k.box((-1.035, -.55, .58), (.014, .9, .36), 'plate', .004); k.box((-1.036, .10, .60), (.012, .52, .34), 'lwhite', .01); k.cyl((-1.04, .10, .60), (-1.05, .10, .60), .03, 'black', 12)
    for m in (-1, 1): k.lamp((m*.78, yf+.02, .60), (.18, .05, .12)); k.box((m*.90, yf-.02, .38), (.22, .10, .10), 'black', .03)
    k.rear(.80, yr-.02, .60); k.box((0, yr-.03, .40), (2.0, .08, .08), 'yellow', .02); k.beacon(-.92, -1.65, .92); k.tube([(-.92, -1.65, .80), (-.92, -1.65, .92)], .02, 'black'); k.text('ZRH 31', (1.034, -.4, .60), .20, 'decalb', 'x+'); k.text('ZRH 31', (-.62, yf-.033, 1.12), .13, 'decalb', 'y+')
    for x in (.05, .85): k.box((x, axr+.35, .74), (.08, .5, .16), 'dgrey', .02)
    k.part('ausleger'); L = 7.8
    k.box((0, L/2, -.02), (.62, L-.10, .03), 'belt', .008); k.box((0, L/2, -.14), (.60, L-.14, .03), 'belt', .008)
    for i in range(int(L/.34)): k.box((0, .2+i*.34, 0), (.60, .022, .014), 'rubber', .004, 1)
    for m in (-1, 1):
        k.box((m*.395, L/2, -.06), (.13, L-.02, .20), 'white', .02); k.box((m*.462, L-1.75, -.06), (.008, 2.6, .10), 'rw', .001); k.cyl((m*.33, .02, -.08), (m*.33, .02, -.08+.001), .09, 'steel', 14) if 0 else None
        k.lathe([(-.06, .06), (-.06, .165), (-.02, .185), (.02, .185), (.06, .165), (.06, .06)], (m*.53, L-.02, -.08), 'x', 'yellow', 24); k.cyl((m*.44, L-.02, -.08), (m*.60, L-.02, -.08), .05, 'steel', 14); k.beam((m*.40, L-.55, .02), (m*.40, L-.55, .62), .06, .06, 'white')
    k.cyl((-.33, L-.02, -.08), (.33, L-.02, -.08), .085, 'steel', 20); k.cyl((-.33, .03, -.08), (.33, .03, -.08), .085, 'steel', 20); k.box((0, .02, -.20), (.95, .10, .10), 'stripe', .02)
    k.rail([(.44, 1.0, .02), (.44, L-1.0, .02)], .95, 'orange', .019, 2); k.rail([(-.44, 3.2, .02), (-.44, L-1.0, .02)], .95, 'orange', .019, 2); k.beam((.44, 1.0, .08), (.44, L-1.0, .08), .012, .10, 'orange')
    k.box((-.50, L-.75, .10), (.10, .16, .22), 'yellow', .02); [k.cyl((-.555, L-.75, .04+i*.06), (-.565, L-.75, .04+i*.06), .016, c, 10) for i, c in enumerate(('red', 'black', 'green'))]; k.tube(k.smooth_path([(.5, L-1.3, -.12), (.52, L-1.15, -.42), (.52, L-.95, -.44), (.5, L-.8, -.12)]), .018, 'hose')
    return k, 2048
def gepaeckschlepper():
    """baggage tractor with full cab and rear deck (Linde P250 pattern): 3.3 x 1.35 x 1.95 m"""
    k = Kit('gepaeckschlepper', 5); w = .66; yf = 1.62; rw = .32; axf, axr = .82, -1.05; k.meta.update(hitch=-1.86)
    o = k.ext([(-1.66, .30), (yf-.10, .22), (yf, .30), (yf, .56), (-1.66, .56)], -w-.02, w+.02, 'plast', 'x', .05, 3); o2 = k.ext([(-1.64, .54), (yf-.02, .54), (yf-.05, .92), (.36, .92), (.30, .90), (-1.64, .90)], -w, w, 'white', 'x', .035, 3); A = lambda: [k.cyl((m*1.0, y, rw), (m*.36, y, rw), rw+.07, 'black', 26) for m in (-1, 1) for y in (axf, axr)]; k.cut(o, *A()); k.cut(o2, *A())
    k.pair(axf, .53, rw, .20, 'rim', spin='rad'); k.pair(axr, .53, rw, .20, 'rim', spin='rad'); k.box((0, -.1, .30), (.8, 2.9, .16), 'frame', .02)
    # black cab frame, big windscreen, side windows, white rear pillar
    zt = 1.93; yb = .02; C = [(yb, .88), (yf-.05, .88), (yf-.09, 1.02), (yf-.36, zt-.10), (yf-.50, zt), (yb+.10, zt), (yb, zt-.08)]; o = k.ext(C, -w+.02, w-.02, 'black', 'x', .05, 3); fy = lambda z: yf-.09-(z-1.02)*.27/(zt-1.12)
    k.cut(o, k.ext([(yb+.05, .60), (yf-.14, .60), (yf-.14, 1.02), (yf-.42, zt-.10), (yb+.05, zt-.06)], -w+.065, w-.065, 'dash', 'x', 0), k.ext([(-w+.10, 1.00), (w-.10, 1.00), (w-.12, zt-.14), (-w+.12, zt-.14)], yf-.7, yf+.3, 'black', 'y', .03), k.ext([(yb+.14, 1.06), (yf-.30, 1.06), (fy(zt-.16)-.12, zt-.16), (yb+.14, zt-.16)], -w-.2, w+.2, 'black', 'x', .03), k.ext([(-w+.14, 1.10), (w-.14, 1.10), (w-.14, zt-.18), (-w+.14, zt-.18)], yb-.2, yb+.2, 'black', 'y', .02))
    k.glass([(x, fy(z)-.02, z) for x, z in ((-w+.08, .98), (w-.08, .98), (w-.10, zt-.12), (-w+.10, zt-.12))]); [k.glass([(m*(w-.045), y, z) for y, z in ((yb+.12, 1.04), (yf-.28, 1.04), (fy(zt-.16)-.10, zt-.14), (yb+.12, zt-.14))]) for m in (-1, 1)]; k.glass([(x, yb+.02, z) for x, z in ((-w+.12, 1.08), (w-.12, 1.08), (w-.12, zt-.16), (-w+.12, zt-.16))])
    for m in (-1, 1): k.box((m*(w+.002), yb+.06, 1.38), (.02, .13, 1.02), 'white', .01); k.box((m*(w+.004), .62, .66), (.012, 1.86, .05), 'lgrey', .003); k.tube([(m*(w-.012), (yb+yf)/2-.12, 1.06), (m*(w-.012), (yb+yf)/2-.12, zt-.16)], .012, 'black', 6); k.lathe([(0, .10), (.035, .098), (.05, .08), (.05, .001)], (m*.46, yf-.045, .74), 'y', 'black', 22); k.lathe([(0, .08), (.045, .075), (.062, .04), (.066, .001)], (m*.46, yf-.045, .74), 'y', 'lamp', 22); k.mirror((m*w, yf-.42, 1.55), (m*(w+.14), yf-.30, 1.62), (.14, .07, .24)); k.text('ZRH AIRPORT', (m*(w+.004), .28, .79), .115, 'decalb', 'x+' if m > 0 else 'x-')
    k.tube(k.bend([(-w-.03, yf-.30, .93), (-w-.03, yf+.10, .95), (w+.03, yf+.10, .95), (w+.03, yf-.30, .93)], .14, 6), .026, 'alu', 10); k.box((0, yf+.0, .40), (1.10, .05, .22), 'plast', .03); k.tube([(.05, fy(1.02)+.02, 1.02), (-.18, fy(1.50)+.02, 1.50)], .010, 'black', 6); k.text('BT 52', (0, yf-.031, .72), .11, 'decal', 'y+')
    k.seat(-.28, .48, .86, .42); k.seat(.30, .48, .86, .40); k.steering(-.28, yf-.62, 1.16, 58, .17); k.box((0, yf-.28, .98), (1.1, .30, .18), 'dash', .05, 3); k.person(-.28, .44, .47, 'sit')
    k.box((0, -.82, .915), (1.22, 1.56, .03), 'plate', .006); [k.tube(k.bend([(m*.62, -.10, .92), (m*.62, -.10, 1.05), (m*.62, -1.56, 1.05), (m*.62, -1.56, .92)], .06), .016, 'black') for m in (-1, 1)]; k.rear(.48, -1.67, .66); k.box((0, -1.72, .44), (.18, .14, .14), 'steel', .02); k.cyl((0, -1.80, .36), (0, -1.80, .54), .022, 'steel', 10); k.beacon(0, .25, zt); k.text('BT 52', (0, -1.644, .80), .10, 'decal', 'y-')
    return k, 1024
def koffer(k, c, d, m, r=0):
    with k.at(*c, rz=r): k.box((0, 0, 0), d, m, .035, 3); [k.box((0, y*d[1], 0), (d[0]+.006, .012, d[2]+.006), 'black', .004, 1) for y in (-.28, .28)] if k.rng.random() < .5 else k.box((0, 0, d[2]/2+.012), (.05, .20, .024), 'black', .01)
def gepaeckwagen():
    """baggage cart with roof, open sides and suitcases"""
    k = Kit('gepaeckwagen', 6); k.meta.update(front=1.98, back=-1.42); w = .74; L = 1.42; k.box((0, 0, .50), (w*2, L*2, .09), 'lgrey', .015); k.box((0, 0, .555), (w*2-.1, L*2-.1, .02), 'plate', .004)
    for m in (-1, 1): k.box((m*.45, 0, .42), (.07, L*2-.3, .10), 'dgrey', .01)
    k.pair(.92, .58, .20, .11, 'rimd', spin='rad'); k.pair(-.92, .58, .20, .11, 'rimd', spin='rad'); k.beam((0, 1.36, .42), (0, 1.94, .40), .06, .06, 'dgrey'); k.tube([(math.cos(t)*.05, 1.97+math.sin(t)*.05, .40) for t in np.linspace(0, 2*pi, 14, endpoint=False)], .016, 'steel', 6, True); k.box((0, -1.47, .42), (.14, .10, .10), 'steel', .015)
    for m in (-1, 1):
        for y in (-L+.03, L-.03): k.tube([(m*(w-.03), y, .52), (m*(w-.03), y, 1.86)], .022, 'alu', 8)
        for z in (.86, 1.18, 1.5): k.tube([(-(w-.03), m*(L-.03), z), (w-.03, m*(L-.03), z)], .013, 'alu', 6)
        k.quad([(-(w-.05), m*(L-.045), .56), (w-.05, m*(L-.045), .56), (w-.05, m*(L-.045), 1.84), (-(w-.05), m*(L-.045), 1.84)], 'tarp')
        for z, dz in ((.92, .06), (1.24, .05)): k.tube(k.smooth_path([(m*(w-.02), y, z-dz*(1-(y/1.35)**2)) for y in np.linspace(-1.35, 1.35, 7)], 3), .007, 'steel', 5)
    n = 9; top = [[(x, y, 1.87+.10*(1-(x/w)**2)) for x in np.linspace(-w-.02, w+.02, n)] for y in (-L-.02, 0, L+.02)]; k.loft(top, 'tarp', False, False, 70); k.loft([[(p[0], p[1], p[2]-.03) for p in r] for r in top], 'dgrey', False, False, 70); [k.box((m*(w+.02), 0, 1.80), (.012, L*2+.04, .16), 'tarp', .003) for m in (-1, 1)]
    rg = k.rng; M = ('bagk', 'bagk', 'bagg', 'bagb', 'bagr', 'bagk', 'bagt', 'bagg')
    for lay in range(2):
        y = -1.28
        while y < 1.12:
            t = rg.uniform(.22, .32)
            for x in (-.33, .33): h = rg.uniform(.52, .68) if lay == 0 else rg.uniform(.30, .42); koffer(k, (x+rg.uniform(-.03, .03), y+t/2, .58+h/2+(0 if lay == 0 else .66)), (rg.uniform(.50, .62), t-.015, h), M[rg.integers(len(M))], rg.uniform(-.06, .06))
            y += t+(rg.uniform(0, .25) if lay else 0)
    return k, 1024
def containerwagen():
    """LD3 container on a roller dolly; the contour of the container points to the right"""
    k = Kit('containerwagen', 7); k.meta.update(front=1.75, back=-1.02); k.box((0, 0, .36), (1.9, 1.9, .10), 'dgrey', .015)
    for m in (-1, 1): k.box((m*1.02, 0, .44), (.09, 1.96, .14), 'yellow', .02); k.box((0, m*.93, .42), (2.0, .08, .10), 'yellow', .015)
    for y in np.arange(-.75, .8, .25): k.cyl((-.92, y, .47), (.92, y, .47), .032, 'steel', 12)
    k.pair(.62, .78, .19, .12, 'rimd', spin='rad'); k.pair(-.62, .78, .19, .12, 'rimd', spin='rad'); k.beam((0, .95, .34), (0, 1.70, .36), .06, .07, 'dgrey'); k.beam((-.45, .95, .34), (0, 1.35, .35), .04, .05, 'dgrey'); k.beam((.45, .95, .34), (0, 1.35, .35), .04, .05, 'dgrey'); k.tube([(math.cos(t)*.05, 1.73+math.sin(t)*.05, .36) for t in np.linspace(0, 2*pi, 14, endpoint=False)], .016, 'steel', 6, True); k.box((0, -1.02, .36), (.14, .12, .10), 'steel', .015)
    def ld3():  # origin: middle of the base, underside
        P = [(-1.0, .0), (.98, 0), (1.55, .52), (1.55, 1.63), (-1.0, 1.63)]; k.ext(P, -.755, .755, 'alu', 'y', .012, 2); E = .765
        for a, b in zip(P, P[1:]+P[:1]):
            for s in (-1, 1): k.beam((a[0], s*(E-.01), a[1]), (b[0], s*(E-.01), b[1]), .035, .06, 'lgrey') if 0 else k.tube([(a[0], s*(E-.012), a[1]), (b[0], s*(E-.012), b[1])], .024, 'lgrey', 6)
        for p in P: k.tube([(p[0], -.755, p[1]), (p[0], .755, p[1])], .02, 'lgrey', 6)
        k.box((0, 0, .02), (2.02, 1.55, .04), 'steel', .008)
        for s in (-1, 1):
            for x in (-.72, .62, 1.1): k.tube([(x, s*.76, .05), (x, s*.76, 1.6)], .009, 'lgrey', 5)
            k.text('AKE 4827 ZRH', (-.05, s*.7575, 1.32), .14, 'decalb', 'y+' if s > 0 else 'y-')
        k.box((-1.012, 0, .82), (.02, 1.36, 1.42), 'tarp', .008); [k.box((-1.03, 0, z), (.02, 1.36, .035), 'orange', .005) for z in (.35, .8, 1.25)]; [k.box((-1.03, y, .8), (.02, .035, 1.36), 'orange', .005) for y in (-.4, .4)]
    k.part('container'); ld3(); return k, 1024
def lader():
    """container loader (Trepel Champ 70 pattern): white engine box in front, bridge above it towards the aircraft, main platform behind; operator stand on the left of the bridge.
    Bridge and platform are own parts (origin: middle of the deck surface), the scissor bars are drawn by the game."""
    k = Kit('lader', 8); k.meta.update(bridge=2.55, main=-1.75, bar=[.5, .72])
    o = k.box((0, 2.75, .80), (2.75, 2.0, 1.0), 'white', .04); k.box((0, 3.76, .82), (2.0, .02, .82), 'lwhite', .01); [k.tube([(x*1.0, 3.772, .43), (x*1.0, 3.772, 1.22)], .006, 'black', 4) for x in (-1, 1)]; k.text('ZRH LOADER 14', (0, 3.775, 1.02), .17, 'decalb', 'y+')
    for m in (-1, 1): k.box((m*1.18, 3.76, .78), (.24, .02, .20), 'black', .01); k.box((m*1.15, 3.775, .78), (.14, .04, .13), 'lamp', .03, 3); k.box((m*1.27, 3.775, .78), (.05, .04, .13), 'rlamp', .015); k.box((m*1.15, 3.775, .95), (.10, .03, .06), 'amber', .01); k.cyl((m*1.15, 3.5, .10), (m*1.15, 3.5, .5), .04, 'steel', 12); k.cyl((m*1.15, 3.5, .06), (m*1.15, 3.5, .10), .13, 'steel', 18); k.box((m*1.38, 2.6, .85), (.012, .9, .6), 'louver', .004)
    k.pair(1.05, 1.18, .50, .36, 'rim'); [k.box((m*1.18, 1.05, 1.08), (.40, 1.2, .05), 'white', .02) for m in (-1, 1)]
    for m in (-1, 1): k.box((m*1.12, -1.75, .42), (.22, 6.2, .26), 'white', .03); k.box((m*1.235, -1.75, .42), (.01, 5.6, .10), 'rw', .001); k.wheel(m*.86, -4.25, .24, .20, m, 'rimd'); k.wheel(m*.86, -3.6, .24, .20, m, 'rimd')
    for y in (-4.80, -2.6, .2): k.box((0, y, .42), (2.2, .16, .20), 'white', .02)
    k.box((0, -.6, .42), (1.4, .9, .35), 'dgrey', .04); k.rear(.95, -4.90, .42)
    # guide masts with ladder on the left
    for y in (1.45,): k.box((-1.42, y, 1.6), (.12, .16, 2.6), 'white', .015); k.box((-1.42, y+.09, 1.6), (.05, .02, 2.4), 'black', .004); k.beacon(-1.42, y, 2.9)
    for z in np.arange(.55, 1.3, .25): k.cyl((-1.42, 1.65, z), (-1.42, 2.0, z), .014, 'steel', 8)
    k.part('bruecke'); k.box((0, 0, -.09), (2.95, 2.5, .16), 'white', .02); k.box((0, 0, -.002), (2.5, 2.4, .02), 'dgrey', .004)
    for x in np.arange(-1.1, 1.15, .22):
        for y in np.arange(-1.0, 1.1, .33): k.lathe([(-.03, .012), (-.02, .028), (.02, .028), (.03, .012)], (x, y, .012), 'x', 'steel', 10)
    k.box((0, 1.32, -.09), (3.0, .16, .20), 'rubber', .07, 3); k.box((0, 0, -.22), (2.4, 2.2, .10), 'dgrey', .02)
    for m in (-1, 1): k.box((m*1.42, 0, .04), (.08, 2.4, .14), 'stripe', .015)
    k.box((-1.86, .25, -.10), (.80, 1.7, .06), 'plate', .01); k.rail([(-1.50, -.60, -.07), (-2.24, -.60, -.07), (-2.24, 1.08, -.07), (-1.50, 1.08, -.07)], 1.1, 'white', .022, 2); k.box((-1.74, .92, .82), (.50, .28, .34), 'yellow', .04, 3); k.box((-1.74, .80, 1.0), (.42, .16, .04), 'black', .01); [k.cyl((-1.90+i*.11, .80, 1.02), (-1.90+i*.11, .80, 1.08), .012, 'steel', 8) for i in range(4)]; k.cyl((-1.56, .80, 1.02), (-1.56, .80, 1.06), .03, 'red', 12); k.beam((-1.74, .92, -.07), (-1.74, .92, .7), .08, .08, 'dgrey'); k.person(-1.84, .22, -.07); k.rail([(1.46, -1.15, 0), (1.46, 1.05, 0)], 1.0, 'white', .022, 2)
    k.part('plattform'); k.box((0, 0, -.10), (2.95, 5.4, .18), 'white', .02); k.box((0, 0, -.002), (2.5, 5.3, .02), 'dgrey', .004); k.box((0, 0, -.24), (2.2, 5.0, .10), 'dgrey', .02)
    for y in np.arange(-2.5, 2.55, .30): k.cyl((-1.18, y, .008), (1.18, y, .008), .034, 'steel', 12)
    for m in (-1, 1): k.box((m*1.42, 0, .06), (.08, 5.35, .20), 'white', .02); k.box((m*1.465, 0, -.10), (.008, 4.6, .10), 'stripe', .001); [k.box((m*1.33, y, .06), (.10, .14, .12), 'yellow', .02) for y in (-2.5, 0, 2.5)]
    k.box((0, -2.74, -.10), (2.9, .10, .16), 'rubber', .04)
    k.part('strebe'); k.box((0, 0, 0), (.11, 1, .17), 'white', .012); k.box((.056, 0, 0), (.006, .92, .11), 'stripe', .001); k.box((-.056, 0, 0), (.006, .92, .11), 'stripe', .001); [k.cyl((-.075, y, 0), (.075, y, 0), .06, 'steel', 16) for y in (-.49, 0, .49)]
    return k, 2048
def catering():
    """catering high loader (DOLL X-Cat M pattern) on a two-axle truck, 9.0 x 2.55 m. The truck drives up nose first; body with a platform over the cab. Origin: middle of the truck."""
    k = Kit('catering', 9); yf = 4.5; yb = k.truck(yf, 2.30, .50, 2.62, 1.72, ax=(3.30, .47)); axf, axr = 3.30, -1.75; r = .47; k.meta.update(body=-1.35, bar=[.42, .44])
    k.pair(axf, .98, r, .27, 'rim'); k.pair(axr, .90, r, .26, 'rim', True); [k.fender(m*1.0, axf, r+.10, .34, 'plast') for m in (-1, 1)]; [k.fender(m*.98, axr, r+.10, .62, 'plast') for m in (-1, 1)]; k.chassis(-4.35, yb+1.3, .82)
    k.box((0, -.95, 1.0), (1.9, 6.9, .12), 'frame', .02)
    for m in (-1, 1):
        k.box((m*1.02, .85, .68), (.42, 1.3, .52), 'plast', .05); k.box((m*1.235, .85, .70), (.012, 1.1, .36), 'lgrey', .01); k.box((m*1.12, -3.3, .72), (.30, 1.2, .46), 'plast', .04); k.box((m*1.245, .1, .42), (.02, 2.6, .07), 'refl', .004)
        for y in (1.75, -3.95): k.box((m*1.02, y, .95), (.22, .22, .5), 'yellow', .02); k.cyl((m*1.02, y, .10), (m*1.02, y, .9), .055, 'chrome', 14); k.cyl((m*1.02, y, .05), (m*1.02, y, .10), .20, 'dgrey', 20)
        k.box((m*.98, -1.2, 1.12), (.12, 5.6, .14), 'frame', .015)
    k.box((0, -4.45, .55), (2.4, .10, .14), 'rw', .02); k.rear(.95, -4.50, .75); k.text('ZRH 88', (0, -4.41, .98), .16, 'decalw', 'y-') if 0 else None
    k.part('koffer')  # origin: middle of the body floor
    L = 6.5; k.box((0, 0, 1.18), (2.5, L, 2.30), 'white', .035, 3); k.box((0, 0, -.04), (2.3, L-.05, .16), 'frame', .02)
    for m in (-1, 1):
        for z in (.05, 2.31): k.box((m*1.235, 0, z), (.05, L+.02, .10), 'alu', .012)
        for y in (-L/2+.03, L/2-.03): k.box((m*1.235, y, 1.18), (.06, .08, 2.30), 'alu', .012)
        k.box((m*1.252, 0, .42), (.006, L-.3, .16), 'decalb', .001); k.box((m*1.252, 0, .28), (.006, L-.3, .05), 'yellow', .001); k.text('ZRH CATERING', (m*1.254, -.1, 1.45), .55, 'decalb', 'x+' if m > 0 else 'x-')
    k.box((0, L/2+.012, 1.12), (1.5, .03, 2.05), 'curtain', .008); k.box((0, -L/2-.012, 1.12), (2.1, .03, 2.1), 'curtain', .008); k.box((0, L/2+.02, 2.2), (1.6, .10, .14), 'alu', .02); k.box((.55, L/2+.05, 2.15), (.12, .06, .08), 'lamp', .01); k.box((-.55, L/2+.05, 2.15), (.12, .06, .08), 'lamp', .01)
    # platform over the cab
    y0 = L/2; k.box((0, y0+1.1, -.03), (2.4, 2.2, .07), 'plate', .008); [k.box((x, y0+1.0, -.14), (.09, 2.2, .14), 'dgrey', .012) for x in (-1.0, -.35, .35, 1.0)]; k.box((-.15, y0+2.35, -.02), (1.7, .55, .05), 'plate', .008); k.box((-.15, y0+2.67, -.04), (1.75, .13, .14), 'rubber', .055, 3); [k.rail([(m*1.17, y0+.05, .01), (m*1.17, y0+2.15, .01), (m*.86-.15*(1), y0+2.15, .01)] if m < 0 else [(1.17, y0+.05, .01), (1.17, y0+2.15, .01), (.76, y0+2.15, .01)], 1.1, 'yellow', .020, 2, toe=True) for m in (-1, 1)]; [k.rail([(x, y0+2.18, .01), (x, y0+2.60, .01)], 1.1, 'alu', .018, 2) for x in (-1.0, .70)]
    k.box((1.02, y0+.35, .95), (.22, .16, .30), 'dgrey', .02); k.cyl((1.02, y0+.44, 1.02), (1.02, y0+.46, 1.02), .035, 'red', 14); k.person(-.45, y0+1.2, .01, rz=.5)
    k.part('strebe'); k.box((0, 0, 0), (.10, 1, .19), 'frame', .012); [k.cyl((-.08, y, 0), (.08, y, 0), .065, 'steel', 16) for y in (-.49, 0, .49)]; k.box((.052, .25, 0), (.006, .4, .10), 'stripe', .001); k.box((-.052, .25, 0), (.006, .4, .10), 'stripe', .001)
    return k, 2048
def tankwagen():
    """hydrant dispenser: Zürich fuels from pits in the apron, so the truck carries filter, meters, hose reels and a lift platform instead of a tank"""
    k = Kit('tankwagen', 10); yf = 3.55; yb = k.truck(yf, 2.24, .48, 2.55, 1.70, plate='ZH 207 551', ax=(2.35, .43)); axf, axr = 2.35, -1.65; r = .43; k.meta.update(lift=[.95, 1.30]); k.pair(axf, .95, r, .25, 'rim'); k.pair(axr, .88, r, .24, 'rim', True); [k.fender(m*.98, axf, r+.09, .32, 'plast') for m in (-1, 1)]; [k.fender(m*.96, axr, r+.09, .58, 'white') for m in (-1, 1)]; k.chassis(-3.45, 3.0, .78)
    k.box((0, -.85, .96), (2.3, 5.1, .09), 'plate', .01); [k.box((m*1.15, -.85, .92), (.05, 5.1, .15), 'white', .012) for m in (-1, 1)]
    # filter separator, pipes
    k.lathe([(-.95, .001), (-.93, .20), (-.86, .33), (-.74, .39), (.74, .39), (.86, .33), (.93, .20), (.95, .001)], (-.25, -1.45, 1.55), 'y', 'white', 36, 50); [k.lathe([(-.03, .43), (.03, .43)], (-.25, -1.45+y, 1.55), 'y', 'lgrey', 36) for y in (-.72, .72)]; [k.box((-.25, -1.45+y, 1.10), (.6, .10, .28), 'lgrey', .01) for y in (-.5, .5)]
    for P, q in (([(-.25, -.45, 1.55), (-.25, -.05, 1.55), (-.25, -.05, 1.12), (.75, -.05, 1.12)], .075), ([(.35, -1.9, 1.35), (.62, -1.9, 1.35), (.62, -.6, 1.35), (.62, -.6, 1.95), (.62, .15, 1.95)], .06), ([(-.25, -2.35, 1.55), (-.25, -2.65, 1.55), (-.25, -2.65, 1.15), (.8, -2.65, 1.15)], .07)): k.tube(k.bend(P, .16, 6), q, 'lgrey', 16)
    for x, y, z in ((.75, -.05, 1.12), (.62, -1.2, 1.35), (.62, .10, 1.95)): k.cyl((x-.09, y, z), (x+.09, y, z), .115, 'steel', 20)
    # control panel with gauges on the right side, hose reels at the rear
    k.box((.95, -.75, 1.58), (.32, .85, 1.10), 'white', .03); k.box((1.115, -.75, 1.70), (.012, .72, .66), 'lgrey', .004)
    for i in range(6): y, z = -1.0+(i % 3)*.25, 1.86-(i//3)*.27; k.cyl((1.118, y, z), (1.135, y, z), .088, 'black', 22); k.cyl((1.132, y, z), (1.139, y, z), .076, 'decalw', 22); k.beam((1.143, y, z), (1.143, y+.035, z+.045), .003, .012, 'red', .001)
    [k.cyl((1.115, -1.0+i*.13, 1.22), (1.15, -1.0+i*.13, 1.22), .025, c, 12) for i, c in enumerate(('red', 'green', 'yellow', 'black'))]
    for y in (-2.95,):
        for x in (-.62, .30):
            for m in (-1, 1): k.lathe([(-.012, .16), (-.012, .60), (.012, .60), (.012, .16)], (x+m*.22, y, 1.66), 'x', 'lgrey', 32)
            for i in range(5): k.lathe([(-.045, .30), (-.03, .46+.0*i), (0, .50), (.03, .46), (.045, .30)], (x-.17+i*.085, y, 1.66), 'x', 'hose', 30, 60)
    k.lathe([(-.16, .10), (-.16, .24), (.16, .24), (.16, .10)], (.98, -3.0, 1.30), 'x', 'red', 26); k.box((-.92, .3, 1.35), (.42, 1.0, .75), 'white', .03); k.box((-1.135, .3, 1.35), (.01, .85, .55), 'louver', .003)
    # intake hose on yellow castors along the left side
    k.tube(k.smooth_path([(-1.05, 1.1, .62), (-1.32, .7, .42), (-1.36, -.6, .36), (-1.36, -2.0, .36), (-1.30, -3.2, .40), (-1.0, -3.55, .70)], 6), .062, 'hose', 12)
    for y in (.4, -.8, -2.0, -3.0): k.box((-1.35, y, .36), (.24, .10, .20), 'yellow', .025); k.wheel(-1.44, y, .10, .05, -1, 'rimd'); k.wheel(-1.26, y, .10, .05, 1, 'rimd')
    k.rear(.90, -3.50, .75); k.box((0, -3.46, .52), (2.2, .08, .14), 'rw', .02); [k.text('ZRH FUEL', (m*1.123, yb+.80, 1.12), .17, 'decalr', 'x+' if m > 0 else 'x-') for m in (-1, 1)]; k.lathe([(0, .10), (.45, .10), (.50, .05)], (-1.0, -1.0, 1.02), 'z', 'red', 18); k.lathe([(0, .10), (.45, .10), (.50, .05)], (-1.0, -2.0, 1.02), 'z', 'red', 18)
    k.part('buehne'); k.box((0, 0, -.03), (1.7, 1.15, .06), 'plate', .008); k.rail([(-.82, -.55, 0), (-.82, .55, 0), (.82, .55, 0), (.82, -.55, 0), (-.82, -.55, 0)], 1.1, 'white', .022, 2, toe=True); k.box((0, .57, .5), (1.6, .02, .95), 'white', .006); k.box((.62, .35, .85), (.25, .22, .30), 'lgrey', .03); k.person(-.2, -.1, 0, arms=[[(-.30, .10, 1.62), (-.22, .20, 1.86)], [(.30, .10, 1.62), (.22, .20, 1.86)]])
    k.tube(k.smooth_path([(.45, .50, .1), (.45, .25, .9), (.25, .20, 1.7), (.10, .25, 2.35)], 6), .045, 'hose', 10); k.tube(k.smooth_path([(-.45, .50, .1), (-.5, .25, .9), (-.35, .20, 1.7), (-.20, .25, 2.35)], 6), .045, 'hose', 10); [k.lathe([(0, .05), (.03, .10), (.13, .10), (.15, .07)], (x, .25, 2.33), 'z', 'steel', 18) for x in (.10, -.20)]
    k.part('strebe'); k.box((0, 0, 0), (.07, 1, .10), 'white', .01); [k.cyl((-.055, y, 0), (.055, y, 0), .04, 'steel', 14) for y in (-.49, 0, .49)]
    return k, 2048
def strom():
    """ground power unit on a four-wheel trailer"""
    k = Kit('strom', 11); L = 1.45; w = .80; P = [(-L, .48), (L, .48), (L, 1.35), (L-.28, 1.66), (-L+.10, 1.66), (-L, 1.56)]; k.ext(P, -w, w, 'yellow', 'x', .05, 3); k.box((0, 0, .42), (1.5, 2.85, .12), 'frame', .02)
    for m in (-1, 1):
        k.box((m*(w+.004), .52, 1.08), (.012, 1.05, .62), 'louvery', .003); k.tube([(m*(w+.004), y, z) for y, z in ((-1.25, .60), (-.18, .60), (-.18, 1.50), (-1.25, 1.50))], .006, 'black', 4, True); k.box((m*(w+.012), -.32, 1.05), (.03, .13, .04), 'black', .01); k.box((m*(w+.004), -.72, .72), (.010, .9, .10), 'stripe', .001); k.text('400 Hz', (m*(w+.008), -.76, 1.28), .20, 'decal', 'x+' if m > 0 else 'x-')
        for i in range(4): k.tube([(m*(w+.05), -1.15+i*.05, .96-.05*i*.5+math.sin(t)*.20) if 0 else (m*(w+.03+i*.022), -.72+math.cos(t)*.24, .98+math.sin(t)*.17) for t in np.linspace(0, 2*pi, 22, endpoint=False)], .017, 'hose', 7, True)
    k.box((-.30, -L-.006, 1.22), (.70, .02, .46), 'dgrey', .01); k.box((-.42, -L-.02, 1.28), (.30, .012, .20), 'gdark', .003); [k.cyl((-.12+i*.08, -L-.012, 1.30), (-.12+i*.08, -L-.035, 1.30), .022, c, 12) for i, c in enumerate(('green', 'red', 'black'))]; k.box((0, L+.004, .95), (1.2, .012, .55), 'louvery', .003)
    k.cyl((.45, .72, 1.62), (.45, .72, 1.88), .055, 'rimd', 16); k.box((0, -.3, 1.675), (.9, 1.2, .02), 'yellow', .008); k.tube([(math.cos(t)*.07, 0, 1.75+math.sin(t)*.07) for t in np.linspace(0, 2*pi, 14, endpoint=False)], .014, 'steel', 6, True); k.pair(.95, .66, .24, .16, 'rimd'); k.pair(-.95, .66, .24, .16, 'rimd'); k.beam((-.3, L-.02, .40), (0, 2.25, .38), .05, .07, 'frame'); k.beam((.3, L-.02, .40), (0, 2.25, .38), .05, .07, 'frame'); k.tube([(math.cos(t)*.05, 2.30+math.sin(t)*.05, .38) for t in np.linspace(0, 2*pi, 14, endpoint=False)], .016, 'steel', 6, True); k.beacon(-.55, -1.0, 1.66); k.rear(.55, -L-.01, .60)
    k.tube(k.smooth_path([(.80, .4, .75), (1.05, .7, .10), (.6, 1.6, .04), (-.5, 2.6, .04), (-1.2, 3.6, .04), (-1.55, 4.3, .06)], 7), .035, 'hose', 10); k.meta['cable'] = [-1.55, 4.3]
    return k, 1024
def schlepper():
    """towbarless tractor (Goldhofer AST-2 / Phoenix pattern): cab front right, engine front left, two arms to the rear around the nose wheel. Origin: nose wheel of the aircraft."""
    k = Kit('schlepper', 12); yf = 6.45; W = 1.58; axf, axr = 2.65, -1.25; rf, rr = .62, .47
    # striped front apron, chamfered on the left
    F = [(1.42, yf), (-.55, yf), (-1.52, yf-.75), (-1.58, yf-1.6), (1.58, yf-1.6), (1.58, yf-.25)]; k.ext(F, .34, .52, 'stripe', 'z', .02); k.ext([(x*.97, y-.03) for x, y in F], .50, .60, 'frame', 'z', .01); k.box((0, 4.3, .55), (2.5, 3.9, .34), 'frame', .03)
    # engine cover, front left
    E = [(-1.52, 5.62), (-.30, 6.18), (-.02, 6.18), (-.02, 3.55), (-1.55, 3.55)]; k.ext(E, .56, 1.42, 'white', 'z', .07, 3)
    d = np.array([1.22, .56]); d /= np.linalg.norm(d); n = np.array([-d[1], d[0]]); A = np.array([-1.52, 5.62])
    for q in range(2):
        for i in range(5):
            t = .16+q*.60+i*.105; p = A+d*t+n*.006; k.loft([[(p[0]+d[0]*o_, p[1]+d[1]*o_, z) for o_, z in ((-.038, .72), (.038, .72), (.032, 1.26), (-.032, 1.26))], [(p[0]+d[0]*o_-n[0]*.03, p[1]+d[1]*o_-n[1]*.03, z) for o_, z in ((-.038, .72), (.038, .72), (.032, 1.26), (-.032, 1.26))]], 'gdark')
    for i in range(5): k.box((-1.546, 4.0+i*.13, 1.16), (.012, .055, .26), 'black', .008)
    k.tube(k.bend([(-1.50, 4.75, 1.42), (-1.50, 4.75, 1.50), (-1.50, 5.35, 1.50), (-1.50, 5.35, 1.42)], .05), .018, 'yellow'); k.text('ZRH 07', (-1.553, 4.60, .78), .24, 'decal', 'x-'); k.text('ZRH AIRPORT', (-.80, 4.4, 1.424), .20, 'decalb', 'z+')
    # cab front right, windows all round, driver can look both ways
    x0, x1 = .06, 1.50; yb = 4.45; zt = 2.18; C = [(yb, .62), (yf-.16, .62), (yf-.10, 1.02), (yf-.34, zt-.08), (yf-.42, zt), (yb+.06, zt), (yb, zt-.06)]; o = k.ext(C, x0, x1, 'white', 'x', .05, 3); fy = lambda z: yf-.10-(z-1.02)*.24/(zt-1.10); zi = zt-.17
    k.cut(o, k.ext([(yb+.06, .74), (yf-.20, .74), (yf-.17, 1.02), (yf-.40, zt-.07), (yb+.06, zt-.07)], x0+.055, x1-.055, 'dash', 'x', 0), k.ext([(x0+.10, 1.10), (x1-.10, 1.10), (x1-.12, zi), (x0+.12, zi)], yf-.6, yf+.3, 'black', 'y', .03), k.ext([(yb+.14, 1.08), (yf-.32, 1.08), (fy(zi)-.13, zi), (yb+.14, zi)], x0-.2, x1+.2, 'black', 'x', .03), k.ext([(x0+.12, 1.20), (x1-.12, 1.20), (x1-.12, zi), (x0+.12, zi)], yb-.2, yb+.2, 'black', 'y', .03))
    k.glass([(x, fy(z)-.025, z) for x, z in ((x0+.08, 1.08), (x1-.08, 1.08), (x1-.10, zi+.02), (x0+.10, zi+.02))]); [k.glass([(x, y, z) for y, z in ((yb+.12, 1.06), (yf-.30, 1.06), (fy(zi)-.11, zi+.02), (yb+.12, zi+.02))]) for x in (x0+.03, x1-.03)]; k.glass([(x, yb+.025, z) for x, z in ((x0+.10, 1.18), (x1-.10, 1.18), (x1-.10, zi+.02), (x0+.10, zi+.02))])
    k.box((.78, yf-.075, .90), (1.30, .07, .26), 'black', .03); [k.box((.78+m*.44, yf-.035, .90), (.24, .05, .13), 'lamp', .03, 3) for m in (-1, 1)]; k.box((.78, 5.45, zt+.008), (.62, .55, .02), 'gdark', .006)
    for m, x in ((-1, x0+.02), (1, x1-.02)): k.tube(k.bend([(x, yf-.12, 1.05), (x, yf-.32, zt+.05), (x, yb+.05, zt+.05), (x, yb-.02, 1.75)], .09), .020, 'yellow', 8); k.beacon(x, yf-.52, zt+.06)
    k.mirror((x1, yf-.35, 1.85), (x1+.22, yf-.10, 1.78), (.16, .08, .32)); k.mirror((x0, yf-.35, 1.95), (x0-.42, yf-.02, 1.86), (.16, .08, .32)); k.tube([(.7, fy(1.1)+.02, 1.1), (.35, fy(1.65)+.02, 1.65)], .010, 'black', 6); k.seat(.78, 5.10, .98); k.steering(.78, 5.72, 1.32, 58); k.box((.78, 6.05, 1.06), (1.25, .28, .20), 'dash', .05, 3); k.person(.78, 5.08, .60, 'sit'); [k.box((1.52, 5.0+i*0, .40+i*.0), (.12, .5, .04), 'plate', .008) for i in (0,)]
    # deck between cab and wheels
    k.box((.78, 3.95, 1.02), (1.45, .92, .55), 'white', .05, 3); k.box((0, 3.0, 1.08), (1.35, 1.1, .20), 'black', .05); [k.box((x*.22, 2.98, 1.20), (.10, .95, .04), 'dgrey', .01) for x in range(-2, 3)]
    for m in (-1, 1):
        k.wheel(m*1.28, axf, rf, .46, m, 'rim'); k.fender(m*1.28, axf, rf+.10, .58, 'black', 5, 175, .05); o = k.ext([(-1.78, .30), (1.86, .30), (1.86, .98), (1.45, 1.10), (-.45, .92), (-1.78, .92)], m*.86 if m > 0 else -1.52, 1.52 if m > 0 else m*.86, 'white', 'x', .04, 3); k.cut(o, k.cyl((m*1.7, axr, rr), (m*1.04, axr, rr), rr+.09, 'black', 28))
        k.wheel(m*1.33, axr, rr, .34, m, 'rim'); k.fender(m*1.33, axr, rr+.10, .42, 'black', 15, 165, .04); k.box((m*1.525, .55, .38), (.012, 1.7, .10), 'frame', .003); k.text('ZRH 07', (m*1.524, .55, .70), .20, 'decal', 'x+' if m > 0 else 'x-')
        # gripper around the nose wheels
        k.box((m*.76, .62, .40), (.20, .60, .34), 'dgrey', .04); k.box((m*.46, .56, .30), (.44, .14, .26), 'dgrey', .03); k.box((m*.46, .485, .30), (.40, .012, .18), 'stripe', .003); k.box((m*.46, -.50, .22), (.44, .16, .20), 'dgrey', .03); k.box((m*.46, -.585, .22), (.40, .012, .14), 'stripe', .003); k.cyl((m*.80, -.45, .42), (m*.80, .4, .42), .055, 'chrome', 14); k.rear(1.20, -1.80, .70) if m > 0 else None
    k.box((0, 1.05, .40), (1.75, .35, .55), 'dgrey', .05); k.box((0, .05, .12), (1.5, 1.2, .06), 'plate', .01); k.box((0, 1.85, .55), (1.7, 1.3, .30), 'frame', .03)
    return k, 2048
def bus():
    """apron bus (COBUS 3000 data sheet): 13.92 x 3.00 x 2.86 m, wheelbase 7.10, three wide doors on each side"""
    k = Kit('bus', 13); Y = 13.92; yf, yr = Y/2, -Y/2; w = 1.5; H = 2.86; axf = yf-2.925; axr = axf-7.10; r = .48
    P = [(yr+.05, .30), (yf-.35, .30), (yf-.06, .42), (yf, .75), (yf-.03, 1.30), (yf-.42, H-.28), (yf-.72, H-.03), (yf-1.0, H), (yr+.25, H), (yr+.04, H-.18)]; o = k.ext(P, -w, w, 'white', 'x', .09, 4); fy = lambda z: yf-.03-(z-1.30)*.39/(H-1.58)
    I = [(yr+.10, .42), (yf-.45, .42), (yf-.12, 1.28), (yf-.52, H-.28), (yf-.95, H-.10), (yr+.34, H-.10), (yr+.13, H-.28)]; Z0, Z1 = 1.12, H-.40; doors = [yr+1.25+.62, axr+2.05, axf-2.05+.25]; doors = [-5.05, -1.15, 2.05]; wins = [(-6.75, -5.85), (-4.25, -1.95), (-.35, 1.25), (2.88, 4.85)]
    T = [k.ext(I, -w+.07, w-.07, 'lgrey', 'x', 0), k.ext([(-w+.12, 1.34), (w-.12, 1.34), (w-.16, H-.42), (-w+.16, H-.42)], yf-1.2, yf+.4, 'black', 'y', .06, 3), k.ext([(-w+.35, 1.25), (w-.35, 1.25), (w-.35, H-.45), (-w+.35, H-.45)], yr-.2, yr+.4, 'black', 'y', .05, 3), k.ext([(yf-1.95, 1.05), (yf-.60, 1.05), (yf-.86, Z1), (yf-1.95, Z1)], -w-.2, w+.2, 'black', 'x', .04)]
    T += [k.ext([(a, Z0), (b, Z0), (b, Z1), (a, Z1)], -w-.2, w+.2, 'black', 'x', .04) for a, b in wins]+[k.ext([(d-.80, .40), (d+.80, .40), (d+.80, Z1), (d-.80, Z1)], -w-.2, w+.2, 'black', 'x', .02) for d in doors]+[k.cyl((m*1.8, y, r), (m*1.05, y, r), r+.10, 'black', 30) for m in (-1, 1) for y in (axf, axr)]; k.cut(o, *T)
    k.glass([(x, fy(z)-.03, z) for x, z in ((-w+.10, 1.31), (w-.10, 1.31), (w-.14, H-.40), (-w+.14, H-.40))]); k.glass([(x, yr+.07, z) for x, z in ((-w+.32, 1.22), (w-.32, 1.22), (w-.32, H-.42), (-w+.32, H-.42))])
    for m in (-1, 1):
        X = m*(w-.025); k.glass([(X, y, z) for y, z in ((yf-1.97, 1.03), (yf-.58, 1.03), (yf-.84, Z1+.02), (yf-1.97, Z1+.02))])
        for a, b in wins: k.glass([(X, y, z) for y, z in ((a-.02, Z0-.02), (b+.02, Z0-.02), (b+.02, Z1+.02), (a-.02, Z1+.02))]); [k.tube([(X, y, Z0), (X, y, Z1)], .012, 'black', 5) for y in np.linspace(a, b, max(2, round((b-a)/1.2)+1))[1:-1]]
        for d in doors:
            for q in (-.40, .40): k.glass([(X, y, z) for y, z in ((d+q-.38, .52), (d+q+.38, .52), (d+q+.38, Z1-.04), (d+q-.38, Z1-.04))]); k.tube([(X, d+q-.385, .46), (X, d+q+.385, .46), (X, d+q+.385, Z1-.02), (X, d+q-.385, Z1-.02)], .024, 'black', 6, True); k.tube([(X-m*.05, d+q+(.25 if q < 0 else -.25), .95), (X-m*.05, d+q+(.25 if q < 0 else -.25), 1.75)], .014, 'yellow', 6)
        k.box((m*(w+.002), -.4, .72), (.010, 9.9, .02), 'black', .002) if 0 else None; k.box((m*(w+.003), (yr+yf)/2-.9, H-.20), (.008, Y-3.4, .20), 'blue', .002); k.text('ZRH AIRPORT', (m*(w+.009), .1, H-.20), .17, 'decalw', 'x+' if m > 0 else 'x-'); k.text('47', (m*(w+.004), yf-1.35, .80), .28, 'decal', 'x+' if m > 0 else 'x-')
        for i, z in enumerate((.98, .83, .68)): k.lathe([(0, .075), (.03, .07), (.045, .03), (.045, .001)], (m*(w-.16), yf-.055+.015*i, z), 'y', 'lamp' if i < 2 else 'amber', 18)
        k.tube(k.bend([(m*(w-.25), yf-.72, H-.12), (m*(w-.02), yf-.10, H-.02), (m*(w+.02), yf+.30, H-.25), (m*(w+.02), yf+.30, H-.50)], .14, 6), .045, 'black', 10); k.box((m*(w+.02), yf+.30, H-.72), (.24, .14, .48), 'black', .06, 4); k.box((m*(w+.02), yf+.222, H-.72), (.19, .008, .40), 'chrome', .003)
        k.tube([(m*.35, fy(1.36)+.02, 1.36), (m*.35-.75, fy(1.62)+.02, 1.62)], .012, 'black', 6)
    k.pair(axf, 1.24, r, .30, 'rim'); k.pair(axr, 1.20, r, .24, 'rim', True); k.box((0, 0, .44), (2.7, Y-.4, .06), 'dgrey', .01); k.box((0, yf-.03, .52), (2.6, .09, .20), 'plast', .04); k.box((0, yf+.004, 1.12), (1.9, .012, .02), 'black', .003); k.text('ZRH', (0, yf+.01, .92), .22, 'decalb', 'y+')
    # interior: poles, seats, driver
    for y in np.arange(-6, 4.2, 1.45): [k.tube([(x, y, .47), (x, y, H-.12)], .018, 'yellow', 8) for x in (-.62, .62)]
    [k.tube([(x, -6.2, H-.42), (x, 4.0, H-.42)], .015, 'yellow', 6) for x in (-.62, .62)]
    for y in (-6.45, -3.4, -2.8): [k.box((x, y, .90), (.44, .42, .08), 'blue', .03) or k.box((x, y-.2, 1.20), (.44, .07, .55), 'blue', .03) for x in (-1.18, 1.18)]
    k.box((0, 4.95, 1.0), (2.8, .06, 1.1), 'lgrey', .01); k.seat(-.78, 5.45, 1.05, .5); k.steering(-.78, 6.02, 1.38, 40, .22); k.box((0, 6.35, 1.12), (2.6, .45, .28), 'dash', .08, 3); k.person(-.78, 5.42, .65, 'sit')
    # roof: air conditioning, hatches, beacon; rear end
    k.box((0, 4.3, H+.08), (1.5, 1.3, .20), 'lwhite', .06, 3); [k.box((0, y, H+.03), (.9, .9, .08), 'lgrey', .02) for y in (-4.2, -.4)]; k.beacon(.9, 5.6, H-.02); k.box((0, yr+.045, .80), (2.0, .02, .55), 'louver', .004); k.rear(1.12, yr+.02, .80); k.box((0, yr+.03, .42), (2.7, .08, .16), 'plast', .03); k.text('47', (0, yr+.015, 1.12), .18, 'decal', 'y-')
    return k, 2048
def wcwagen():
    """toilet service truck: small cab, waste and rinse tank, lift platform and hose at the rear"""
    k = Kit('wcwagen', 14); yf = 2.95; yb = k.truck(yf, 1.98, .44, 2.28, 1.58, plate='ZH 91 336', ax=(1.95, .37)); r = .37; axf, axr = 1.95, -1.35; k.pair(axf, .84, r, .20, 'rim'); k.pair(axr, .78, r, .19, 'rim', True); [k.fender(m*.86, axf, r+.08, .28, 'plast') for m in (-1, 1)]; k.chassis(-2.6, 2.4, .68, .36, .16)
    o = k.ext([(-1.95, .80), (1.28, .80), (1.28, 2.05), (1.12, 2.2), (-1.80, 2.2), (-1.95, 2.05)], -.98, .98, 'white', 'x', .05, 3); k.cut(o, *[k.cyl((m*1.3, axr, r), (m*.5, axr, r), r+.09, 'black', 26) for m in (-1, 1)])
    for m in (-1, 1):
        k.box((m*.985, .55, 1.45), (.012, 1.15, 1.0), 'curtain', .003); k.box((m*.984, -.55, 1.02), (.010, 2.9, .12), 'decalb', .001); k.text('ZRH SERVICE', (m*.99, -.95, 1.66), .24, 'decalb', 'x+' if m > 0 else 'x-'); [k.box((m*.98, y, .62), (.06, .7, .28), 'plast', .02) for y in (.55, -.35)]
    for x, y in ((-.4, .5), (.4, -.6)): k.cyl((x, y, 2.18), (x, y, 2.28), .24, 'lgrey', 24); k.cyl((x, y, 2.28), (x, y, 2.31), .10, 'steel', 14)
    k.box((0, -2.45, .60), (1.9, .95, .07), 'plate', .01); k.rear(.78, -2.62 if 0 else -2.95, .56); k.box((0, -2.94, .50), (1.95, .07, .13), 'rw', .02); [k.box((m*.62, -2.03, 1.45), (.10, .12, 1.9), 'dgrey', .015) for m in (-1, 1)]
    k.part('buehne'); k.box((0, 0, -.03), (1.5, .95, .06), 'plate', .008); k.rail([(-.72, .45, 0), (-.72, -.45, 0), (.72, -.45, 0), (.72, .45, 0)], 1.1, 'yellow', .020, 2, toe=True); k.box((0, .50, .3), (1.3, .08, .6), 'dgrey', .02); k.person(.2, 0, 0, rz=pi, arms=[[(-.30, .10, 1.62), (-.22, .20, 1.86)], [(.30, .10, 1.62), (.22, .20, 1.86)]]); k.tube(k.smooth_path([(-.45, .40, .1), (-.5, .0, .7), (-.35, -.15, 1.5), (-.15, -.2, 2.2)], 6), .055, 'bagt', 12); k.lathe([(0, .06), (.03, .12), (.10, .12), (.12, .08)], (-.15, -.2, 2.18), 'z', 'steel', 18)
    return k, 1024
def person():
    """people and small items around the aircraft"""
    k = Kit('person', 15); k.part('lotse'); k.person(0, 0, 0, arms=[[(-.36, .06, 1.62), (-.40, .10, 1.92)], [(.36, .06, 1.62), (.40, .10, 1.92)]]); [k.lathe([(0, .016), (.05, .018), (.06, .024), (.36, .022), (.38, .008)], (m*.415, .11, 1.98), 'z', 'orange', 12) for m in (-1, 1)]
    k.part('lader'); k.person(0, 0, 0, arms=[[(-.26, .16, 1.18), (-.20, .42, 1.14)], [(.26, .16, 1.18), (.20, .42, 1.14)]]); koffer(k, (0, .56, 1.10), (.58, .24, .40), 'bagb')
    k.part('techniker'); k.person(0, 0, 0, legs='bagk', cap='hair', arms=[[(-.27, .02, 1.12), (-.16, .20, .98)], [(.27, .10, 1.22), (.10, .26, 1.48)]])
    [(k.part('koffer_'+n), koffer(k, (0, 0, .13), (.40, .60, .25), c)) for n, c in (('a', 'bagk'), ('b', 'bagb'), ('c', 'bagr'))]; k.part('huetchen'); k.cone(0, 0); k.part('keil'); [k.ext([(s*.16, 0), (s*.42, 0), (s*.22, .19)], -.13, .13, 'yellow', 'x', .012) for s in (-1, 1)]; k.tube([(.16, -.3, .03), (.16, .3, .03)], .012, 'orange', 6); return k, 1024
BAU = dict(treppe=treppe, foerderband=foerderband, gepaeckschlepper=gepaeckschlepper, gepaeckwagen=gepaeckwagen, containerwagen=containerwagen, lader=lader, catering=catering, tankwagen=tankwagen, strom=strom, schlepper=schlepper, bus=bus, wcwagen=wcwagen, person=person)
