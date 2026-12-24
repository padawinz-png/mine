"""The machines of the sawmill, made with the modelling kit of the truck.  python machines.py [folder]
Every machine has its own space: x along the line in the direction the logs travel, y up from the floor, z towards the yard; the middle of a passing log is at y = LY, z = 0.
MACHINES[name]() gives {part: Mesh}. 'body' stands still; the other parts move and are listed in PIVOT with the place they turn around or slide from (their corners are stored relative to it)."""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../truck'))
import kit; kit.LOW = True
from kit import *
LY, R0, HALF = .95, .24, .17; PI = math.pi
GREEN = mat(PAINT, hexc('38604c')); DGREEN = mat(PAINT, hexc('27463a')); REDP = mat(PAINT, hexc('98392a')); CREAM = mat(PAINT, hexc('d9cba4')); IRON = mat(PLASTIC, (.045, .047, .052)); SOOT = mat(PLASTIC, (.022, .022, .024)); BRASS = mat(CHROME, (.83, .56, .20)); COPPER = mat(CHROME, (.80, .38, .22))
BRIGHT = mat(CHROME, (.60, .61, .62)); SAW = mat(BLADE, (.95, .97, 1.0), 1.4); WOODB = mat(TIMBER, (.95, .88, .78), 1.3); DECK = mat(9, (.95, .90, .82), 1.0); LEATHER = mat(11, (.75, .62, .5), 2.5); OAK = mat(14, (1, .9, .8), 2.5); GLOW = mat(LAMP, hexc('ff8a2a')); GLOWG = mat(LAMP, hexc('35e060')); DIAL = mat(PLASTIC, (.85, .84, .78))
cs = lambda a: (math.cos(a), math.sin(a)); T = Matrix.Translation; RY = Matrix.Rotation(PI / 2, 4, 'Y'); RX = Matrix.Rotation(-PI / 2, 4, 'X')
PIVOT = {}

# ---------------------------------------------------------------- pieces the machines share
def side(m, P, x0, x1, c, bev=.014, **k): m.prism([(-z, y) for z, y in P], 0, x1 - x0, c, bev, 2, xf=T((x0, 0, 0)) @ RY, **k)          # an outline (z, y), thick along x
def bolts(m, pts, d, r=.016, c=BRIGHT, h=.018):
    if kit.FAR: return
    for p in pts: m.cyl(p, tuple(a + b * h for a, b in zip(p, d)), r, c, n=6, bev=0)
def ring_bolts(m, c, r, n, axis, r1=.016, s=1, a0=.2, h=.018):
    if kit.FAR: return
    for i in range(n):
        q, k = cs(a0 + i / n * 2 * PI); p = {'x': (c[0], c[1] + q * r, c[2] + k * r), 'z': (c[0] + q * r, c[1] + k * r, c[2]), 'y': (c[0] + q * r, c[1], c[2] + k * r)}[axis]; bolts(m, [p], [s * (axis == a) for a in 'xyz'], r1, h=h)
def put(m, o, c, axis='z'): m.merge(o, T(c) @ (RY if axis == 'x' else Matrix.Identity(4)))
def spoked(r, w, n=6, col=REDP, hub=.2, rim=.13, curved=True, face=BRIGHT):
    """a cast wheel with a heavy rim, turned bright on the outside, and tapering spokes; the axle runs along z"""
    m = Mesh(); h = w / 2; t = r * rim; m.lathe([(r, -h), (r, h)], face, n=44); m.lathe([(r, h), (r - t * .35, h), (r - t * .5, h * .72), (r - t, h * .62), (r - t, -h * .62), (r - t * .5, -h * .72), (r - t * .35, -h), (r, -h)], col, n=44)
    m.lathe([(0, -h * 1.05), (r * hub * .55, -h * 1.05), (r * hub, -h * .75), (r * hub, h * .75), (r * hub * .55, h * 1.05), (0, h * 1.05)], col, n=20); m.cyl((0, 0, -h * 1.3), (0, 0, h * 1.3), r * hub * .36, BRIGHT, n=12)
    for i in range(n):
        a = i / n * 2 * PI; b = [r * hub * .8, r * (hub + 1 - rim) / 2, r * (1 - rim) + .01]; off = [0, r * .07 if curved else 0, 0]; L = []
        for q, o, wd in zip(b, off, (r * .075, r * .055, r * .062)): L.append((q, o, wd))
        P = [(q, o - d) for q, o, d in L] + [(q, o + d) for q, o, d in L[::-1]]; m.prism(P, -h * .32, h * .32, col, min(.012, h * .2), 1, xf=Matrix.Rotation(a, 4, 'Z'), sharp=.9)
    return m
def pulley(r, w, col=REDP):
    m = Mesh(); h = w / 2; m.lathe([(r * .97, -h), (r, 0), (r * .97, h)], BRIGHT, n=30); m.lathe([(r * .97, h), (r * .84, h), (r * .80, h * .5), (r * .36, h * .4), (r * .32, h * 1.15), (0, h * 1.15)], col, n=30); m.lathe([(0, -h * 1.15), (r * .32, -h * 1.15), (r * .36, -h * .4), (r * .80, -h * .5), (r * .84, -h), (r * .97, -h)], col, n=30); return m
def bearing(m, x, y, z, r=.05, axis='z', w=.12, base=None, c=GREEN):
    """a pillow block with a bolted cap and a brass oil cup"""
    o = Mesh(); q = r * 1.9; b = y - base if base is not None else r * 2.1; o.prism(rounded([(-q * 1.9, -b), (q * 1.9, -b), (q * 1.9, -b + r * .8), (q * 1.05, -r * .4), (q, r * .7), (q * .6, q), (-q * .6, q), (-q, r * .7), (-q * 1.05, -r * .4), (-q * 1.9, -b + r * .8)], r * .35, 2), -w / 2, w / 2, c, .008, 1)
    for s in (-1, 1): o.cyl((s * q * 1.5, -b + r * .8, 0), (s * q * 1.5, -b + r * 1.25, 0), r * .30, BRIGHT, n=6, bev=0); o.cyl((s * q * .8, r * .5, 0), (s * q * .8, r * 1.7, 0), r * .24, BRIGHT, n=6, bev=0)
    o.cyl((0, q, 0), (0, q + r * .5, 0), r * .22, BRASS, n=8, bev=0); o.cyl((0, q + r * .5, 0), (0, q + r * 1.5, 0), r * .48, BRASS, n=10, r1=r * .4); o.cyl((0, 0, -w * .62), (0, 0, w * .62), r * .95, BRASS, n=14); put(m, o, (x, y, z), axis)
def foot(m, x, z, h, sx=1, c=GREEN, w=.10):
    """a cast leg that widens into a bolted foot"""
    m.box((x, h / 2 + .02, z), (w, h - .04, w * .8), c, .014, 2, taper=(1.25, 1.2)); m.box((x, .035, z), (w * 2.3, .07, w * 2.0), c, .016, 2, taper=(.80, .8)); bolts(m, [(x - w * .85, .07, z), (x + w * .85, .07, z)], (0, 1, 0), .016)
def bed(m, x0, x1, legs, wd=.64, c=GREEN, y=LY - .36):
    """roller table: two channel rails on cast legs"""
    for s in (-1, 1):
        z = s * wd / 2; m.box(((x0 + x1) / 2, y, z), (x1 - x0, .15, .014), c, .004, 1)
        for q in (-1, 1): m.box(((x0 + x1) / 2, y + q * .070, z + s * .026), (x1 - x0, .014, .062), c, .003, 1)
    for i in range(legs):
        x = x0 + .12 + (x1 - x0 - .24) * i / max(1, legs - 1)
        for s in (-1, 1): foot(m, x, s * wd / 2, y - .07, c=c, w=.085)
        m.cyl((x, .24, -wd / 2), (x, .24, wd / 2), .018, IRON, n=8); m.box((x, y - .03, 0), (.06, .07, wd), c, .008, 1)
def roller(m, x, y, r, l, ends=True):
    m.lathe([(0, -l / 2), (r * .82, -l / 2), (r, -l / 2 + .012), (r, l / 2 - .012), (r * .82, l / 2), (0, l / 2)], BRIGHT, (x, y, 0), 16); m.cyl((x, y, -l / 2 - .07), (x, y, l / 2 + .07), r * .34, IRON, n=8)
    if ends:
        for s in (-1, 1): m.box((x, y - .012, s * (l / 2 + .055)), (r * 1.5, r * 1.5 + .02, .045), IRON, .008, 1)
def rollers(m, xs, y, r=.07, l=.50):
    for x in xs: roller(m, x, y, r, l)
def handwheel(m, c, r, axis='z', s=1):
    o = Mesh(); o.lathe([(r - .014, -.014), (r, -.014), (r + .008, 0), (r, .014), (r - .014, .014), (r - .022, 0), (r - .014, -.014)], REDP, n=24); o.cyl((0, 0, -.03 * s), (0, 0, .03 * s), .03, REDP, n=12)
    for i in range(4): a, b = cs(i * PI / 2 + .4); o.cyl((0, 0, 0), (a * r * .95, b * r * .95, 0), .010, REDP, n=6)
    a, b = cs(1.2); o.cyl((a * r, b * r, 0), (a * r, b * r, .09 * s), .014, OAK, n=8); put(m, o, c, axis)
