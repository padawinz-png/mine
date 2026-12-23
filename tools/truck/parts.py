"""What the five trucks have in common: wheels, frame, log bunks, and the crane."""
from kit import *
cs = lambda a: (math.cos(a), math.sin(a)); D2 = math.radians
def ss(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)

def tyre(m, z, w, R, r0, lugs=34, chunky=0):
    """one tyre from z to z + w, with tread blocks"""
    h, s = R - r0, w; Q = [(r0 - .01, .10 * w), (r0 + .02, .03 * w), (r0 + h * .35, -.012 * w), (r0 + h * .72, .0), (R - h * .14, .035 * w), (R - .018, .10 * w), (R - .014, .5 * w), (R - .018, .90 * w), (R - h * .14, .965 * w), (r0 + h * .72, w), (r0 + h * .35, 1.012 * w), (r0 + .02, .97 * w), (r0 - .01, .90 * w)]
    m.lathe([(r, z + q) for r, q in Q], TYRE, n=40, smooth=50)
    for i in range(lugs):
        a = i / lugs * 2 * math.pi
        for k, zz in enumerate((.23, .5, .77) if not chunky else (.27, .73)):
            b = a + (k % 2) * math.pi / lugs; c, s_ = cs(b); m.box((c * (R - .008), s_ * (R - .008), z + w * zz), (.032 + .02 * chunky, 2 * math.pi * R / lugs * (.74 if not chunky else .55), w * (.225 if not chunky else .43)), TYRE, 0, 1, (0, [0, .0][0], b), smooth=30)
    m.lathe([(r0 + h * .52, z - .008 * w), (r0 + h * .55, z - .02 * w), (r0 + h * .58, z - .006 * w)], TYRE, n=40)
def nuts(m, r, z, n, s, col=CHR, h=.035):
    for i in range(n): c, k = cs(i / n * 2 * math.pi + .1); m.cyl((c * r, k * r, z), (c * r, k * r, z + s * h), .014, col, n=6, bev=.003)
def wheel(R=.5, kind='steer', rim=CHR, hub=DARK, chunky=0):
    """outside faces +z, the middle of the wheel is at z = 0"""
    m = Mesh(); r0 = R * .575; w = .315 + .06 * chunky
    if kind == 'steer':
        tyre(m, -w / 2, w, R, r0, 34 if not chunky else 26, chunky); z = w / 2
        m.lathe([(r0, z - .045), (r0 + .012, z - .03), (r0 + .004, z - .012), (r0 - .018, z - .010), (r0 - .030, z - .030), (r0 - .045, z - .075), (r0 * .74, z - .015), (r0 * .66, z + .012), (r0 * .46, z + .020), (r0 * .42, z + .012)], rim, n=40, smooth=32)
        m.lathe([(r0 * .43, z + .006), (r0 * .40, z + .05), (r0 * .34, z + .085), (r0 * .30, z + .10), (0, z + .104)], hub, n=24); nuts(m, r0 * .56, z + .016, 10, 1)
        for i in range(8): c, k = cs(i / 8 * 2 * math.pi + .2); m.cyl((c * r0 * .80, k * r0 * .80, z - .042), (c * r0 * .795, k * r0 * .795, z - .024), .027, BLACK, n=12, bev=0)
    else:
        for zz in (-w - .02, .02): tyre(m, zz, w, R, r0, 34 if not chunky else 26, chunky)
        z = w + .02; m.lathe([(r0, z - .045), (r0 + .012, z - .03), (r0 + .004, z - .012), (r0 - .018, z - .010), (r0 - .030, z - .030), (r0 - .040, z - .16), (r0 * .80, z - .215), (r0 * .52, z - .222)], rim, n=40, smooth=32)
        m.lathe([(r0 * .56, z - .222), (r0 * .52, z - .16), (r0 * .47, z - .08), (r0 * .42, z - .055), (0, z - .05)], hub, n=24); nuts(m, r0 * .66, z - .22, 10, 1); nuts(m, r0 * .34, z - .053, 8, 1, GREYST, .014)
        for i in range(8): c, k = cs(i / 8 * 2 * math.pi + .2); m.cyl((c * r0 * .82, k * r0 * .82, z - .213), (c * r0 * .82, k * r0 * .82, z - .200), .024, BLACK, n=10, bev=0)
        m.lathe([(r0, -.02), (r0 - .02, -w)], FRAME, n=24)
    return m
def set_wheels(m, axles, R, track, rim, hub, chunky=0):
    """axles: (x, 'steer' or 'drive')"""
    W = {k: wheel(R, k, rim, hub, chunky) for k in {a[1] for a in axles}}
    for x, k in axles:
        off = track - (.16 + .03 * chunky if k == 'steer' else .335 + .06 * chunky)
        for s in (1, -1): m.merge(W[k], Matrix.Translation((x, R, off)), mirror=s < 0)
        m.cyl((x, R, -off), (x, R, off), .075, FRAME, n=12)
        if k == 'drive': m.ball((x, R, 0), .22, FRAME, (1, 1, .8)); m.cyl((x, R, 0), (x + .34, R + .05, 0), .10, FRAME, r1=.07, n=12)

def fender(m, x, R, z0, z1, col=BLACK, a0=8, a1=172, gap=.10, th=.022, lip=.03):
    """an arched mudguard over a wheel at x, from z0 to z1"""
    r = R + gap; n = 14; an = [D2(a0 + (a1 - a0) * i / n) for i in range(n + 1)]; P = [(r * math.cos(a), r * math.sin(a)) for a in an] + [((r + th) * math.cos(a), (r + th) * math.sin(a)) for a in an[::-1]]; m.prism([(x + p, R + q) for p, q in P], z0, z1, col, .006, 1, smooth=45)
    for z in (z0, z1): m.tube([(x + (r + th) * math.cos(a), R + (r + th) * math.sin(a), z) for a in an], lip * .5, col, 6, 1)
def flap(m, x, y0, y1, z0, z1): m.box((x, (y0 + y1) / 2, (z0 + z1) / 2), (.014, y1 - y0, z1 - z0), TYRE, .004, 1)

def chassis(m, x0, x1, top=1.0, col=FRAME, axles=()):
    for z in (-.42, .42):
        s = 1 if z > 0 else -1; m.box(((x0 + x1) / 2, top - .14, z), (x1 - x0, .28, .012), col, .003, 1)
        for y in (top - .006, top - .274): m.box(((x0 + x1) / 2, y, z - s * .038), (x1 - x0, .012, .085), col, .003, 1)
        for i in range(int((x1 - x0) / .30)): m.cyl((x0 + .15 + i * .30, top - .07, z), (x0 + .15 + i * .30, top - .07, z + s * .018), .013, GREYST, n=6, bev=0); m.cyl((x0 + .15 + i * .30, top - .21, z), (x0 + .15 + i * .30, top - .21, z + s * .018), .013, GREYST, n=6, bev=0)
    for i in range(int((x1 - x0) / 1.05) + 1): m.box((x0 + .05 + i * 1.05, top - .14, 0), (.09, .20, .82), col, .008, 1)
    m.cyl((x0 + 1, top - .30, 0), (x1 - 1.2, top - .22, 0), .055, FRAME, n=12)
    for x, k in axles:          # leaf springs and dampers
        for s in (-1, 1):
            for i in range(5): m.box((x, top - .36 - i * .018 + .02, s * .47), (1.16 - i * .2, .014, .085), FRAME, .003, 1, (0, 0, 0))
            m.cyl((x + .22, top - .5, s * .50), (x + .30, top - .02, s * .50), .035, BLACK, n=10)