def gauge(m, c, r=.06, d=(0, 0, 1)):
    if kit.FAR: return
    v = V(c); n = V(d); m.cyl(c, tuple(v + n * .035), r, BRASS, n=18); m.cyl(tuple(v + n * .035), tuple(v + n * .038), r * .84, DIAL, n=18, bev=0); q = V((0, 1, 0)).cross(n); a = v + n * .042; m.cyl(tuple(a), tuple(a + (V((0, 1, 0)) * .8 + q * .6) * r * .7), .004, SOOT, n=4, bev=0)
def plaque(m, c, w=.2, h=.09, d='z'):
    if kit.FAR: return
    dm = (w, h, .008) if d == 'z' else (.008, h, w); m.box(c, dm, BRASS, 0); k = [(-1, -1), (1, 1), (-1, 1), (1, -1)]
    bolts(m, [(c[0] + (a * w * .42 if d == 'z' else .004), c[1] + b * h * .36, c[2] + (.004 if d == 'z' else a * w * .42)) for a, b in k], (0, 0, 1) if d == 'z' else (1, 0, 0), .006, h=.004)
def blade(r, teeth, th=.006, hub=.16):
    """a circular saw blade with hooked teeth, axle along z"""
    m = Mesh(); P = []
    for i in range(teeth): a = i / teeth * 2 * PI; w = 2 * PI / teeth; P += [(r * .92 * math.cos(a), r * .92 * math.sin(a)), (r * .945 * math.cos(a + w * .45), r * .945 * math.sin(a + w * .45)), (r * 1.03 * math.cos(a + w * .93), r * 1.03 * math.sin(a + w * .93))]
    m.prism(P, -th / 2, th / 2, SAW, 0, 1); 
    for s in (-1, 1): m.cyl((0, 0, s * th / 2), (0, 0, s * (th / 2 + .022)), r * hub, BRIGHT, n=18); m.cyl((0, 0, s * .02), (0, 0, s * .05), r * hub * .4, IRON, n=6); ring_bolts(m, (0, 0, s * (th / 2 + .02)), r * hub * .72, 4, 'z', .010, s, h=.008)
    return m
def chain(m, x0, x1, y, r, z, n):
    if kit.FAR: return
    """a flat chain running round two sprockets"""
    L = 2 * (x1 - x0) + 2 * PI * r
    for k in range(n):
        s = k * L / n; w = x1 - x0
        if s < w: x, h, a = x0 + s, y + r, 0
        elif s - w < PI * r: b = (s - w) / r; x, h, a = x1 + math.sin(b) * r, y + math.cos(b) * r, -b
        elif s - w - PI * r < w: x, h, a = x1 - (s - w - PI * r), y - r, PI
        else: b = (s - 2 * w - PI * r) / r; x, h, a = x0 - math.sin(b) * r, y - math.cos(b) * r, PI - b
        for q in (-1, 1): m.box((x, h, z + q * (.030 if k % 2 else .019)), (L / n * 1.25, .034, .008), IRON, 0, 1, (0, 0, a))
        m.cyl((x + L / n * .5 * math.cos(a), h + L / n * .5 * math.sin(a), z - .04), (x + L / n * .5 * math.cos(a), h + L / n * .5 * math.sin(a), z + .04), .010, BRIGHT, n=5, bev=0)
def sprocket(r, n=12, w=.03, col=REDP):
    m = Mesh(); P = []
    for i in range(n): a = i / n * 2 * PI; b = 2 * PI / n; P += [tuple(q * v for v in cs(a + b * f)) for f, q in ((.05, r * .86), (.32, r * 1.05), (.55, r * 1.05), (.82, r * .86))]
    m.prism(P, -w / 2, w / 2, col, 0, 1); m.cyl((0, 0, -w * 1.6), (0, 0, w * 1.6), r * .38, col, n=14); return m
def rod(m, a, b, r, c=BRIGHT, n=10): m.cyl(a, b, r, c, n=n, bev=0)
def spring(m, a, b, r, turns=7, c=IRON):
    if kit.FAR: return
    a, b = V(a), V(b); d = b - a; u = d.normalized().orthogonal(); w = d.normalized().cross(u); N = turns * 7; m.tube([tuple(a + d * i / N + (u * math.cos(i / 7 * 2 * PI) + w * math.sin(i / 7 * 2 * PI)) * r) for i in range(N + 1)], r * .20, c, 5, 1)
def post(m, x, z, h, w=.14, c=GREEN):
    """a rolled H column on a bolted foot plate"""
    for s in (-1, 1): m.box((x, h / 2, z + s * w * .45), (w, h, .014), c, .003, 1)
    m.box((x, h / 2, z), (.014, h, w * .88), c, .003, 1); m.box((x, .015, z), (w * 2, .03, w * 2), c, .006, 1); bolts(m, [(x + a * w * .78, .03, z + b * w * .78) for a in (-1, 1) for b in (-1, 1)], (0, 1, 0), .016)
    for s in (-1, 1): m.prism([(0, 0), (w * .5, 0), (0, w * 1.1)], -.006, .006, c, 0, 1, xf=T((x + s * .007, .03, z)) @ Matrix.Scale(1, 4) @ (Matrix.Rotation(PI, 4, 'Y') if s < 0 else Matrix.Identity(4)))
def beam_x(m, x0, x1, y, z, h=.14, w=.12, c=GREEN):
    for s in (-1, 1): m.box(((x0 + x1) / 2, y + s * h * .46, z), (x1 - x0, .014, w), c, .003, 1)
    m.box(((x0 + x1) / 2, y, z), (x1 - x0, h * .9, .012), c, .003, 1)
def beam_z(m, z0, z1, y, x, h=.14, w=.12, c=GREEN):
    for s in (-1, 1): m.box((x, y + s * h * .46, (z0 + z1) / 2), (w, .014, z1 - z0), c, .003, 1)
    m.box((x, y, (z0 + z1) / 2), (.012, h * .9, z1 - z0), c, .003, 1)
class Machine(dict):
    def part(s, k, pivot=None):
        if k not in s: s[k] = Mesh(); s.pivot = getattr(s, 'pivot', {}); s.pivot[k] = pivot or (0, 0, 0)
        return s[k]

# ---------------------------------------------------------------- 1. log deck, x = 0 in the middle of the deck
def deck():
    M = Machine(); m = M.part('body'); z0, z1, y0, y1 = 4.0, .42, 1.36, LY - .22; dy = lambda z: y1 + (y0 - y1) * (z - z1) / (z0 - z1); an = math.atan2(y0 - y1, z0 - z1); L = math.hypot(z0 - z1, y0 - y1)
    for s in (-.85, .85):
        m.box((s, (y0 + y1) / 2 - .085, (z0 + z1) / 2), (.15, .17, L), WOODB, .016, 2, (-an, 0, 0)); m.box((s, (y0 + y1) / 2 + .010, (z0 + z1) / 2), (.07, .022, L), BRIGHT, .004, 1, (-an, 0, 0))
        for z in (z0 - .18, (z0 + z1) / 2, z1 + .22):
            h = dy(z) - .17; m.box((s, h / 2 + .03, z), (.15, h, .15), WOODB, .014, 2); m.box((s, .05, z), (.26, .10, .26), mat(0, (.9, .9, .9), 1), .02); m.box((s, h - .02, z), (.17, .14, .17), IRON, .004, 1); bolts(m, [(s + math.copysign(.085, s), h - .02 + q, z) for q in (-.04, .04)], (math.copysign(1, s), 0, 0), .016)
        a, b = (s, .25, z0 - .25), (s, dy(2.2) - .2, 2.35); m.box(tuple((V(a) + V(b)) / 2), (.09, .10, (V(a) - V(b)).length), WOODB, .01, 1, (math.atan2(b[1] - a[1], a[2] - b[2]), 0, 0))
        m.prism(rounded([(-.02, -.05), (.20, -.05), (.22, .30), (.14, .36), (.08, .30), (.06, .10), (-.02, .06)], .03, 2), -.035, .035, REDP, .008, 1, xf=T((s, y0 - .02, z0 - .16)) @ Matrix.Rotation(-PI / 2, 4, 'Y'))        # horns that stop a log rolling off at the back
    for z in (z0 - .18, z1 + .22): m.box((0, .38, z), (1.6, .13, .09), WOODB, .012, 1)
    rod(m, (-.98, y1 - .10, z1 + .10), (.98, y1 - .10, z1 + .10), .028, BRIGHT)
    for s in (-1, 1): bearing(m, s * .93, y1 - .10, z1 + .10, .032, 'x', .07)
    k = M.part('kick', (0, y1 - .10, z1 + .10))
    for s in (-.62, .62): k.prism(rounded([(-.07, -.06), (.07, -.06), (.09, .16), (.14, .36), (.07, .40), (-.02, .30), (-.07, .16)], .03, 2), -.035, .035, REDP, .008, 1, xf=T((s, 0, 0)) @ RY); k.cyl((s - .06, 0, 0), (s + .06, 0, 0), .065, REDP, n=14)
    # chain conveyor that carries the logs to the debarker
    a, b = -1.5, 3.0; bed(m, a - .05, b + .05, 5)
    for s in (-1, 1): m.prism([(0, 0), (.02, 0), (.13, .20), (.11, .21)], 0, b - a, BRIGHT, .003, 1, xf=T((a, LY - .30, s * .17)) @ (Matrix(((0, 0, 1, 0), (0, 1, 0, 0), (-1, 0, 0, 0), (0, 0, 0, 1))) @ Matrix.Translation((0, 0, 0)) if s < 0 else T((b - a, 0, 0)) @ Matrix(((0, 0, -1, 0), (0, 1, 0, 0), (1, 0, 0, 0), (0, 0, 0, 1)))))
    chain(M.part('chain'), a + .1, b - .1, LY - .33, .065, 0, 62)
    for i in range(6): x = a + .3 + i * .75; M.part('lugs').prism(rounded([(-.05, 0), (.05, 0), (.035, .10), (-.02, .12)], .012, 1), -.09, .09, REDP, .006, 1, xf=T((x, LY - .25, 0)))
    for i, x in enumerate((a + .1, b - .1)): w = M.part(f'wheel{i}', (x, LY - .33, 0)); w.merge(sprocket(.10)); w.cyl((0, 0, -.42), (0, 0, .46), .024, BRIGHT, n=10); [bearing(m, x, LY - .33, s * .385, .030, 'z', .06) for s in (-1, 1)]
    M['wheel0'].merge(spoked(.19, .055, 5), T((0, 0, .50))); return M