def tank(m, x0, x1, y, z, r=.31, col=ALU, square=.5, straps=3, s=1):
    """fuel tank with straps, step plates and a cap"""
    P = rounded([(-r, -r), (r, -r), (r, r), (-r, r)], r * square, 5); xf = Matrix.Translation((x0, y, z)) @ Matrix.Rotation(math.pi / 2, 4, 'Y'); m.prism(P, 0, x1 - x0, col, .022, 3, xf=xf, smooth=45)
    for i in range(straps): x = x0 + (x1 - x0) * (i + .5) / straps; m.prism(grow(P, .008), -.028, .028, GREYST, .004, 1, xf=Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.pi / 2, 4, 'Y'), smooth=45); m.box((x, y - .1, z - s * r * .9), (.07, r * 2.1, .08), FRAME, .006, 1)
    m.cyl((x1 - .22, y + r * .92, z + s * r * .35), (x1 - .22, y + r * 1.0 + .05, z + s * r * .42), .052, BLACK, n=16)
def step(m, x, y, z, w=.42, d=.16): m.box((x, y, z), (w, .035, d), PLATE, .008, 1); m.box((x, y - .025, z), (w + .02, .02, d + .015), DARK, .005, 1)
def light(m, x, y, z, r=.055, col=AMBER, n=(0, 0, 1)): m.cyl((x, y, z), tuple(np.array((x, y, z)) + np.array(n) * .022), r + .008, BLACK, n=16, bev=.003); m.cyl((x, y, z), tuple(np.array((x, y, z)) + np.array(n) * .034), r, col, n=16, bev=.010)
def markers(m, xs, y, z):
    for x in xs:
        for s in (-1, 1): m.box((x, y, s * z), (.10, .045, .02), AMBER, .008, 1)
def beacon(m, x, y, z): m.cyl((x, y, z), (x, y + .035, z), .075, BLACK, n=18); m.lathe([(.066, .03), (.066, .11), (.055, .14), (0, .148)], AMBER, (x, y, z), 20, 'y', 60)
def rear_end(m, x, y=.80, W=1.2):
    m.box((x, y - .22, 0), (.10, .12, W * 1.9), DARK, .02); m.box((x + .02, y, 0), (.05, .14, W * 1.9), DARK, .012)
    for s in (-1, 1):
        for k, c in enumerate((RED, AMBER, WHITE, RED)): m.box((x - .03, y, s * (W * .90 - k * .115)), (.03, .10, .10), c, .012)
        m.box((x + .15, y - .11, s * .42), (.3, .3, .05), FRAME, .008, 1)
    m.box((x - .065, y - .22, 0), (.012, .10, .52), WHITE, .003, 1)

def bunks(m, xs, y, col, W=1.22, h=1.85, tip=GREYST, style=0):
    """cross beams with tall stakes that hold the logs"""
    for x in xs:
        m.box((x, y - .07, 0), (.20, .15, 2 * W), col, .014); m.box((x, y + .012, 0), (.07, .022, 2 * W - .3), GREYST, .004, 1)
        for i in range(9): m.box((x, y + .035, -W + .32 + i * (2 * W - .64) / 8), (.05, .035, .012), GREYST, .003, 1)      # teeth
        for s in (-1, 1):
            m.box((x, y - .06, s * .42), (.30, .20, .10), DARK, .01, 1); m.box((x, y + .10, s * (W + .0)), (.22, .42, .13), col, .014)
            if style == 0: m.prism([(-.055, 0), (.055, 0), (.042, h), (-.042, h)], -.045, .045, col, .012, 2, xf=Matrix.Translation((x, y + .04, s * W)) @ Matrix.Rotation(s * -.035, 4, 'X'))
            else: m.cyl((x, y, s * W), (x, y + h, s * (W + .05)), .052, col, n=14)
            c = s * (W + .035 * h * (1 if style == 0 else .8)); m.box((x, y + h * .98 + .05, c), (.075, .26, .07), tip, .012)
            m.box((x, y + .30, s * (W - .075)), (.12, .40, .02), GREYST, .004, 1); m.cyl((x - .13, y + .16, s * W), (x + .13, y + .16, s * W), .024, CHR, n=10); m.prism([(0, 0), (.17, 0), (0, .24)], -.008, .008, col, .002, 1, xf=Matrix.Translation((x + .1, y + .02, s * W)))
def headboard(m, x, y, col, h=1.45, W=1.12, mesh=True):
    P = lambda z, a, b: m.box((x, (a + b) / 2, z), (.09, b - a, .09), col, .012)
    for z in (-W, -.38, .38, W): P(z, y - .1, y + h)
    for q in (.02, .5, 1.0): m.box((x, y + h * q - (.04 if q == 1 else 0), 0), (.09, .09, 2 * W + .09), col, .012)
    if mesh:
        for i in range(17): z = -W + .13 + i * (2 * W - .26) / 16; m.box((x, y + h * .75, z), (.018, h * .46, .018), GREYST, 0)
        for i in range(4): m.box((x, y + h * (.58 + i * .11), 0), (.018, .018, 2 * W - .1), GREYST, 0)

# ---------------------------------------------------------------- crane
def ram(m, a, b, r, k=.55, body=BLACK):
    """hydraulic cylinder from a (thick end) to b"""
    a, b = np.array(a, float), np.array(b, float); L = np.linalg.norm(b - a); u = (b - a) / L; q = a + u * L * k; m.cyl(tuple(a), tuple(q), r, body, n=16); m.cyl(tuple(q - u * .03), tuple(q + u * .035), r * 1.16, body, n=16); m.cyl(tuple(q), tuple(b), r * .52, CHR, n=14, bev=0)
    for p in (a, b): m.cyl((p[0], p[1], p[2] - r * 1.25), (p[0], p[1], p[2] + r * 1.25), r * 1.1, GREYST, n=14)
def boxarm(m, L, h0, h1, w, col, ends=True, droop=0, m2=None, stripes=None):
    """a welded box arm along +x, its two pivots at 0 and L"""
    P = [(-.12, -h0 * .42), (-.12, h0 * .30), (.10, h0 * .58), (L * .30, h0 * .56 + droop), (L - .20, h1 * .52), (L + .02, h1 * .30), (L + .02, -h1 * .42), (L - .30, -h1 * .50), (L * .45, -h0 * .46 + droop), (.25, -h0 * .55)]
    m.prism(rounded(P, [.05, .08, .1, .3, .1, .05, .05, .1, .4, .08], 3), -w / 2, w / 2, col, .016, 3)
    for y in (h0 * .40, -h0 * .34): m.box((L * .46, y * (1 - .12), 0), (L * .62, .022, w + .018), col, .005, 1)     # weld seams
    for x in (.0, L):
        m.cyl((x, 0, -w / 2 - .035), (x, 0, w / 2 + .035), .105 if x == 0 else .092, col, n=22); m.cyl((x, 0, -w / 2 - .065), (x, 0, w / 2 + .065), .055, GREYST, n=16)
        for s in (-1, 1):
            for i in range(5): c, k = cs(i / 5 * 2 * math.pi); m.cyl((x + c * .075, k * .075, s * (w / 2 + .03)), (x + c * .075, k * .075, s * (w / 2 + .046)), .010, CHR, n=6, bev=0)
def curl(m, s, col, tip, r=.47, w=.05):
    """one side of the grapple: curved plates that close round the logs. The pivot is at (0, -.52, s * .16), x runs along the log"""
    n = 10; an = [D2(14 + 128 * i / n) for i in range(n + 1)]; o = [(r * 1.10 * math.sin(a), -.50 + (r * 1.13) * math.cos(a) - .0) for a in an]; q = [((r * 1.10 - .035 - .10 * math.sin(math.pi * min(1, .12 + i / n))) * math.sin(a), -.50 + (r * 1.13 - .035 - .10 * math.sin(math.pi * min(1, .12 + i / n))) * math.cos(a)) for i, a in enumerate(an)]; P = o + q[::-1]
    for x in ((-.21, .21) if s > 0 else (-.07, .07)): m.prism([(s * z - s * .16, y) for z, y in P], x - w / 2, x + w / 2, col, .008, 2, xf=Matrix(((0, 0, 1, 0), (0, 1, 0, 0), (-1, 0, 0, 0), (0, 0, 0, 1))) @ Matrix.Scale(-1, 4, (1, 0, 0)) if False else Matrix(((0, 0, 1, 0), (0, 1, 0, 0), (1, 0, 0, 0), (0, 0, 0, 1))))
    for a in (40, 80, 118): t = D2(a); z, y = (r * 1.03) * math.sin(t) - .16, -.50 + r * 1.04 * math.cos(t); b = .21 if s > 0 else .07; m.cyl((-b, y, s * z), (b, y, s * z), .022, col, n=10)
    z, y = r * .96 * math.sin(D2(142)) - .16, -.50 + r * 1.0 * math.cos(D2(142)); b = .25 if s > 0 else .11; m.box((0, y, s * z), (2 * b, .035, .09), tip, .008, 1, (-s * .8, 0, 0))