# ---------------------------------------------------------------- 2. ring debarker
def debarker():
    M = Machine(); m = M.part('body'); m.lathe([(.44, -.29), (.76, -.29), (.82, -.23), (.82, .23), (.76, .29), (.44, .29)], GREEN, (0, LY, 0), 44, 'x'); m.lathe([(.44, .29), (.41, .27), (.41, -.27), (.44, -.29)], IRON, (0, LY, 0), 44, 'x')
    for s in (-1, 1):
        Q = [(.415, .29), (.60, .29), (.60, .325), (.575, .34), (.44, .34), (.415, .325)]; m.lathe(Q if s > 0 else [(r, -x) for r, x in Q[::-1]], CREAM, (0, LY, 0), 40, 'x'); ring_bolts(m, (s * .335, LY, 0), .51, 14, 'x', .017, s); ring_bolts(m, (s * .285, LY, 0), .715, 18, 'x', .013, s)
    for x in (-.14, .14): m.lathe([(.82, x - .025), (.85, x - .02), (.85, x + .02), (.82, x + .025)], GREEN, (0, LY, 0), 44, 'x')
    side(m, rounded([(-.80, .06), (.80, .06), (.80, .22), (.70, .34), (.62, .62), (-.62, .62), (-.70, .34), (-.80, .22)], .04, 2), -.24, .24, GREEN); m.box((0, .05, 0), (.94, .10, 1.78), DGREEN, .02); bolts(m, [(x, .10, z) for x in (-.38, .38) for z in (-.80, .80)], (0, 1, 0), .022)
    r = M.part('ring', (0, LY, 0)); r.lathe([(.405, -.19), (.405, .19), (.33, .19), (.33, -.19), (.405, -.19)], REDP, n=36, axis='x')
    for i in range(6):
        q = Mesh()
        q.prism(rounded([(-.05, .37), (.05, .37), (.085, .30), (.075, .245), (.045, .24), (.03, .30)], .012, 2), -.045, .045, REDP, .006, 1); q.prism([(.080, .275), (.095, .27), (.030, .228), (.022, .240)], -.055, .055, BRIGHT, .003, 1); q.cyl((.015, .345, -.21), (.015, .345, .21), .026, BRIGHT, n=10)
        r.merge(q, Matrix.Rotation(i / 6 * 2 * PI, 4, 'X') @ RY)
    # feed rollers on sprung arms, before and after the ring
    for s in (-1, 1):
        m.box((s * .50, LY + .78, 0), (.50, .10, .18), GREEN, .02); m.box((s * .40, LY + .66, 0), (.16, .26, .30), GREEN, .02); p = M.part('press' + 'LR'[s > 0], (s * .66, LY + .74, 0))
        for z in (-.20, .20): p.prism(rounded([(-.05, .06), (.05, .06), (.045, -.40), (-.045, -.40)], .03, 2), z - .018, z + .018, GREEN, .005, 1)
        p.cyl((0, 0, -.24), (0, 0, .24), .035, BRIGHT, n=12); f = M.part('feed' + 'LR'[s > 0], (s * .66, LY + .36, 0)); f.lathe([(0, -.17), (.11, -.17), (.085, 0), (.11, .17), (0, .17)], IRON, n=16)
        for k in range(8):
            c, q = cs(k / 8 * 2 * PI)
            for z in (-.13, -.045, .045, .13): f.cyl((c * .08, q * .08, z), (c * .125, q * .125, z), .016, BRIGHT, r1=.004, n=5, bev=0)
        f.cyl((0, 0, -.25), (0, 0, .25), .026, BRIGHT, n=8); spring(m, (s * .60, LY + .70, .30), (s * .60, LY + .42, .30), .034); rod(m, (s * .60, LY + .82, .30), (s * .60, LY + .38, .30), .010)
    # drive on top, bark chute at the front, small fittings
    m.box((0, LY + .86, -.30), (.42, .12, .40), GREEN, .02)
    for s in (-1, 1): bearing(m, s * .17, 1.98, -.35, .038, 'x', .08, 1.84)
    p = M.part('pulley', (0, 1.98, -.35)); put(p, pulley(.17, .13), (0, 0, 0), 'x'); p.cyl((-.27, 0, 0), (.27, 0, 0), .026, BRIGHT, n=10)
    side(m, [(.60, .40), (1.22, .12), (1.22, .15), (.60, .46)], -.30, .30, ALU, .003); [side(m, [(.58, .40), (1.22, .12), (1.22, .22), (.62, .62)], x - .008, x + .008, ALU, .002) for x in (-.30, .30)]
    m.box((0, LY - .08, .832), (.30, .28, .03), DGREEN, .012); m.tube([(-.08, LY - .02, .85), (-.08, LY - .02, .90), (.08, LY - .02, .90), (.08, LY - .02, .85)], .011, BRIGHT, 6, 1); bolts(m, [(a * .125, LY - .08 + b * .115, .845) for a in (-1, 1) for b in (-1, 1)], (0, 0, 1), .011); plaque(m, (0, LY - .15, .85), .16, .07)
    for i in range(3): m.tube([(-.20 + i * .05, LY + .80, .12), (-.20 + i * .05, LY + .94, .22), (-.1 + i * .05, LY + .90, .40), (-.1 + i * .04, LY + .72, .46)], .010, COPPER, 6)
    m.cyl((.12, LY + .80, .20), (.12, LY + .93, .20), .045, BRASS, n=14); return M

# ---------------------------------------------------------------- 3. head saw with its carriage, x = 0 at the blade
def headsaw():
    M = Machine(); m = M.part('body'); BZ = HALF + .006; X0, X1 = -3.19, 2.9
    for x in np.arange(X0 + .2, X1, .64): m.box((x, .11, -.14), (.17, .20, .98), WOODB, .012, 1)
    for s in (-1, 1): z = -.14 + s * .26; m.box(((X0 + X1) / 2, .225, z), (X1 - X0, .02, .11), GREYST, .003, 1); m.box(((X0 + X1) / 2, .265, z), (X1 - X0, .07, .018), GREYST, 0, 1); m.box(((X0 + X1) / 2, .315, z), (X1 - X0, .034, .052), BRIGHT, .008, 1); bolts(m, [(x, .235, z + q * .042) for x in np.arange(X0 + .2, X1, .64) for q in (-1, 1)], (0, 1, 0), .012)
    for x in (X0 + .03,): m.box((x, .42, -.14), (.10, .22, .74), WOODB, .015); m.box((x + math.copysign(.055, -x), .42, -.14), (.03, .16, .30), TYRE, .01)
    c = M.part('car', (0, 0, 0))
    for z in (-.42, .10): c.box((0, .485, z), (2.5, .13, .11), GREEN, .014)
    for x in (-1.18, -.8, 0, .8, 1.18): c.box((x, .485, -.16), (.10, .11, .46), GREEN, .01, 1)
    for i in range(3): c.box((0, .56, -.36 + i * .165), (2.46, .028, .158), DECK, .004, 1)
    for x in (-1.0, 1.0):
        for z in (-.40, .12): w = M.part(f'cw{int(x > 0)}{int(z > 0)}', (x, .432, z)); w.lathe([(0, -.03), (.10, -.03), (.10, .018), (.135, .022), (.135, .034), (.04, .038), (0, .038)] if z > 0 else [(0, -.06), (.04, -.06), (.04, -.04), (.135, -.036), (.135, -.022), (.10, -.018), (.10, .03), (0, .03)], REDP, n=22); c.box((x, .46, z + (-.055 if z > 0 else -.075)), (.16, .10, .03), GREEN, .01, 1)
    for x in (-.85, .85):          # head blocks: a slide, a tall knee, and the dog that bites the log
        c.box((x, .62, -.135), (.17, .10, .55), GREEN, .014); c.box((x, .682, -.045), (.12, .026, .37), BRIGHT, .004, 1)
        side(c, rounded([(-.46, .67), (-.20, .67), (-.245, .80), (-.255, 1.30), (-.33, 1.36), (-.40, 1.28), (-.42, .86)], .03, 2), x - .055, x + .055, GREEN, .012)
        c.box((x, 1.0, -.248), (.08, .56, .014), BRIGHT, .003, 1); bearing(c, x, .60, -.50, .030, 'x', .08)
        d = M.part('dog' + 'LR'[x > 0], (x, 1.26, -.32)); d.box((0, 0, .06), (.045, .045, .30), REDP, .008, 1); d.prism([(-.02, .02), (.02, .02), (.012, -.14), (-.004, -.14)], -.02, .02, BRIGHT, .003, 1, xf=T((0, 0, .20)) @ RY); d.cyl((-.05, 0, -.06), (.05, 0, -.06), .035, REDP, n=12); d.cyl((0, 0, -.06), (0, .26, -.16), .012, BRIGHT, n=8); d.ball((0, .27, -.165), .026, SOOT)
    c.cyl((-1.2, .60, -.50), (1.22, .60, -.50), .022, BRIGHT, n=10); c.merge(sprocket(.13, 16, .03), T((1.14, .60, -.50)) @ RY); c.cyl((1.20, .60, -.50), (1.20, 1.16, -.62), .016, BRIGHT, n=8); c.cyl((1.20, 1.06, -.60), (1.20, 1.20, -.63), .024, OAK, n=8)
    # husk: the heavy frame that carries the saw's axle
    for z in (.42, 1.08): side(m, rounded([(z - .07, .04), (z + .07, .04), (z + .06, .50), (z - .06, .50)], .02, 2), -.34, .34, GREEN)
    for x in (-.29, .29): m.box((x, .36, .75), (.09, .14, .70), GREEN, .014); m.box((x, .06, .75), (.13, .12, .92), GREEN, .016); bolts(m, [(x, .12, z) for z in (.56, .94)], (0, 1, 0), .02)
    for z in (.44, 1.06): bearing(m, 0, .60, z, .050, 'z', .13, .48)
    b = M.part('blade', (0, .60, BZ)); b.merge(blade(.60, 32, .008, .17)); b.cyl((0, 0, 0), (0, 0, 1.12), .034, BRIGHT, n=12); b.merge(pulley(.17, .20), T((0, 0, .57)))
    # hood over the back of the blade, with a splitter that keeps the slab off the teeth
    an = [math.radians(8 + 74 * i / 9) for i in range(10)]; P = [(.66 * math.cos(a), .60 + .66 * math.sin(a)) for a in an] + [(.72 * math.cos(a), .60 + .72 * math.sin(a)) for a in an[::-1]]; m.prism(P, BZ + .10, BZ + .17, REDP, .006, 1, smooth=50); m.prism([(.66 * math.cos(a), .60 + .66 * math.sin(a)) for a in an] + [(.40, .84)], BZ + .155, BZ + .17, REDP, .003, 1); m.box((.62, .42, BZ + .17), (.10, .62, .06), GREEN, .012); m.box((.60, .06, BZ + .22), (.22, .12, .30), GREEN, .014)
    m.prism([(.63, .62), (.70, .62), (.73, 1.14), (.68, 1.14)], BZ - .006, BZ + .006, BRIGHT, .002, 1)
    # setworks lever at the operator's place, and the arm that turns the log
    m.box((-1.35, .30, .78), (.24, .60, .22), GREEN, .02); m.box((-1.35, .62, .78), (.28, .06, .26), IRON, .012); plaque(m, (-1.35, .40, .894), .15, .07)
    for i, x in enumerate((-1.42, -1.28)): m.cyl((x, .64, .78), (x + .02, 1.02, .78 + .10 * (1 - 2 * i)), .012, BRIGHT, n=8); m.ball((x + .02, 1.04, .78 + .105 * (1 - 2 * i)), .030, REDP if i else SOOT)
    t = M.part('turner', (-1.75, .52, .30)); t.prism(rounded([(-.05, 0), (.05, 0), (.045, .40), (.10, .52), (.02, .50), (-.045, .40)], .02, 2), -.035, .035, REDP, .008, 1, xf=RY); [t.prism([(0, 0), (.07, .02), (0, .05)], -.018, .018, BRIGHT, 0, 1, xf=T((0, .06 + i * .10, -.045)) @ Matrix.Rotation(PI / 2, 4, 'Y')) for i in range(4)]; m.box((-1.75, .30, .30), (.18, .44, .14), GREEN, .014); return M

# ---------------------------------------------------------------- 4. gang saw
def gangsaw():
    M = Machine(); m = M.part('body'); m.box((0, .07, 0), (1.10, .14, 1.62), DGREEN, .025); bolts(m, [(x, .14, z) for x in (-.46, .46) for z in (-.70, .70)], (0, 1, 0), .026)
    for s in (-1, 1):          # two cast side frames, each with openings
        z0, z1 = sorted((s * .42, s * .55)); O = rounded([(-.42, .12), (-.18, .12), (-.13, .34), (.13, .34), (.18, .12), (.42, .12), (.34, .75), (.26, 1.35), (.25, 2.16), (.31, 2.40), (-.31, 2.40), (-.25, 2.16), (-.26, 1.35), (-.34, .75)], .06, 2); m.prism(O, z0, z1, GREEN, .018, 2)
        zz = s * .555
        for P in ([(-.17, .52), (.17, .52), (.14, .74), (-.14, .74)], [(-.13, 1.36), (.13, 1.36), (.12, 2.02), (-.12, 2.02)]): m.prism(rounded(P, .05, 2), min(zz, zz - s * .012), max(zz, zz - s * .012) + .001, DGREEN, .002, 1); m.tube([(x, y, zz) for x, y in grow(rounded(P, .05, 2), .012)] + [(grow(rounded(P, .05, 2), .012)[0]) + (zz,)], .012, GREEN, 5, 1)
        for x in (-.20, .20): m.box((x, 1.28, s * .385), (.055, 1.80, .06), BRIGHT, .006, 1)
        bearing(m, 0, 2.72, s * .48, .055, 'z', .13, 2.40); m.box((0, 2.42, s * .48), (.66, .07, .22), GREEN, .014)
    m.box((0, 2.28, 0), (.40, .16, .86), GREEN, .025); m.box((0, .17, 0), (.44, .14, .86), GREEN, .02); m.box((.0, 2.28, 0), (.42, .05, .60), CREAM, .008, 1)
    S = M.part('sash', (0, LY, 0))
    for y in (-.56, .56): S.box((0, y, 0), (.30, .12, .70), REDP, .018); S.box((0, y * .86, 0), (.18, .05, .52), BRIGHT, .006, 1)
    for s in (-1, 1): S.box((0, 0, s * .335), (.22, 1.10, .05), REDP, .012); [S.box((x, y, s * .345), (.10, .16, .07), BRASS, .008, 1) for x in (-.17, .17) for y in (-.46, .46)]; S.cyl((0, .56, s * .30), (0, .56, s * .80), .035, BRIGHT, n=12)
    for i in range(6):
        z = (i - 2.5) * .068; P = [(.055, -.50), (.055, .50), (-.055, .50)]; n = 14
        for k in range(n): y = .46 - k * .92 / n; P += [(-.055, y), (-.080, y - .92 / n * .75)]
        P += [(-.055, -.50)]; S.prism(P, z - .003, z + .003, SAW, 0, 1)
        for y in (-.50, .50): S.box((0, y, z), (.12, .07, .022), IRON, .004, 1)
    for s in (-1, 1):
        w = M.part('crank' + 'LR'[s > 0], (0, 2.72, s * .66)); w.merge(spoked(.37, .09, 5)); w.prism(rounded([(-.24, -.14), (-.14, -.28), (.14, -.28), (.24, -.14)], .05, 2), -.055, .055, REDP, .01, 1) ; w.cyl((0, .17, s * .02), (0, .17, s * .13), .032, BRIGHT, n=12)
        r = M.part('rod' + 'LR'[s > 0], (0, 2.72, s * .76)); L = 1.11; r.box((0, -L / 2, 0), (.055, L - .1, .034), BRIGHT, .008, 1); [r.cyl((x, y, -.03), (x, y, .03), .062, BRASS, n=16) for x, y in ((0, 0), (0, -L))]
    ax = M.part('axle', (0, 2.72, 0)); ax.cyl((0, 0, -.80), (0, 0, .72), .040, BRIGHT, n=14); m.box((.10, 2.72, -.86), (.34, .24, .22), IRON, .03); m.cyl((.26, 2.72, -.86), (.70, 2.72, -.86), .035, BRIGHT, n=12)
    # feed: rollers with a sprung press roller above, set by a hand wheel
    for s in (-1, 1):
        x = s * .47; m.box((x, LY + .52, 0), (.12, .12, .98), GREEN, .016); [m.box((s * .36, LY + .52, z), (.22, .10, .08), GREEN, .012) for z in (-.45, .45)]
        for z in (-.27, .27): m.box((x, LY + .37, z), (.07, .30, .05), GREEN, .010, 1)
        roller(m, x, LY + HALF + .085, .075, .44, False); 
        for i in range(9): m.lathe([(.075, -.004), (.083, 0), (.075, .004)], BRIGHT, (x, LY + HALF + .085, -.18 + i * .045), 14)
        m.cyl((x, LY + .50, 0), (x, LY + .80, 0), .022, BRIGHT, n=10); m.merge((lambda o: (handwheel(o, (0, 0, 0), .12), o)[1])(Mesh()), T((x, LY + .80, 0)) @ RX)
    bed(m, -1.22, -.44, 2); rollers(m, (-1.05, -.72), LY - HALF - .085); bed(m, .44, 3.42, 4); rollers(m, np.arange(.62, 3.4, .42), LY - HALF - .085); plaque(m, (0, 2.28, .435), .26, .10); gauge(m, (.18, 1.18, .552), .055)
    return M