def grapple(m, col=BLACK, open_=.1, acc=GREYST):
    m.cyl((0, .02, 0), (0, -.10, 0), .035, GREYST, n=12); m.box((0, -.02, 0), (.09, .12, .15), col, .015); m.lathe([(0, 0), (.10, 0), (.125, -.02), (.125, -.17), (.10, -.19), (.15, -.20), (.15, -.235), (0, -.235)][::-1], col, (0, -.10, 0), 26, 'y'); m.box((0, -.40, 0), (.44, .15, .30), col, .03, 3); m.cyl((-.24, -.42, .16), (.24, -.42, .16), .042, acc, n=16); m.cyl((-.24, -.42, -.16), (.24, -.42, -.16), .042, acc, n=16)
    for s in (-1, 1): m.tube([(.12, -.14, s * .06), (.22, -.24, s * .10), (.20, -.36, s * .10)], .013, TYRE, 6)
    for s in (-1, 1):
        c = Mesh(); curl(c, s, col, acc); T = Matrix.Translation((0, -.42, s * .16)); m.merge(c, T @ Matrix.Rotation(-s * open_, 4, 'X') @ Matrix.Translation((0, .42 - .0, 0)) @ Matrix.Translation((0, -.0, 0)))
    ram(m, (0, -.50, -.20), (0, -.50, .20), .038, .6, col)
def ik(tip, A, B, ext, sh):
    r, h = tip[0], tip[1] - sh; D = math.hypot(r, h); l = max(B, min(B + ext, D * 1.04 - A)); D = max(abs(A - l) + .05, min((A + l) * .998, D)); ac = lambda v: math.acos(max(-1, min(1, v))); return math.atan2(h, r) + ac((A * A + D * D - l * l) / (2 * A * D)), ac((A * A + l * l - D * D) / (2 * A * l)) - math.pi, l