# ---------------------------------------------------------------- 5. trim saw
def trimsaw():
    M = Machine(); m = M.part('body'); bed(m, -1.25, 1.32, 3, .74); rollers(m, np.arange(-1.05, 1.3, .42), LY - HALF - .085, .07, .56)
    for s in (-1, 1):
        x = s * 1.62; side(m, rounded([(-.78, .05), (-.40, .05), (-.44, .30), (-.46, 1.70), (-.40, 1.84), (-.10, 1.92), (.20, 1.92), (.20, 2.06), (-.50, 2.06), (-.62, 1.96), (-.68, 1.70), (-.70, .30)], .05, 2), x - .07, x + .07, GREEN, .016); m.box((x, .035, -.59), (.26, .07, .56), GREEN, .016); bolts(m, [(x + a * .10, .07, z) for a in (-1, 1) for z in (-.82, -.36)], (0, 1, 0), .02)
        side(m, rounded([(-.60, .55), (-.54, .55), (-.55, 1.45), (-.60, 1.45)], .02, 2), x - .076, x + .076, DGREEN, .002)
    m.cyl((-1.72, 1.98, 0), (1.72, 1.98, 0), .045, BRIGHT, n=14); m.box((0, 1.98, -.52), (3.2, .13, .11), GREEN, .016); m.box((0, 1.98, -.462), (2.9, .035, .006), CREAM, 0); [m.box((x, 1.98, -.26), (.07, .08, .48), GREEN, .012) for x in (-.55, .55)]; [bearing(m, s * 1.62, 1.98, 0, .045, 'x', .16) for s in (-1, 1)]; plaque(m, (0, 1.98, -.458), .26, .08)
    for s in (-1, 1):          # swinging saws with their own guards, belts and weights
        t = M.part('swing' + 'LR'[s > 0], (s * 1.20, 1.98, 0)); L = -.86; t.cyl((-.07, 0, 0), (.07, 0, 0), .085, REDP, n=18); [t.prism(rounded([(-.055, .05), (.055, .05), (.04, L - .02), (-.04, L - .02)], .03, 2), q - .012, q + .012, REDP, .005, 1, xf=RY) for q in (-.045, .045)]; [t.cyl((-.05, L * f, 0), (.05, L * f, 0), .018, BRIGHT, n=8) for f in (.35, .65)]
        a = [math.radians(-20 + 220 * i / 12) for i in range(13)]; t.prism([(.37 * math.cos(q), L + .37 * math.sin(q)) for q in a] + [(.20 * math.cos(q), L + .04 + .17 * math.sin(q)) for q in a[::-1]], -.045 - s * .0, .045, REDP, .008, 1, xf=T((-s * .0, 0, 0)) @ RY, smooth=50)
        t.cyl((s * .05, L, 0), (s * .28, L, 0), .075, IRON, n=16); t.cyl((s * .28, L, 0), (s * .31, L, 0), .055, BRIGHT, n=14); [t.cyl((s * (.09 + .04 * i), L, 0), (s * (.105 + .04 * i), L, 0), .088, IRON, n=16, bev=0) for i in range(4)]
        t.box((0, .02, -.16), (.04, .05, .30), REDP, .010, 1); t.cyl((-.05, .02, -.32), (.05, .02, -.32), .085, IRON, n=16)
        b = M.part('blade' + 'LR'[s > 0], (s * 1.20 - s * .0, 1.98 + L, 0)); b.merge(blade(.33, 28, .005, .2), RY)
        m.tube([(s * 1.45, 2.03, -.45), (s * 1.42, 2.12, -.2), (s * 1.36, 1.95, .06), (s * 1.40, 1.60, .03)], .014, SOOT, 6)
    k = M.part('tip', (0, LY, 0))          # arms that lay the pack of boards flat
    for x in (-.72, 0, .72): side(k, rounded([(-.27, -.21), (.30, -.21), (.32, -.165), (-.205, -.175), (-.205, .20), (-.25, .22), (-.28, .16)], .02, 2), x - .035, x + .035, REDP, .008); k.box((x, -.166, .05), (.075, .012, .46), BRIGHT, .003, 1)
    k.cyl((-.95, -.20, -.27), (.95, -.20, -.27), .026, BRIGHT, n=10); m.box((1.50, 1.30, .50), (.20, .26, .12), IRON, .018); m.cyl((1.50, .02, .50), (1.50, 1.18, .50), .028, GREEN, n=10); m.cyl((1.50, 0, .50), (1.50, .04, .50), .11, GREEN, n=14); [m.cyl((1.45 + i * .05, 1.35, .56), (1.45 + i * .05, 1.35, .58), .017, c, n=10) for i, c in enumerate((GLOWG, AMBER, RED))]; m.cyl((1.50, 1.25, .56), (1.50, 1.19, .64), .010, BRIGHT, n=8); m.ball((1.50, 1.185, .65), .022, REDP); return M

# ---------------------------------------------------------------- 6. planer
UP = .215          # the boards pass this much higher than the first drawing had them
def lift(v): y = v.y; d = 0 if y < .3 else UP * (y - .3) / .5 if y < .8 else UP * (1 - min(1, max(0, (y - 1.75) / .6))); return V((v.x, y + d, v.z))
def planer():
    M = Machine(); m = M.part('body'); m.warp = lift
    side(m, rounded([(-.46, .10), (.46, .10), (.44, .26), (.40, .30), (.40, .80), (.44, .86), (-.44, .86), (-.40, .80), (-.40, .30), (-.44, .26)], .03, 2), -.46, .46, GREEN, .02); m.box((0, .06, 0), (1.12, .12, 1.12), DGREEN, .025); bolts(m, [(x, .12, z) for x in (-.48, .48) for z in (-.48, .48)], (0, 1, 0), .022)
    m.prism(rounded([(-.32, .36), (.32, .36), (.32, .74), (-.32, .74)], .06, 2), .398, .412, DGREEN, .004, 1); m.box((0, .55, .418), (.44, .24, .016), GREEN, .01, 1); m.tube([(-.05, .60, .425), (-.05, .60, .465), (.07, .60, .465), (.07, .60, .425)], .010, BRIGHT, 6, 1); plaque(m, (0, .49, .428), .22, .08)
    m.box((0, .885, 0), (1.12, .05, .86), BRIGHT, .010); m.box((0, .905, 0), (1.10, .012, .50), BRIGHT, 0)
    for s in (-1, 1):          # cheeks with the slides for the head
        P = rounded([(-.42, .90), (.42, .90), (.36, 1.10), (.32, 1.44), (.20, 1.54), (-.20, 1.54), (-.32, 1.44), (-.36, 1.10)], .05, 2); m.prism(P, min(s * .36, s * .47), max(s * .36, s * .47), GREEN, .016, 2); [m.box((x, 1.22, s * .475), (.05, .50, .02), BRIGHT, .004, 1) for x in (-.16, .16)]; m.box((0, 1.26, s * .49), (.24, .20, .05), GREEN, .014); bolts(m, [(a * .08, 1.26 + b * .065, s * .515) for a in (-1, 1) for b in (-1, 1)], (0, 0, s), .013)
        m.cyl((0, 1.36, s * .49), (0, 1.62, s * .49), .018, BRIGHT, n=10)
    m.prism([(.33 * math.cos(a), 1.24 + .33 * math.sin(a)) for a in np.linspace(.12, PI - .12, 13)] + [(-.29, 1.24), (.29, 1.24)], -.355, .355, REDP, .012, 1, smooth=50)
    handle = [(-.12, 1.52, .20), (-.12, 1.60, .20), (-.12, 1.60, -.20), (-.12, 1.52, -.20)]; m.tube(handle, .012, BRIGHT, 6, 1)
    m.box((0, 1.62, 0), (.10, .06, 1.10), GREEN, .014); 
    for s in (-1, 1): m.merge(sprocket(.05, 9, .02), T((0, 1.665, s * .49)) @ RX)
    m.merge((lambda o: (handwheel(o, (0, 0, 0), .15), o)[1])(Mesh()), T((0, 1.72, .49)) @ RX); m.box((.24, 1.24, .482), (.035, .36, .008), BRASS, 0); [m.box((.236, 1.09 + i * .03, .488), (.022 if i % 5 else .03, .003, .002), SOOT, 0) for i in range(11)]
    for i, x in enumerate((-.38, .38)): f = M.part(f'feed{i}', (x, LY + .15 + UP, 0)); f.lathe([(0, -.33), (.055, -.33), (.06, -.32), (.06, .32), (.055, .33), (0, .33)], BRIGHT, n=18); f.cyl((0, 0, -.52), (0, 0, .56), .022, BRIGHT, n=10); f.merge(sprocket(.10 if i else .07, 14, .022), T((0, 0, .53)))
    h = M.part('head', (0, LY + .20 + UP, 0)); h.lathe([(0, -.33), (.09, -.33), (.09, .33), (0, .33)], IRON, n=14); [h.box((.092 * c, .092 * s, 0), (.012, .05, .62), BRIGHT, 0, 1, (0, 0, a)) for a in np.arange(4) * PI / 2 for c, s in (cs(a),)]; h.cyl((0, 0, -.56), (0, 0, .5), .026, BRIGHT, n=10); m.box((-.06, LY + .20, -.60), (.20, .18, .16), IRON, .02)
    # sheet metal pipe that sucks the shavings away
    m.prism([(-.18, 1.55), (.18, 1.55), (.13, 1.86), (-.13, 1.86)], -.20, .20, ALU, .006, 1) ; P = [(0, 1.84, 0), (0, 2.42, 0), (0, 2.66, -.10), (0, 2.76, -.36), (0, 2.76, -.80)]; m.tube(P, .13, ALU, 18, 7); m.cyl((0, 2.76, -.78), (0, 2.76, -3.45), .13, ALU, n=22); m.tube([(0, 2.76, -3.42), (0, 2.76, -3.62), (0, 2.66, -3.82), (0, 2.42, -3.90), (0, 1.60, -3.90)], .13, ALU, 18, 7)
    for p, a in (((0, 1.88, 0), 'y'), ((0, 2.35, 0), 'y'), ((0, 2.76, -.80), 'z'), ((0, 2.76, -2.10), 'z'), ((0, 2.76, -3.40), 'z'), ((0, 2.3, -3.90), 'y')): m.lathe([(.13, -.022), (.155, -.018), (.155, .018), (.13, .022)], GREYST, p, 22, a); ring_bolts(m, tuple(np.array(p) + np.array([0, .018 * (a == 'y'), .018 * (a == 'z')])), .143, 8, a, .008, h=.010)
    m.warp = None; bed(m, -1.18, -.60, 2, y=.96); rollers(m, (-1.0, -.74), 1.075, .055, .48); bed(m, .60, 4.0, 4, y=.96); rollers(m, np.arange(.78, 4.0, .40), 1.075, .055, .48); m.warp = lift; gauge(m, (-.24, 1.20, .475), .05); m.box((-.36, .58, .44), (.10, .16, .06), IRON, .012); [m.cyl((-.36, .55 + i * .06, .47), (-.36, .55 + i * .06, .485), .018, c, n=10) for i, c in enumerate((RED, GLOWG))]; return M