def crane(m, x, base, col, tip, slew, A=3.3, B=2.45, ext=2.7, sh=3.42, acc=BLACK, hose=YEL, tele=None, stripe=WHITE, seat=False, grab=BLACK, open_=.1, legs=1., legcol=None, twin=True, yaw=0):
    """tip = (distance, height) of the arm tip; slew = turn of the column, 0 is forward"""
    f = Mesh(); f.box((x, base + .05, 0), (.62, .30, 1.0), col, .025, 3); f.box((x, base - .08, 0), (.78, .10, .92), DARK, .012); f.lathe([(.40, 0), (.40, .05), (.36, .07), (.36, .13), (0, .13)], GREYST, (x, base + .20, 0), 36, 'y')
    for i in range(16): c, k = cs(i / 16 * 2 * math.pi); f.cyl((x + c * .375, base + .25, k * .375), (x + c * .375, base + .285, k * .375), .014, CHR, n=6, bev=0)
    for s in (-1, 1):          # legs
        lc = legcol or col; f.box((x - .52, base + .02, s * (.62 + .2 * legs)), (.17, .17, 1.05), lc, .015); f.box((x - .52, base + .02, s * (1.05 + .30 * legs)), (.145, .145, .5), GREYST, .01); z = s * (1.08 + .30 * legs); f.box((x - .52, base - .05, z), (.17, .80, .17), lc, .02, 3); f.cyl((x - .52, base - .4, z), (x - .52, .10 if legs > .5 else .55, z), .048, CHR, n=16, bev=0); yy = .05 if legs > .5 else .5; f.lathe([(0, .09), (.06, .09), (.08, .05), (.19, .035), (.20, .0), (0, 0)][::-1], GREYST, (x - .52, yy - .03, z), 24, 'y')
        for q in range(4): f.box((x - .52, base - .30 + q * .12, z + s * .088), (.172, .05, .004), YEL if q % 2 else BLACK, 0, 1)
        f.tube([(x - .40, base + .05, s * .55), (x - .38, base + .28, s * .8), (x - .42, base + .30, z - s * .1), (x - .50, base + .36, z)], .014, TYRE, 6)
    f.box((x + .02, base + .10, .72), (.42, .34, .30), DARK, .02, 3)
    for i in range(6): f.cyl((x - .12 + i * .055, base + .27, .74), (x - .12 + i * .055 + .01, base + .41, .77), .009, CHR, n=8, bev=0); f.ball((x - .11 + i * .055, base + .42, .775), .018, RED if i % 2 else BLACK, n=1)
    m.merge(f)
    c = Mesh(); H = sh - base - .33          # column, turned with the crane; local origin at the turntable
    c.prism(rounded([(-.24, 0), (.24, 0), (.20, .45), (.17, H - .35), (.22, H - .16), (.24, H + .02), (.14, H + .17), (-.14, H + .17), (-.28, H - .05), (-.24, H - .4), (-.19, .5)], .05, 3), -.17, .17, col, .018, 3)
    for s in (-1, 1): c.prism(rounded([(-.24, H - .42), (.20, H - .42), (.27, H - .04), (.16, H + .19), (-.12, H + .19), (-.30, H - .06)], .06, 3), s * .185 - .02, s * .185 + .02, col, .008, 2); c.cyl((0, H, s * .15), (0, H, s * .25), .10, GREYST, n=20); c.box((0, .16, s * .20), (.44, .30, .05), col, .012)
    c.cyl((-.02, .0, 0), (-.02, .12, 0), .30, col, n=28)
    for i in range(3): z = -.09 + i * .09; c.tube([(-.24, .02, z), (-.52 - i * .03, .16, z * 1.7), (-.56 - i * .02, .62, z * 1.9), (-.36, 1.05, z * 1.5), (-.28, H - .35, z)], .026, hose, 8, 6)
    if seat:
        c.box((-.02, H - .52, .56), (.50, .04, .50), PLATE, .008, 1); c.box((-.08, H - .40, .56), (.40, .11, .40), BLACK, .04, 3); c.box((-.30, H - .12, .56), (.10, .56, .38), BLACK, .04, 3, (0, 0, .12)); c.box((.05, H - .7, .56), (.06, .4, .06), DARK, .01); c.box((.0, H - .52, .32), (.08, .08, .3), DARK, .01)
        for s in (-1, 1): c.box((.10, H - .22, .56 + s * .22), (.26, .05, .06), DARK, .012); c.cyl((.22, H - .20, .56 + s * .22), (.24, H - .04, .56 + s * .22), .014, DARK, n=8); c.ball((.24, H - .03, .56 + s * .22), .025, BLACK, n=1)
        for z in (.40, .72): c.cyl((.24, .1, z), (.24, H - .5, z), .018, GREYST, n=8)
        for i in range(5): c.cyl((.24, .2 + i * .28, .40), (.24, .2 + i * .28, .72), .014, GREYST, n=8)
        c.tube([(-.36, H - .5, .36), (-.38, H + .10, .36), (-.38, H + .10, .76), (-.36, H - .5, .76)], .017, GREYST, 7, 4)
    up, el, l = ik(tip, A, B, ext, sh); b = Mesh(); boxarm(b, A, .44, .33, .25, col); T = lambda p: tuple(p)
    if stripe:
        for s in (-1, 1): b.prism(rounded([(A * .30, -.075), (A * .66, -.075), (A * .70, .075), (A * .34, .075)], .015, 2), s * .1265 - .003, s * .1265 + .003, stripe, .001, 1)
    for s in ((-1, 1) if twin else (0,)): b.box((A * .42, -.25, s * .10), (.26, .20, .035), col, .012)
    b.box((A - .55, -.20, 0), (.24, .16, .16), col, .015); b.tube([(-.10, .30, .05), (.3, .34, .06), (A * .5, .30, .06), (A - .3, .25, .06)], .016, TYRE, 6); b.tube([(-.10, .30, -.05), (.3, .34, -.03), (A * .5, .30, -.03), (A - .3, .25, -.03)], .016, TYRE, 6)
    for q in (.35, .55, .8): b.box((A * q, .28, .015), (.05, .06, .16), DARK, .008, 1)
    a = Mesh(); boxarm(a, B, .33, .25, .21, col); tc = tele or col
    for i, (w, h) in enumerate(((.155, .185), (.115, .14))[:2]):
        e = (l - B) * ((i + 1) / 2); a.box((B * .5 + e + (0 if i == 0 else .0), -.01, 0), (B - .02, h, w), tc if i == 0 else GREYST, .012, 2); a.box((B + e - .03, -.01, 0), (.07, h + .05, w + .05), col, .012)
    a.cyl((l, -.0, -.09), (l, -.0, .09), .05, GREYST, n=16); a.box((l - .05, 0, 0), (.18, .13, .10), col, .02); a.box((.45, .24, 0), (.18, .16, .12), col, .015); ram(a, (.42, .25, 0), (min(B + (l - B) * .5, B * .98), .20, 0), .045, .7, acc)
    for i, z in enumerate((-.10, -.035, .035, .10)): a.tube([(-.16, .08 + .02 * i, z), (-.13, .23 + i * .02, z), (.12, .27 + i * .02, z), (.42, .24, z * .8)], .017, TYRE, 7, 6)
    a.tube([(l - .5, .12, .07), (l - .1, .20, .09), (l + .16, .02, .08), (l + .13, -.22, .05)], .014, TYRE, 6); a.tube([(l - .5, .12, -.07), (l - .1, .22, -.09), (l + .19, .02, -.08), (l + .14, -.22, -.05)], .014, TYRE, 6)
    cu, su, ce, se = math.cos(up), math.sin(up), math.cos(up + el), math.sin(up + el); E = (cu * A, H + su * A); at = lambda o, c_, s_, u, v: (o[0] + c_ * u - s_ * v, o[1] + s_ * u + c_ * v)
    for z in ((-.10, .10) if twin else (0,)): p = at((0, H), cu, su, A * .42, -.31); ram(c, (.17, .52, z), (*p, z), .062, .56, acc)
    p, q = at((0, H), cu, su, A - .62, -.24), at(E, ce, se, .42, -.17); k = at((0, H), cu, su, A - .16, -.30); q0 = at((0, H), cu, su, A * .48, -.24); ram(c, (*q0, 0), (*k, 0), .055, .62, acc)
    for z in (-.14, .14): c.box(((k[0] + q[0]) / 2, (k[1] + q[1]) / 2, z), (math.hypot(k[0] - q[0], k[1] - q[1]) + .08, .07, .022), col, .008, 1, (0, 0, math.atan2(q[1] - k[1], q[0] - k[0])))
    c.merge(b, Matrix.Translation((0, H, 0)) @ Matrix.Rotation(up, 4, 'Z')); c.merge(a, Matrix.Translation((*E, 0)) @ Matrix.Rotation(up + el, 4, 'Z')); tp = (E[0] + ce * l, E[1] + se * l)
    g = Mesh(); grapple(g, grab, open_, GREYST); c.merge(g, Matrix.Translation((*tp, 0)) @ Matrix.Rotation(yaw - slew, 4, 'Y')); m.merge(c, Matrix.Translation((x, base + .33, 0)) @ Matrix.Rotation(slew, 4, 'Y'))
    return (x + math.cos(slew) * tp[0], base + .33 + tp[1], -math.sin(slew) * tp[0])