# ---------------------------------------------------------------- oak barrel below the end of the planer's pipe, x = 0, z = 0 in its middle
BH = .96; barrel_r = lambda y: .315 + .085 * (1 - ((y - BH / 2) / (BH / 2)) ** 2)          # how wide it is outside at a height
def barrel():
    M = Machine(); m = M.part('body'); n = 16 if kit.FAR else 20; K = 4 if kit.FAR else 6; rnd = np.random.RandomState(5); t = .024; lay, col, rep = mat(2, (.80, .56, .34), 1.5); gap = 0 if kit.FAR else .03
    def quad(q, uv, k):
        a, b, c, d = (np.array(v) for v in q); N = np.cross(b - a, c - a); N = N / np.linalg.norm(N)
        for i in (0, 1, 2, 0, 2, 3): m.P.append(tuple(q[i])); m.N.append(tuple(N)); m.U.append(uv[i]); m.C.append(tuple(v * k for v in col)); m.L.append(lay)
    for i in range(n):          # staves, a dark joint between two of them
        a0, a1 = (i + gap) / n * 2 * PI, (i + 1 - gap) / n * 2 * PI; k = rnd.uniform(.78, 1.08); u0 = rnd.uniform(0, 4); w = 2 * PI * .36 / n * rep; pt = lambda a, y, d: (math.sin(a) * (barrel_r(y) - d), y, math.cos(a) * (barrel_r(y) - d))
        for j in range(K):
            y0, y1 = BH * j / K, BH * (j + 1) / K; uv = [(u0, y0 * rep), (u0 + w, y0 * rep), (u0 + w, y1 * rep), (u0, y1 * rep)]; quad([pt(a0, y0, 0), pt(a1, y0, 0), pt(a1, y1, 0), pt(a0, y1, 0)], uv, k)
            if not kit.FAR: b0, b1 = a1, a0 + 2 * PI / n + .06 / n * PI; quad([pt(b0, y0, .008), pt(b0 + .06 * 2 * PI / n, y0, .008), pt(b0 + .06 * 2 * PI / n, y1, .008), pt(b0, y1, .008)], uv, .25)
            if y1 > BH * .3: quad([pt(a1, y0, t), pt(a0, y0, t), pt(a0, y1, t), pt(a1, y1, t)], uv, k * .7)
        quad([pt(a0, BH, 0), pt(a1, BH, 0), pt(a1, BH, t), pt(a0, BH, t)], [(u0, 0), (u0 + w, 0), (u0 + w, .05), (u0, .05)], k * 1.1)
    m.lathe([(0, .05), (.33, .05)][::-1], WOODB, (0, 0, 0), 16, 'y')
    for y, h in ((.055, .05), (.27, .042), (.69, .042), (.905, .05)):          # iron hoops with a rivet
        if kit.FAR:
            lay, col = GREYST[:2]
            for i in range(n): a0, a1 = i / n * 2 * PI, (i + 1) / n * 2 * PI; quad([pt(a0, y - h / 2, -.010), pt(a1, y - h / 2, -.010), pt(a1, y + h / 2, -.010), pt(a0, y + h / 2, -.010)], [(0, 0), (.1, 0), (.1, .1), (0, .1)], 1)
            continue
        m.lathe([(barrel_r(y - h / 2) - .002, y - h / 2), (barrel_r(y - h / 2) + .006, y - h / 2), (barrel_r(y + h / 2) + .006, y + h / 2), (barrel_r(y + h / 2) - .002, y + h / 2)], GREYST, (0, 0, 0), 24, 'y')
        a = .6 + y; [m.ball(((barrel_r(y) + .007) * math.sin(a + q), y, (barrel_r(y) + .007) * math.cos(a + q)), .009, BRIGHT) for q in (0, .07)]
    # the sawdust: a heap with a radius of 1, the game sets how high it lies and how wide it is
    d = M.part('dust'); lay, col, rep = mat(5, (.86, .50, .21), 1.0); R_ = (0, .3, .62, .86, 1.0); n = 18; top = lambda i, j: .17 * (1 - R_[j] ** 1.6) + (.018 * math.sin(i * 2.4 + j * 1.9) * (j % 4 > 0)); g = lambda i, j: (math.sin(i / n * 2 * PI) * R_[j], top(i % n if j else 0, j), math.cos(i / n * 2 * PI) * R_[j]); m = d
    nn = lambda p: (lambda v: tuple(v / np.linalg.norm(v)))(np.array((p[0] * .45, 1, p[2] * .45)))
    for i in range(n):
        for j in range(4):
            q = [g(i, j), g(i, j + 1), g(i + 1, j + 1), g(i + 1, j)]
            for e in ((0, 1, 2), (0, 2, 3)) if j else ((0, 1, 2),):
                for c in e: m.P.append(q[c]); m.N.append(nn(q[c])); m.U.append((q[c][0] * .55, q[c][2] * .55)); m.C.append(col); m.L.append(lay)
    return M

# ---------------------------------------------------------------- 7. board stacker, x = 0 in the middle of the pallet
def stacker():
    M = Machine(); m = M.part('body'); z0, z1 = -.55, 2.77; Hh = 2.5
    for x in (-1.55, 1.55):
        for z in (z0, z1):
            post(m, x, z, Hh - .07); s = 1 if z < 1 else -1; a, b = V((x, Hh - .62, z + s * .05)), V((x, Hh - .10, z + s * .55)); m.box(tuple((a + b) / 2), (.07, .06, (b - a).length), GREEN, .006, 1, (-s * math.atan2(b[1] - a[1], abs(b[2] - a[2])), 0, 0))
        beam_z(m, z0 - .35, z1 + .35, Hh, x, .16, .13); m.box((x, Hh + .10, (z0 + z1) / 2), (.05, .035, z1 - z0 + .5), BRIGHT, .005, 1); [m.box((x, Hh + .15, z), (.12, .12, .05), REDP, .012, 1) for z in (z0 - .28, z1 + .28)]
    beam_x(m, -1.55, 1.55, Hh - .02, z0 - .30, .14, .10); 
    t = M.part('trolley', (0, 2.62, 0)); [t.box((0, .08, z), (3.36, .12, .07), REDP, .012, 1) for z in (-.17, .17)]; [t.box((x, .08, 0), (.10, .11, .40), REDP, .012, 1) for x in (-1.64, -.7, .7, 1.64)]
    for x in (-1.55, 1.55):
        for z in (-.17, .17): t.lathe([(0, -.05), (.085, -.05), (.085, -.036), (.062, -.03), (.062, .03), (.085, .036), (.085, .05), (0, .05)], BRIGHT, (x, 0, z), 18, 'x'); t.cyl((x - .10, 0, z), (x + .10, 0, z), .018, IRON, n=8)
    t.lathe([(0, -.42), (.12, -.42), (.12, -.39), (.085, -.38), (.085, .38), (.12, .39), (.12, .42), (0, .42)], IRON, (0, .26, 0), 20, 'x'); [t.lathe([(.085, -.010), (.097, 0), (.085, .010)], GREYST, (x, .26, 0), 16, 'x') for x in np.linspace(-.34, .34, 15)]; [t.prism(rounded([(-.15, .12), (.15, .12), (.09, .36), (-.09, .36)], .03, 2), x - .02, x + .02, REDP, .006, 1, xf=RY) for x in (-.47, .47)]
    t.cyl((.50, .26, 0), (.88, .26, 0), .115, GREEN, n=20); t.cyl((.88, .26, 0), (.93, .26, 0), .09, IRON, n=18); [t.box((.70, .26 + .118 * math.sin(a), .118 * math.cos(a)), (.30, .012, .012), GREEN, 0, 1, (-a, 0, 0)) for a in np.arange(12) * PI / 6]; t.box((.70, .40, 0), (.16, .08, .12), IRON, .012, 1)
    l = M.part('lift', (0, 1.12, 0)); l.box((0, .16, 0), (2.0, .11, .10), REDP, .014); l.box((0, .16, .053), (1.7, .03, .004), CREAM, 0); l.box((0, .16, -.053), (1.7, .03, .004), CREAM, 0)
    for x in (-.30, .30): l.cyl((x, .22, 0), (x, .30, 0), .05, REDP, n=14)
    for x in (-.8, .8):
        l.box((x, .10, 0), (.12, .07, .42), GREYST, .010, 1); [l.prism(rounded([(-.02, .03), (.02, .03), (.022, -.15), (-.045, -.18), (-.045, -.155), (-.015, -.13)], .008, 1), x - .05, x + .05, REDP, .004, 1, xf=T((0, 0, z)) @ RY @ (Matrix.Rotation(PI, 4, 'Y') if z > 0 else Matrix.Identity(4)) @ T((0, 0, -2 * x if z > 0 else 0))) for z in (-.20, .20)]; l.cyl((x, .10, -.23), (x, .10, .23), .020, BRIGHT, n=8)
    k = M.part('ropes', (0, 1.42, 0))          # one metre long, stretched to fit
    for x in (-.30, .30): k.cyl((x, 0, 0), (x, 1, 0), .010, GREYST, n=6, bev=0)
    x, z = 1.55, z1 + .09; m.box((x, 1.55, z + .05), (.28, .42, .14), IRON, .02); m.box((x, 1.55, z + .122), (.24, .37, .008), GREEN, .004, 1); [m.cyl((x - .06 + .06 * i, 1.46, z + .125), (x - .06 + .06 * i, 1.46, z + .145), .020, c, n=12) for i, c in enumerate((GLOWG, AMBER, RED))]; plaque(m, (x, 1.39, z + .127), .16, .05); m.cyl((x, 1.76, z + .05), (x, 1.80, z + .05), .06, IRON, n=14); M.part('light', (x, 1.80, z + .05)).lathe([(.050, 0), (.050, .07), (.035, .10), (0, .11)], GLOWG, n=16, axis='y', smooth=60); m.tube([(x + .05, 1.76, z), (x + .05, 2.1, z - .02), (x + .05, 2.36, z - .02)], .014, SOOT, 6); return M

# ---------------------------------------------------------------- 8. steam engine and boiler, x = 0 at the boiler's middle
def engine():
    M = Machine(); m = M.part('body'); by = .98
    m.lathe([(0, -1.30), (.40, -1.28), (.57, -1.20), (.58, -1.16), (.58, 1.20), (.60, 1.20), (.60, 1.28), (.50, 1.30), (0, 1.30)], SOOT, (0, by, 0), 36, 'x')
    for x in (-1.10, -.55, 0, .55, 1.10): m.lathe([(.58, x - .035), (.592, x - .032), (.592, x + .032), (.58, x + .035)], BRASS if x in (-.55, .55) else IRON, (0, by, 0), 36, 'x')
    for x in (-1.10, 0, 1.10):
        for i in range(22): a, b = cs(i / 22 * 2 * PI); m.ball((x, by + a * .594, b * .594), .013, IRON)
    for x in (-.8, .8): side(m, rounded([(-.52, .02), (.52, .02), (.50, .30), (.44, .62), (.30, .52), (0, .44), (-.30, .52), (-.44, .62), (-.50, .30)], .03, 2), x - .11, x + .11, IRON, .015); m.box((x, .03, 0), (.36, .06, 1.16), mat(0, (.9, .9, .9), 1), .015)
    # fire door, gauges, dome with safety valve, chimney
    m.cyl((1.28, .80, 0), (1.34, .80, 0), .26, IRON, n=24); m.cyl((1.34, .80, 0), (1.375, .80, 0), .20, SOOT, n=22); [m.box((1.386, .80 + i * .040, 0), (.010, .014, .19), IRON, 0) for i in (-1.5, -.5, .5, 1.5)]; m.box((1.36, .80, .20), (.05, .20, .05), IRON, .01, 1); m.tube([(1.385, .86, -.13), (1.43, .86, -.13), (1.43, .74, -.13), (1.385, .74, -.13)], .010, BRIGHT, 6, 1); m.box((1.36, .44, 0), (.05, .16, .34), IRON, .012); 
    gauge(m, (1.30, 1.34, 0), .085, (1, 0, 0)); m.cyl((1.34, 1.08, .34), (1.34, 1.38, .34), .016, mat(GLASS, (.10, .16, .18)), n=10); [m.cyl((1.26, y, .34), (1.36, y, .34), .026, BRASS, n=10) for y in (1.06, 1.40)]; [(m.cyl((1.28, y, -.34), (1.36, y, -.34), .016, BRASS, n=8), m.box((1.37, y, -.34), (.015, .015, .09), BRASS, 0)) for y in (1.12, 1.24, 1.36)]; plaque(m, (1.312, 1.17, 0), .22, .09, 'x')
    m.lathe([(.25, .53), (.22, .58), (.21, .80), (.17, .88), (.08, .93), (0, .94)], BRASS, (.30, by, 0), 28, 'y'); m.cyl((.10, by + .88, 0), (.10, by + .89, 0), .01, BRASS) ; m.cyl((-.25, by + .56, 0), (-.25, by + .72, 0), .06, BRASS, n=14); m.cyl((-.25, by + .72, 0), (-.25, by + .84, 0), .035, BRASS, n=12); m.box((-.40, by + .85, 0), (.42, .02, .025), BRIGHT, .003, 1); m.cyl((-.58, by + .76, 0), (-.58, by + .85, 0), .045, IRON, n=12)
    m.lathe([(.30, .50), (.24, .62), (.19, .72), (.18, .76), (.18, 4.20), (.20, 4.22), (.27, 4.42), (.28, 4.50), (.24, 4.50), (.16, 4.30), (.15, 4.1)], SOOT, (-.90, by, 0), 26, 'y'); [m.lathe([(.18, y - .03), (.20, y - .026), (.20, y + .026), (.18, y + .03)], BRASS if y > 4 else IRON, (-.90, by, 0), 26, 'y') for y in (1.6, 2.6, 4.15)]
    # engine: bed, lagged cylinder, slide, crank and flywheel
    ex, fx, ey = 2.90, 5.30, .92; m.prism(rounded([(2.42, .02), (5.72, .02), (5.70, .10), (5.62, .14), (5.62, .52), (4.90, .52), (4.70, .62), (3.50, .62), (3.35, .50), (2.52, .50), (2.52, .14), (2.44, .10)], .04, 2), -.27, .27, GREEN, .02, 2); [m.prism(rounded([(a, .17), (b, .17), (b, .43), (a, .43)], .05, 2), s * .268 - .006, s * .268 + .006, DGREEN, .003, 1) for a, b in ((2.62, 3.30), (3.46, 4.70), (4.86, 5.50)) for s in (-1, 1)]; bolts(m, [(x, .10, s * .30) for x in (2.6, 3.6, 4.6, 5.5) for s in (-1, 1)], (0, 1, 0), .02); m.box((4.06, .05, 0), (3.36, .10, .70), DGREEN, .02)
    m.cyl((ex - .36, ey, 0), (ex + .36, ey, 0), .215, mat(9, (1, .8, .62), 1.0), n=20); [m.lathe([(.215, x - .02), (.226, x - .018), (.226, x + .018), (.215, x + .02)], BRASS, (ex, ey, 0), 28, 'x') for x in (-.22, 0, .22)]
    for s in (-1, 1): m.cyl((ex + s * .35, ey, 0), (ex + s * .43, ey, 0), .27, GREEN, n=28); ring_bolts(m, (ex + s * .43, ey, 0), .225, 10, 'x', .016, s); m.cyl((ex + s * .43, ey, 0), (ex + s * .47, ey, 0), .12, GREEN if s < 0 else BRASS, n=20)
    m.box((ex, .60, 0), (.60, .22, .36), GREEN, .02); m.box((ex, ey + .02, .30), (.52, .26, .16), GREEN, .02); bolts(m, [(ex + a * .21, ey + .02 + b * .09, .38) for a in (-1, 0, 1) for b in (-1, 1)], (0, 0, 1), .013); m.cyl((ex + .25, ey + .02, .30), (ex + .95, ey + .02, .30), .016, BRIGHT, n=8)
    m.tube([(.30, by + .90, 0), (.30, by + 1.06, 0), (.46, by + 1.14, 0), (1.3, by + 1.14, 0), (2.70, by + 1.14, 0), (2.90, by + 1.08, .06), (2.90, by + .80, .20), (2.90, ey + .13, .30)], .048, COPPER, 12, 5); [m.lathe([(.048, -.018), (.085, -.016), (.085, .016), (.048, .018)], BRASS, (x, by + 1.14, 0), 18, 'x') for x in (1.0, 2.2)]; m.cyl((1.6, by + 1.14, 0), (1.6, by + 1.32, 0), .035, BRASS, n=12); m.merge((lambda o: (handwheel(o, (0, 0, 0), .10), o)[1])(Mesh()), T((1.6, by + 1.34, 0)) @ RX)
    for y in (-.115, .115): m.box((ex + 1.02, ey + y, 0), (.96, .05, .16), GREEN, .010, 1); m.box((ex + 1.02, ey + y * .74, 0), (.94, .010, .12), BRIGHT, 0)
    m.box((ex + 1.46, .72, 0), (.10, .32, .20), GREEN, .012); m.box((ex + .54, ey, .10), (.10, .26, .05), GREEN, .01, 1)
    p = M.part('piston', (ex + .92, ey, 0)); p.cyl((-1.15, 0, 0), (0, 0, 0), .030, BRIGHT, n=12); p.box((.04, 0, 0), (.20, .15, .13), BRIGHT, .012, 1); p.cyl((.05, 0, -.10), (.05, 0, .10), .040, BRASS, n=14)
    q = M.part('con', (ex + .97, ey, 0)); Lc = fx - .20 - ex - .97; q.prism(rounded([(0, -.032), (Lc * .5, -.050), (Lc, -.036), (Lc, .036), (Lc * .5, .050), (0, .032)], .01, 1), -.022, .022, BRIGHT, .006, 1); [q.cyl((x, 0, -.04), (x, 0, .04), r, BRASS, n=16) for x, r in ((0, .058), (Lc, .070))]
    for z in (.24,): bearing(m, fx, ey, z, .062, 'z', .12, .50)
    w = M.part('fly', (fx, ey, 0)); w.merge(spoked(.78, .16, 6, REDP, .17, .12), T((0, 0, .62))); w.cyl((0, 0, .08), (0, 0, .80), .050, BRIGHT, n=16); w.prism([(.23 * math.cos(a), .23 * math.sin(a)) for a in np.linspace(PI - 1.9, PI + 1.9, 13)] + [(.23, -.10), (.26, -.06), (.26, .06), (.23, .10)], .065, .12, REDP, .010, 1); w.cyl((.20, 0, -.05), (.20, 0, .10), .034, BRIGHT, n=12)
    g = M.part('gov', (ex + .05, ey + .24, -.02)); m.cyl((ex + .05, ey + .20, -.02), (ex + .05, ey + .32, -.02), .07, GREEN, n=16); g.cyl((0, .06, 0), (0, .44, 0), .014, BRIGHT, n=8); [(g.cyl((0, .42, 0), (s * .13, .25, 0), .009, BRIGHT, n=6), g.cyl((0, .14, 0), (s * .13, .25, 0), .009, BRIGHT, n=6), g.ball((s * .14, .24, 0), .048, BRASS, n=2)) for s in (-1, 1)]; g.cyl((0, .10, 0), (0, .16, 0), .032, BRASS, n=12); g.ball((0, .45, 0), .024, BRASS); m.cyl((ex + .34, ey + .24, 0), (ex + .34, ey + .36, 0), .035, BRASS, n=12); return M

# ---------------------------------------------------------------- roller tables where the line ends early, and what drives and starts it all
def table1(): M = Machine(); m = M.part('body'); bed(m, -.70, .62, 2); rollers(m, np.arange(-.50, .6, .34), LY - R0 - .075, .07, .50); return M
def table1b():
    M = Machine(); m = M.part('body'); bed(m, -.65, .65, 2); rollers(m, np.arange(-.48, .5, .34), LY - R0 - .075, .07, .50); m.box((.60, LY - .05, 0), (.10, .50, .60), WOODB, .015); m.box((.54, LY - .05, 0), (.03, .34, .40), TYRE, .01); return M
def table3(): M = Machine(); m = M.part('body'); bed(m, -1.25, 1.32, 3); rollers(m, np.arange(-1.05, 1.3, .42), LY - HALF - .085, .07, .50); return M
def shop():
    M = Machine(); put(M.part('pulley'), pulley(1, 1), (0, 0, 0), 'x'); b = M.part('leverbase'); b.box((0, .03, 0), (.36, .06, .34), GREEN, .014); b.box((0, .52, 0), (.20, .94, .16), GREEN, .02, 2, taper=(.8, .85)); b.box((0, 1.05, 0), (.28, .20, .22), IRON, .025); plaque(b, (0, .74, .078), .13, .08); bolts(b, [(x, .06, z) for x in (-.14, .14) for z in (-.13, .13)], (0, 1, 0), .014); gauge(b, (-.02, 1.05, .11), .055)
    l = M.part('lever'); l.cyl((-.03, 0, 0), (.03, 0, 0), .05, REDP, n=14); l.cyl((0, 0, 0), (0, .34, 0), .014, BRIGHT, n=8); l.cyl((0, .32, 0), (0, .44, 0), .022, OAK, n=10); l.ball((0, .45, 0), .026, REDP); return M
MACHINES = {'table1': table1, 'table1b': table1b, 'table3': table3, 'shop': shop, 'deck': deck, 'debarker': debarker, 'headsaw': headsaw, 'gangsaw': gangsaw, 'trimsaw': trimsaw, 'planer': planer, 'barrel': barrel, 'stacker': stacker, 'engine': engine}
def pack(k, m, ao):
    p, n, u, c, L = (np.array(v) for v in (m.P, m.N, m.U, m.C, m.L)); u = u.reshape(-1, 3, 2); u = (u - np.floor(u.min(1, keepdims=True))).reshape(-1, 2)
    w = np.sin(p[:, 0] * 7.1 + 1.3) * np.sin(p[:, 1] * 9.3) * np.sin(p[:, 2] * 8.7 + .6); low = (np.clip(.5 - p[:, 1] * .8 + .2 * w, 0, .5) * .55 if k == 'body' else np.zeros(len(p))) + np.clip(n[:, 1], 0, 1) * (.05 + .04 * w); low = low * np.where(np.isin(L, [LAMP, GLASS, CHROME]), .25, 1)
    c = c * (1 - low[:, None]) + np.array((.26, .19, .11)) * low[:, None]          # sawdust and dirt, most of it near the floor
    a = np.zeros(len(p), dtype=[('p', '<i2', 3), ('u', '<i2', 2), ('n', 'i1', 3), ('l', 'u1'), ('c', 'u1', 3), ('a', 'u1'), ('_', '<u2')]); a['p'] = np.round(p * 4000); a['u'] = np.round(u * 512).clip(-32768, 32767); a['n'] = np.round(n * 127); a['l'] = L; a['c'] = np.round(np.sqrt(np.clip(c, 0, 1)) * 255); a['a'] = np.round(np.clip(ao, 0, 1) * 63) * 4
    raw = np.frombuffer(a.tobytes(), dtype='V20'); q, i = np.unique(raw, return_inverse=True); i = i.reshape(-1, 3); i = i[(i[:, 0] != i[:, 1]) & (i[:, 1] != i[:, 2]) & (i[:, 0] != i[:, 2])]; assert len(q) < 65536, k
    return q.tobytes(), i.astype('<u2').tobytes(), len(q), i.size
if __name__ == '__main__':
    import json; dst = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../web/assets'); out = b''; info = {}
    for far in (False, True):          # the names of the shapes for a distance end in ~
        kit.FAR = far; total = 0
        for name, f in MACHINES.items():
            M = f(); n = 0; M.pop('chain', 0); M.pop('lugs', 0)          # the game makes the running chain itself
            for k, m in M.items():
                if not m.P: continue
                others = []
                if k == 'body' and len(M) > 1:
                    q = Mesh(); [q.merge(o, T(M.pivot[j])) for j, o in M.items() if j != k and o.P]; others = [q]
                v, i, nv, ni = pack(k, m, shade(m, others, 16, .8)); info[f'{name}.{k}' + '~' * far] = [len(out), nv, ni, *[round(float(q), 4) for q in M.pivot[k]]]; out += v + i + b'\0' * (-(len(v) + len(i)) % 4); n += ni // 3
            total += n; print(f'{name:10} {n:6} triangles')
        print('far' if far else 'near', total, 'triangles')
    open(dst + '/mill.bin', 'wb').write(out); json.dump(info, open(dst + '/mill.json', 'w')); print(len(out) // 1024, 'kB')
