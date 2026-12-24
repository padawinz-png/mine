"""Everything inside the lumberjack's hut, made with the modelling kit of the truck.  python furniture.py
Space: the middle of the hut is x = 0, z = 0; x runs from the fireplace (west) to the door (east), y is up from the ground, the floor lies at y = F. Writes web/assets/hut.bin and hut.json."""
import sys, os, json, random; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(HERE, '../truck'), os.path.join(HERE, '../mill')]
import kit; kit.LOW = True
from kit import *
from machines import pack
F, A, B = .12, 2.65, 2.20; IN = .13; WX, EX, NZ, SZ = -A + IN, A - IN, -B + IN, B - IN; PI = math.pi; R = random.Random(11); rr = R.uniform; T = Matrix.Translation; rot = Matrix.Rotation; cs = lambda a: (math.cos(a), math.sin(a))
tone = lambda m, k: (m[0], tuple(c * k for c in m[1]), m[2])
PLANK = mat(9, (1.0, .92, .82), .9); PINEW = mat(9, (1.35, 1.18, .95), .9); DARKW = mat(9, (.62, .50, .40), .9); POLE = mat(8, (1.05, .92, .75), 1.3); ROCK = mat(0, (1, .97, .92), 1.1); PLAID = mat(12, (1, 1, 1), 1.7); LINEN = mat(20, (2.2, 2.1, 1.9), 2.2); WOOL = lambda h: mat(20, tuple(v * 3.2 for v in hexc(h)), 3)
LEATHER = mat(11, (.85, .72, .60), 2.5); IRON = mat(PLASTIC, (.030, .031, .034)); IRON2 = mat(PLASTIC, (.052, .053, .057)); BRASS = mat(CHROME, (.80, .54, .20)); COPPER = mat(CHROME, (.78, .36, .20)); STEELB = mat(CHROME, (.55, .56, .57)); ENAMEL = mat(PAINT, (.80, .79, .74)); BLUE = mat(PAINT, hexc('2f5277')); WAX = mat(PLASTIC, (.80, .74, .58)); GLOW = mat(LAMP, hexc('ff8a2a')); BARK = mat(1, (1, 1, 1), 1.2); BIRCH = mat(3, (1, 1, 1), 1.2); WOODIN = mat(2, (1.1, 1.05, .95), 1.4); BREAD = mat(PLASTIC, (.40, .20, .07)); PAPER = mat(PLASTIC, (.74, .68, .54))

# ---------------------------------------------------------------- wood with the grain along it, logs, cloth, stones
def frame(a, b, up): y = (V(b) - V(a)).normalized(); x = V(up).cross(y) if abs(V(up).normalized().dot(y)) < .98 else V((1, 0, 0)).cross(y); x.normalize(); z = x.cross(y); return T(a) @ Matrix((x, y, z)).transposed().to_4x4()
def wood(m, a, b, w, t, c=PLANK, bev=.008, up=(0, 1, 0), vary=.12):
    """a board or beam from a to b, w across and t thick in the direction of up"""
    o = Mesh(); L = (V(b) - V(a)).length; o.box((0, L / 2, 0), (w, L, t), tone(c, rr(1 - vary, 1 + vary)), bev); q = rr(0, 1); o.U = [(u + q, v + q * 3) for u, v in o.U]; m.merge(o, frame(a, b, up))
def pole(m, a, b, r, c=POLE, n=10, end=None, wob=.03, r1=None):
    """a round log from a to b, bark round it and year rings on its ends"""
    L = (V(b) - V(a)).length; n = max(6, n); K = 3; r1 = r1 or r; Q = []; o = Mesh(); k = rr(.88, 1.1); lay, col, rep = c; ph = rr(0, 6)
    P = lambda i, j: V(((r + (r1 - r) * j / K) * (1 + wob * math.sin(i * 2.6 + ph + j)) * math.cos(i / n * 2 * PI), L * j / K, (r + (r1 - r) * j / K) * (1 + wob * math.sin(i * 2.6 + ph + j)) * math.sin(i / n * 2 * PI)))
    def add(p, nn, u, c_, l_): o.P.append(tuple(p)); o.N.append(tuple(nn)); o.U.append(u); o.C.append(c_); o.L.append(l_)
    N = lambda i: V((math.cos(i / n * 2 * PI), 0, math.sin(i / n * 2 * PI)))
    for i in range(n):
        for j in range(K):
            q = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]
            for t in ((0, 1, 2), (0, 2, 3)):
                for e in t: x, y = q[e]; add(P(x % n, y), N(x), (x / n * 2 * PI * r * rep + ph, L * y / K * rep), tuple(v * k for v in col), lay)
        for j, s in ((0, -1), (K, 1)):
            t = [V((0, L * j / K, 0)), P(i, j), P((i + 1) % n, j)]; t = t if s < 0 else [t[0], t[2], t[1]]
            for p in t: add(p, (0, s, 0), (.5 + p.x / r / 2.2, .5 + p.z / r / 2.2), end or (1, .95, .85), 7)
    m.merge(o, frame(a, b, (0, 1, 0)))
def sheet(m, f, nu, nv, c, rep=None, back=True):
    """a soft surface f(u, v), u and v from 0 to 1"""
    G = [[V(f(i / nu, j / nv)) for j in range(nv + 1)] for i in range(nu + 1)]; o = Mesh(); rep = rep or c[2]; S = [0]; W = [0]
    for i in range(nu): S.append(S[-1] + (G[i + 1][nv // 2] - G[i][nv // 2]).length)
    for j in range(nv): W.append(W[-1] + (G[nu // 2][j + 1] - G[nu // 2][j]).length)
    N = [[(G[min(i + 1, nu)][j] - G[max(i - 1, 0)][j]).cross(G[i][min(j + 1, nv)] - G[i][max(j - 1, 0)]).normalized() for j in range(nv + 1)] for i in range(nu + 1)]
    for i in range(nu):
        for j in range(nv):
            for t in (((i, j), (i + 1, j), (i + 1, j + 1)), ((i, j), (i + 1, j + 1), (i, j + 1))):
                for s in ((1, -1) if back else (1,)):
                    for a, b in (t if s > 0 else t[::-1]): o.P.append(tuple(G[a][b])); o.N.append(tuple(N[a][b] * s)); o.U.append((S[a] * rep, W[b] * rep)); o.C.append(c[1]); o.L.append(c[0])
    m.merge(o)
def stone(m, c, d, k=1, bev=.035, r=.05):
    o = Mesh(); o.box((0, 0, 0), d, tone(ROCK, k * rr(.72, 1.12)), min(bev, min(d) * .3), 1, (rr(-r, r), rr(-r, r), rr(-r, r)), smooth=60); s = [rr(0, 9) for _ in range(3)]
    o.P = [tuple(p[i] * (1 + .055 * math.sin(p[(i + 1) % 3] * 17 + s[i])) for i in range(3)) for p in o.P]; q = rr(0, 5); o.U = [(u + q, v + q) for u, v in o.U]; m.merge(o, T(c))
def turned(m, Q, c, col, n=20, smooth=40): m.lathe(Q, col, c, n, 'y', smooth)

# ---------------------------------------------------------------- fireplace
def fireplace(m):
    x0 = WX - .02; D = .62; HW = .84; OW = .43; SP = F + .62          # SP: where the arch of the opening starts
    for i in range(4):          # hearth slabs
        z = -.94 + .47 * i; stone(m, (x0 + .53, F + .045, z + .235), (1.06, .12, .455), .9, .02, .008)
    def course(z0, z1, y, h, dep, back=0):
        z = z0
        while z < z1 - .02:
            w = rr(.17, .34); w = z1 - z if z1 - z - w < .13 else w; stone(m, (x0 + back + dep / 2 + rr(-.012, .018), y + h / 2, z + w / 2), (dep + .02, h - .012, w - .012)); z += w

    # mortar behind the stones, round the opening
    M = tone(ROCK, .42); [m.box((x0 + .29, F + .75, s * (OW + HW) / 2), (.54, 1.4, HW - OW - .03), M, 0) for s in (-1, 1)]; m.box((x0 + .05, F + .6, 0), (.06, 1.1, 2 * OW + .1), tone(ROCK, .10), 0); m.box((x0 + .30, F + 1.26, 0), (.52, .36, 1.6), M, 0)
    y = F + .10; H = [.19, .15, .20, .16, .18, .17]
    for h in H:
        for s in (-1, 1): course(*(sorted((s * OW, s * HW))), y, h, D)
        y += h
    # arch of wedge stones
    n = 7; r0, r1 = .43, .64; cy = SP
    for i in range(n):
        a0, a1 = PI * i / n + .02, PI * (i + 1) / n - .02; P = [(-r0 * math.cos(a), cy + r0 * .80 * math.sin(a)) for a in (a0, (a0 + a1) / 2, a1)] + [(-r1 * math.cos(a), cy + r1 * .84 * math.sin(a)) for a in (a1, (a0 + a1) / 2, a0)]
        if i == n // 2: P = [(a * 1.0, b + (.05 if k > 2 else -.012)) for k, (a, b) in enumerate(P)]
        o = Mesh(); o.prism(P, 0, D + .05, tone(ROCK, rr(.85, 1.15)), .018, 1); m.merge(o, T((x0, 0, 0)) @ rot(PI / 2, 4, 'Y'))
    for s in (-1, 1): stone(m, (x0 + D / 2, F + 1.12, s * .70), (D, .17, .27))
    course(-HW, HW, F + 1.155, .135, D)
    # mantel: a hewn beam on two carved brackets
    Y = F + 1.29
    for s in (-1, 1): o = Mesh(); o.prism(rounded([(0, -.24), (.05, -.24), (.13, -.10), (.17, 0), (0, 0)], [0, .02, .05, 0, 0], 2), -.055, .055, POLE, .01, 1); m.merge(o, T((x0 + D, Y, s * .62)))
    wood(m, (x0 + .37, Y + .06, -1.03), (x0 + .37, Y + .06, 1.03), .86, .12, DARKW, .018)
    # breast that narrows into the chimney
    y = Y + .13; w = .78
    while y < 3.62:
        h = rr(.15, .20); dep = max(.46, D - .05 - (y - Y) * .16); course(-w, w, y, h, dep); m.box((x0 + dep / 2 - .02, y + h / 2, 0), (dep - .03, h + .02, 2 * w - .05), M, 0); y += h; w = max(.42, w - .055)
    # fire basket, logs, iron crane with a pot
    fx = x0 + .38
    for s in (-1, 1):
        m.tube([(fx - .20, F + .19, s * .22), (fx + .20, F + .19, s * .22), (fx + .25, F + .22, s * .22), (fx + .26, F + .42, s * .22)], .014, IRON, 6, 3); m.ball((fx + .26, F + .45, s * .22), .032, BRASS); [m.cyl((fx + a, F + .10, s * .22), (fx + a, F + .19, s * .22), .013, IRON, n=6) for a in (-.16, .22)]
    for i in range(6): m.cyl((fx - .16 + i * .07, F + .20, -.24), (fx - .16 + i * .07, F + .20, .24), .009, IRON, n=5)
    CH = tone(BARK, .30); [pole(m, (fx + x, F + y, -.30 + q), (fx + x + .03, F + y + .01, .30 + q), r, CH, 8, (.35, .22, .15)) for x, y, r, q in ((-.10, .27, .055, .02), (.06, .27, .062, -.02), (-.02, .37, .055, 0))]
    P = [(x0 + .10, F + .30, -.38), (x0 + .10, F + .80, -.38)]; m.tube(P, .015, IRON, 6, 1); m.tube([(x0 + .10, F + .78, -.38), (x0 + .32, F + .80, -.24), (x0 + .46, F + .80, -.06)], .012, IRON, 6, 3)
    # tools beside the opening
    q = (x0 + .92, F + .10, -.80); m.cyl(q, (q[0], q[1] + .03, q[2]), .09, IRON, n=14); m.cyl(q, (q[0], q[1] + .62, q[2]), .010, IRON, n=6); m.tube([(q[0], q[1] + .55, q[2] - .09), (q[0], q[1] + .58, q[2]), (q[0], q[1] + .55, q[2] + .09)], .008, IRON, 5, 2); m.ball((q[0], q[1] + .64, q[2]), .022, BRASS)
    m.cyl((q[0] + .02, q[1] + .04, q[2] - .09), (q[0] + .02, q[1] + .60, q[2] - .09), .008, IRON2, n=6); m.tube([(q[0] + .02, q[1] + .10, q[2] - .09), (q[0] + .02, q[1] + .05, q[2] - .09), (q[0] + .07, q[1] + .05, q[2] - .09)], .008, IRON2, 5, 1); m.cyl((q[0] + .02, q[1] + .12, q[2] + .09), (q[0] + .02, q[1] + .60, q[2] + .09), .008, IRON2, n=6); m.box((q[0] + .03, q[1] + .08, q[2] + .09), (.02, .15, .11), IRON2, .004)
    # on the mantel: a clock, a brass candlestick, tins and a carved duck
    Y += .12; X = x0 + .68; m.prism(rounded([(-.12, 0), (.12, 0), (.12, .16), (.0, .27), (-.12, .16)], [.01, .01, .05, .12, .05], 3), -.05, .05, tone(DARKW, .8), .008, 1, xf=T((X, Y, .0)) @ rot(PI / 2, 4, 'Y')); m.box((X, Y + .012, 0), (.14, .025, .29), DARKW, .005); m.cyl((X + .05, Y + .145, 0), (X + .058, Y + .145, 0), .075, PAPER, n=20); m.lathe([(.075, 0), (.088, .004), (.088, .012), (.075, .014)], BRASS, (X + .05, Y + .145, 0), 24, 'x'); m.box((X + .061, Y + .165, .0), (.003, .045, .006), IRON, 0); m.box((X + .061, Y + .145, .017), (.003, .006, .036), IRON, 0)
    candle(m, (X + .02, Y, -.36), .15); candle(m, (X + .02, Y, .36), .10)
    for z, r, h, c in ((-.62, .052, .14, WOOL('6d3a24')), (-.76, .043, .10, BLUE), (.66, .05, .12, ENAMEL)): turned(m, [(0, 0), (r, 0), (r, h * .86), (r * .92, h * .90), (r * .92, h * .93), (r * .96, h * .94), (r * .96, h), (0, h)], (X, Y, z), c, 18)
    kit.LOW = False; m.ball((X, Y + .05, .84), .055, tone(POLE, .8), (.8, .8, 1.5)); m.ball((X, Y + .115, .775), .032, DGREEN_, (1, 1, 1.1)); kit.LOW = True; m.prism([(-.012, 0), (.012, 0), (.008, .05), (-.008, .05)], -.006, .006, BRASS, 0, 1, xf=T((X, Y + .108, .75)) @ rot(-PI / 2, 4, 'X'))
DGREEN_ = mat(PAINT, hexc('24463a'))
def candle(m, c, h):
    turned(m, [(0, 0), (.055, 0), (.058, .012), (.045, .016), (.018, .020), (.014, .05), (.026, .055), (.026, .065), (0, .065)], c, BRASS, 18); m.cyl((c[0], c[1] + .06, c[2]), (c[0], c[1] + .06 + h, c[2]), .014, WAX, n=10); m.cyl((c[0], c[1] + .06 + h, c[2]), (c[0], c[1] + .075 + h, c[2]), .002, IRON, n=4)
def pot(m):          # hangs from the crane, its own place so that it can swing: the hook is at 0
    m.tube([(0, .02, 0), (0, -.10, 0), (.0, -.12, .02)], .007, IRON, 5, 1); m.tube([(0, -.24, -.115), (0, -.13, -.08), (0, -.10, 0), (0, -.13, .08), (0, -.24, .115)], .007, IRON, 5, 3)
    m.lathe([(0, -.40), (.07, -.395), (.115, -.35), (.125, -.29), (.108, -.24), (.122, -.225), (.122, -.215), (.100, -.215), (.095, -.24), (0, -.24)], IRON2, (0, 0, 0), 22, 'y', 50)

# ---------------------------------------------------------------- iron cook stove
def stove(m):
    x, z = WX + .42, 1.36; y = F
    m.box((x, y + .025, z), (.86, .05, .90), ROCK, .012)          # a stone slab under it
    y += .05
    for a in (-1, 1):
        for b in (-1, 1): m.tube([(x + a * .24, y + .17, z + b * .25), (x + a * .30, y + .13, z + b * .31), (x + a * .275, y + .05, z + b * .285), (x + a * .31, y + .015, z + b * .32)], .020, IRON2, 7, 3)
    m.prism(rounded([(-.29, .16), (.29, .16), (.29, .58), (-.29, .58)], .04, 3), z - .32, z + .32, IRON, .014, 1, xf=T((x, y, 0))); m.box((x, y + .165, z), (.64, .03, .70), IRON2, .012); m.box((x + .01, y + .60, z), (.72, .035, .78), IRON2, .014)

    for b in (-.17, .17):          # round lids with a slot for the lifter
        for r, h in ((.125, .620), (.080, .625)): turned(m, [(r, 0), (r - .006, .006), (0, .006)], (x + .12, y + h - .003, z + b), IRON if r > .1 else IRON2, 22)
    fr = x + .29          # front: fire door with a window, ash door, oven door
    def door(z0, z1, y0, y1):
        m.box((fr + .012, y + (y0 + y1) / 2, (z0 + z1) / 2), (.026, y1 - y0, z1 - z0), IRON2, .010); m.box((fr + .027, y + (y0 + y1) / 2, (z0 + z1) / 2), (.010, y1 - y0 - .06, z1 - z0 - .06), IRON, .006); [m.cyl((fr + .02, y + q - .02, z0 - .004), (fr + .02, y + q + .02, z0 - .004), .011, STEELB, n=8) for q in (y0 + .05, y1 - .05)]
    door(-.29 + z, -.02 + z, .33, .55); door(-.29 + z, -.02 + z, .20, .31); door(.02 + z, .29 + z, .20, .55)
    for i in range(4): m.box((fr + .036, y + .44, z - .215 + i * .040), (.012, .10, .016), IRON2, .003)

    m.lathe([(.060, 0), (.072, .006), (.060, .012)], BRASS, (fr + .030, y + .385, z + .155), 22, 'x'); m.lathe([(0, .001), (.060, .001), (.060, .004), (0, .005)][::1], PAPER, (fr + .030, y + .385, z + .155), 22, 'x'); m.box((fr + .037, y + .40, z + .150), (.003, .05, .006), IRON, 0, 1, (.5, 0, 0))
    for q, w in ((.44, -.045), (.27, -.045), (.47, .06)): m.tube([(fr + .03, y + q, z + w), (fr + .065, y + q, z + w), (fr + .070, y + q - .05, z + w)], .008, STEELB, 6, 2)
    m.cyl((fr + .09, y + .575, z - .33), (fr + .09, y + .575, z + .33), .010, BRASS, n=10); [m.cyl((fr, y + .575, z + s * .30), (fr + .09, y + .575, z + s * .30), .008, BRASS, n=6) for s in (-1, 1)]          # rail with a cloth
    sheet(m, lambda u, v: (fr + .09 + .013 * math.cos(v * PI) + .004 * math.sin(u * 14), y + .588 - .26 * abs(v - .5) * 2 * (.9 if v < .5 else 1), z + .10 + u * .17 + .008 * math.sin(v * 9)), 8, 8, LINEN)
    # pipe with collars and a damper, into the chimney
    px = x - .17; Y = F + .67; m.cyl((px, Y, z), (px, 1.72, z), .062, IRON, n=16); [m.lathe([(.062, -.02), (.074, -.016), (.074, .016), (.062, .02)], IRON2, (px, h, z), 18, 'y') for h in (Y + .02, 1.26, 1.70)]; e = V((WX + .22, 2.08, .42)); a = V((px, 1.72, z)); d = (e - V((px, 1.86, z - .10))).normalized(); m.tube([tuple(a), (px, 1.80, z - .012), (px, 1.865, z - .07), tuple(V((px, 1.90, z - .16)) + d * .02), tuple(e)], .062, IRON, 16, 4); m.cyl((px, 1.42, z), (px, 1.42, z + .10), .006, STEELB, n=5); m.tube([(px - .03, 1.42, z + .10), (px + .03, 1.42, z + .10)], .008, STEELB, 6, 1)
    # kettle and frying pan
    k = (x + .12, F + .682, z - .17); turned(m, [(0, 0), (.095, 0), (.112, .02), (.108, .07), (.080, .115), (.048, .132), (.048, .138), (.020, .150), (0, .152)], k, COPPER, 24, 55); m.ball((k[0], k[1] + .165, k[2]), .016, DARKW); m.tube([(k[0] + .09, k[1] + .045, k[2]), (k[0] + .15, k[1] + .07, k[2]), (k[0] + .175, k[1] + .125, k[2]), (k[0] + .20, k[1] + .135, k[2])], .015, COPPER, 8, 4)
    m.tube([(k[0] - .065, k[1] + .12, k[2]), (k[0] - .06, k[1] + .21, k[2]), (k[0] + .0, k[1] + .245, k[2]), (k[0] + .06, k[1] + .21, k[2]), (k[0] + .065, k[1] + .12, k[2])], .008, BRASS, 6, 4); m.cyl((k[0] - .03, k[1] + .245, k[2]), (k[0] + .03, k[1] + .245, k[2]), .014, DARKW, n=8)
    f = (x + .12, F + .682, z + .17); turned(m, [(0, 0), (.10, 0), (.128, .035), (.122, .035), (.096, .008), (0, .007)], f, IRON2, 22); m.box((f[0] + .19, f[1] + .036, f[2] + .05), (.16, .010, .026), IRON2, .004, 1, (0, -.25, .10)); m.ball((f[0] - .02, f[1] + .010, f[2] + .02), .034, BREAD, (1.2, .35, .8)); m.ball((f[0] + .03, f[1] + .010, f[2] - .035), .034, BREAD, (1, .35, 1.2))

# ---------------------------------------------------------------- box of split logs
def firewood(m):
    x0, x1, z0, z1 = WX + .06, WX + .66, -1.80, -1.02; y = F
    for i in range(3):
        h = y + .07 + i * .135
        for x in (x0, x1): wood(m, (x, h, z0), (x, h, z1), .125, .024, PLANK, .005, (1, 0, 0))
        for z in (z0, z1): wood(m, (x0 - .01, h, z), (x1 + .01, h, z), .125, .024, PLANK, .005, (0, 0, 1))
    for x in (x0 + .025, x1 - .025):
        for z in (z0 + .025, z1 - .025): m.box((x, y + .22, z), (.045, .42, .045), DARKW, .006)
    for i in range(13):
        row = i // 4; x = x0 + .10 + (i % 4) * .135 + (row % 2) * .04; h = y + .14 + row * .115; r = rr(.058, .070); o = Mesh(); c = [BARK, BIRCH, mat(24, (1, 1, 1), 1.2), BARK, BIRCH][i * 3 % 5]
        if x > x1 - .06: continue
        L = z1 - z0 - rr(.10, .20)
        if i % 3 == 0: P = [(0, -r * .7), *[(r * 1.25 * math.sin(a), r * (1.3 * math.cos(a) - .55)) for a in (.85, .45, 0, -.45, -.85)]]; o.prism(P, -L / 2, L / 2, WOODIN, .004, 1); o.L = [c[0] if n[1] > .35 and abs(n[2]) < .5 else l for n, l in zip(o.N, o.L)]; m.merge(o, T((x, h, (z0 + z1) / 2 + rr(-.03, .03))) @ rot(rr(-.4, .4), 4, 'Z'))
        else: pole(m, (x, h, (z0 + z1) / 2 - L / 2), (x + rr(-.02, .02), h + rr(-.01, .01), (z0 + z1) / 2 + L / 2), r, c, 9)

# ---------------------------------------------------------------- bed
def bed(m):
    x, z = EX - 1.06, NZ + .52; L, W = .98, .46; c = mat(8, (1.15, 1.0, .80), 1.3)
    for a in (-1, 1):
        for b in (-1, 1): h = F + (.98 if a > 0 else .66); pole(m, (x + a * L, F, z + b * W), (x + a * L, h, z + b * W), .052, c, 10, wob=.05); turned(m, [(.052, 0), (.060, .012), (.045, .045), (0, .062)], (x + a * L, h - .004, z + b * W), c, 12, 60)
    for b in (-1, 1): pole(m, (x - L, F + .27, z + b * W), (x + L, F + .27, z + b * W), .045, c, 9)
    for a, hs in ((1, (.50, .86)), (-1, (.34, .56))):
        for h in hs: pole(m, (x + a * L, F + h, z - W), (x + a * L, F + h, z + W), .036, c, 9)
        for i in range(4): q = z - W + (i + 1) * 2 * W / 5; pole(m, (x + a * L, F + hs[0], q), (x + a * L, F + hs[1], q), .020, c, 7)
    for i in range(9): wood(m, (x - L + .12 + i * .22, F + .30, z - W + .03), (x - L + .12 + i * .22, F + .30, z + W - .03), .09, .022, PLANK, 0)
    def soft(cx, cy, w, h, d, col, puff=.35, nx=14, nz=10, zz=z, wr=.006):          # a stuffed cushion
        e = lambda u: max(0, 1 - abs(2 * u - 1) ** 5) ** puff
        for s in (1, -1): sheet(m, lambda u, v: (cx + (u - .5) * w, cy + s * h / 2 * e(u) * e(v) + wr * math.sin(u * 19 + v * 5) * e(u) * e(v), zz + (v - .5) * d * (1 if s < 0 else -1)), nx, nz, col, back=False)
    soft(x, F + .385, 1.90, .16, .86, mat(20, (1.9, 1.75, 1.35), 2.2), .30); soft(x + .70, F + .53, .40, .17, .68, LINEN, .55, 12, 12, wr=.010); soft(x + .60, F + .60, .30, .12, .52, WOOL('7c2d22'), .6, 10, 10, wr=.006)
    # plaid blanket that hangs over the side, folded back at the pillow
    top = F + .495; xa, xb = x - .95, x + .34
    def cover(u, v, lift=0):
        w = v * 1.36; y = top + lift; e = 1 - .06 * (1 - u) ** 6; k = .012 * math.sin(u * 23 + v * 4) + .008 * math.sin(v * 17 - u * 7)
        if w < .96: zz = z - W + .03 + w * .93; h = y + k + .03 * math.sin(PI * min(1, w / .96)); 
        else: q = w - .96; zz = z + W - .04 + .115 * math.sin(min(1, q / .12) * PI / 2) + .018 * math.sin(u * 26) * q / .4; h = y - max(0, q - .03) + k * .3
        return (xa + (xb - xa) * u, h * e + (1 - e) * (F + .30), zz)
    sheet(m, lambda u, v: cover(1 - u, v), 26, 20, PLAID); sheet(m, lambda u, v: (lambda p: (xb + .10 - u * .24, p[1] + .016 + .010 * math.sin(u * PI), p[2] + .004))(cover(1, v)), 5, 20, LINEN)
    for i, (h, c_) in enumerate(((.0, WOOL('3f5a49')), (.045, WOOL('6b5230')))): m.box((x - .70, top + .055 + h, z), (.34, .042, .62), c_, .018, 1, (0, .06 * i, 0))          # folded spare blankets
    boots(m, (x - .28, F, z + W + .16), .25)
def boots(m, c, yaw):
    for s in (-1, 1):
        o = Mesh(); o.prism(rounded([(-.075, .025), (.185, .025), (.20, .06), (.165, .105), (.055, .135), (.045, .275), (-.075, .285), (-.085, .12)], [.01, .03, .03, .04, .04, .01, .01, .04], 3), -.045, .045, LEATHER, .018, 1, smooth=60); o.prism(rounded([(-.085, 0), (.20, 0), (.20, .028), (-.085, .028)], .008, 1), -.050, .050, IRON, .006, 1)
        for i in range(4): o.cyl((.060 - i * .004, .15 + i * .032, -.03), (.060 - i * .004, .155 + i * .032, .03), .005, PAPER, n=4)
        o.lathe([(.040, 0), (.050, .008), (.040, .016)], WOOL('8a8478'), (-.015, .272, 0), 12, 'y'); m.merge(o, T((c[0] + s * .065, c[1], c[2])) @ rot(PI / 2 * -1 + yaw * s, 4, 'Y'))

# ---------------------------------------------------------------- table, stool and what lies on them
def table(m):
    x, z = .85, SZ - .40; y = F + .74; hw = .62; hd = .34
    for i in range(4): wood(m, (x - hw, y, z - hd + .085 + i * .17), (x + hw, y, z - hd + .085 + i * .17), .166, .042, PINEW, .008)
    for s in (-1, 1):
        wood(m, (x + s * (hw - .012), y - .002, z - hd - .006), (x + s * (hw - .012), y - .002, z + hd + .006), .060, .050, PLANK, .008); X = x + s * .44; wood(m, (X, y - .055, z - .28), (X, y - .055, z + .28), .075, .06, PLANK, .008)
        for q in (-1, 1): wood(m, (X, F, z + q * .27), (X, y - .03, z - q * .12), .075, .05, PLANK, .008, (1, 0, 0))
    wood(m, (x - .50, F + .36, z + .02), (x + .50, F + .36, z + .02), .05, .10, PLANK, .008); [m.box((x + s * .50, F + .36, z + .02), (.03, .14, .025), DARKW, .004) for s in (-1, 1)]
    y += .022; wood(m, (x - .52, y + .010, z - .04), (x - .14, y + .010, z - .02), .20, .020, DARKW, .006)
    kit.LOW = False; m.ball((x - .36, y + .055, z - .03), .080, BREAD, (1.25, .62, .82), 3); kit.LOW = True; [m.box((x - .36 + i * .05, y + .101 - abs(i) * .010, z - .03), (.016, .007, .060), mat(PLASTIC, (.62, .42, .20)), .004, 1, (0, .5, 0)) for i in (-1, 0, 1)]; m.box((x - .20, y + .040, z - .03), (.018, .075, .105), mat(PLASTIC, (.72, .56, .34)), .008, 1, (0, 0, .25))
    m.prism([(0, -.012), (.15, -.012), (.17, .004), (0, .012)], -.0015, .0015, STEELB, 0, 1, xf=T((x - .30, y + .024, z + .115)) @ rot(PI / 2, 4, 'X')); m.box((x - .355, y + .026, z + .115), (.11, .014, .024), DARKW, .005)
    turned(m, [(0, 0), (.065, 0), (.115, .018), (.118, .022), (.110, .022), (.063, .007), (0, .006)], (x + .06, y, z - .12), ENAMEL, 28); turned(m, [(.112, .0205), (.119, .0225), (.119, .0245), (.112, .0225)], (x + .06, y, z - .12), BLUE, 28)
    m.tube([(x + .20, y + .006, z - .20), (x + .21, y + .008, z - .06)], .004, STEELB, 5, 1); m.ball((x + .211, y + .009, z - .035), .016, STEELB, (.75, .3, 1.2)); cup(m, (x + .32, y, z - .14), .3)
    candle(m, (x + .44, y, z + .12), .12)
    # an open book
    for s in (-1, 1): sheet(m, lambda u, v: (x + .12 + s * u * .115, y + .010 + .022 * math.sin(min(1, u * 1.3) * PI) * (1 - u * .4), z + .06 + (v if s < 0 else 1 - v) * .17), 6, 1, PAPER, back=False); m.box((x + .12 + s * .060, y + .005, z + .145), (.122, .008, .18), WOOL('6b2f22'), .002)

    sx, sz = .72, z - .60; y = F + .45; turned(m, [(0, -.02), (.155, -.02), (.168, -.012), (.168, .010), (.155, .020), (.10, .014), (0, .012)], (sx, y, sz), PINEW, 24)
    for i in range(3): c, s = cs(i * 2.094 + .5); pole(m, (sx + c * .175, F, sz + s * .175), (sx + c * .09, y - .015, sz + s * .09), .017, POLE, 8, r1=.023); d = i * 2.094 + .5 + 2.094; c2, s2 = cs(d); m.cyl((sx + c * .14, F + .18, sz + s * .14), (sx + c2 * .14, F + .18, sz + s2 * .14), .009, POLE, n=6)
def cup(m, c, yaw=0):
    turned(m, [(0, 0), (.036, 0), (.040, .005), (.042, .085), (.044, .088), (.038, .086), (.036, .012), (0, .012)], c, BLUE, 18); turned(m, [(.036, .070), (0, .071)], c, mat(PLASTIC, (.10, .05, .025)), 14); q = lambda r, h: (c[0] + r * math.cos(yaw), c[1] + h, c[2] + r * math.sin(yaw)); m.tube([q(.040, .072), q(.068, .068), q(.070, .035), q(.040, .024)], .006, BLUE, 6, 3)

# ---------------------------------------------------------------- chest, rug, coat and hat, shelf, curtains, lantern
def chest(m):
    x, z = -.72, NZ + .25; w, d = .82, .42; y = F
    for i in range(3): h = y + .085 + i * .105; [wood(m, (x - w / 2, h, z + s * d / 2), (x + w / 2, h, z + s * d / 2), .100, .024, DARKW, .005, (0, 0, 1)) for s in (-1, 1)]; [wood(m, (x + s * (w / 2 - .012), h, z - d / 2), (x + s * (w / 2 - .012), h, z + d / 2), .100, .024, DARKW, .005, (1, 0, 0)) for s in (-1, 1)]
    n = 7; r = d / 2 + .012; Y = y + .345; pt = lambda a: (Y + .15 * math.sin(a), z - r * math.cos(a))
    for i in range(n): a = PI * (i + .5) / n; p, q = pt(a); wood(m, (x - w / 2 - .01, p, q), (x + w / 2 + .01, p, q), .100, .022, DARKW, .004, (0, r * math.sin(a), -.15 * math.cos(a) * 1.6))
    for s in (-1, 1): m.prism([(-(b - z), a) for a, b in [pt(PI * i / 10) for i in range(11)]], 0, .02, DARKW, .003, 1, xf=T((x + s * (w / 2 - .004) - .01, 0, z)) @ rot(PI / 2, 4, 'Y'))
    for q in (-.29, .29):
        o = [(p[0] + .013 * math.sin(a), p[1] - .013 * math.cos(a)) for a in [PI * i / 10 for i in range(11)] for p in (pt(a),)]; i_ = [pt(PI * i / 10) for i in range(11)]; m.prism([(-(b - z), a) for a, b in o + i_[::-1]], -.024, .024, IRON2, .002, 1, xf=T((x + q, 0, z)) @ rot(PI / 2, 4, 'Y') @ T((0, 0, 0)))
        for s in (-1, 1): m.box((x + q, y + .185, z + s * (d / 2 + .015)), (.048, .33, .008), IRON2, .002); [m.ball((x + q, y + .06 + .12 * k, z + s * (d / 2 + .020)), .009, STEELB, n=1) for k in range(3)]
    f = z + d / 2 + .018; m.box((x, y + .285, f), (.11, .12, .014), BRASS, .004); m.box((x, y + .35, f + .004), (.05, .08, .012), IRON2, .003); m.cyl((x, y + .27, f + .006), (x, y + .27, f + .010), .010, IRON, n=8)
    for s in (-1, 1): m.tube([(x + s * (w / 2 + .004), y + .25, z - .07), (x + s * (w / 2 + .035), y + .20, z - .05), (x + s * (w / 2 + .035), y + .20, z + .05), (x + s * (w / 2 + .004), y + .25, z + .07)], .010, LEATHER, 6, 3)
def rug(m):          # a braided oval rug
    C = ['7a2a20', 'b89f70', '7a2a20', '31493c', 'b89f70', '5b3a26', '7a2a20', 'b89f70', '31493c', '7a2a20', '5b3a26']; w = .070; n = 44
    for k, c in enumerate(C):
        r = .055 + k * w; o = Mesh(); f = tone(WOOL(c), .42)
        def P(u, v, r=r, k=k): a = -u * 2 * PI; q = r + (v - .5) * w * 1.04; return (math.cos(a) * (q + .30), F + .006 + .013 * math.sin(v * PI) + .003 * math.sin(a * (14 + 7 * k)) * math.sin(v * PI), math.sin(a) * q)
        sheet(o, lambda u, v: P(1 - u, v), max(16, min(n, 14 + k * 4)), 3, f, 4, back=False); m.merge(o, T((-.55, 0, .05)))
    sheet(m, lambda u, v: (-.55 + (u - .5) * .64, F + .012, .05 + (.5 - v) * .06), 4, 1, tone(WOOL('b89f70'), .42))
def wardrobe(m):
    x = EX - .005; z = 1.62; wood(m, (x - .015, F + 1.60, z - .36), (x - .015, F + 1.60, z + .34), .10, .028, PLANK, .008, (1, 0, 0))
    for q in (-.26, 0, .24): m.tube([(x - .02, F + 1.59, z + q), (x - .09, F + 1.595, z + q), (x - .12, F + 1.635, z + q)], .012, DARKW, 7, 2)
    # coat: a hanging body with folds, two sleeves and a collar
    cx, cz = x - .10, z + .19; Y = F + 1.585
    def body(u, v): a = u * 2 * PI; s = v ** .6; wz = (.035 + .165 * min(1, v * 5) + .05 * v) * (1 + .07 * math.sin(a * 5 + v * 3) * v); wx = (.03 + .045 * min(1, v * 4)) * (1 + .20 * math.sin(a * 5 + v * 3) * v); return (cx + wx * math.cos(a) - .006 * math.sin(v * 5), Y - v * .80, cz + wz * math.sin(a))
    sheet(m, lambda u, v: body(1 - u, v), 24, 9, PLAID)
    for s in (-1, 1): sheet(m, lambda u, v: (cx + .040 * math.cos(-u * 2 * PI) * (1 - .15 * v) - .035 * math.sin(v * 2), Y - .10 - v * .56, cz + s * (.185 + .045 * math.sin(v * 1.6)) + .048 * math.sin(-u * 2 * PI) * (1 - .2 * v)), 10, 6, PLAID)
    m.lathe([(.055, 0), (.070, .02), (.060, .045), (.045, .03)], WOOL('b9a47c'), (cx, Y - .02, cz), 14, 'y', 60); [m.cyl((cx - .078 - .006 * i, Y - .16 - i * .13, cz + .01), (cx - .092 - .006 * i, Y - .16 - i * .13, cz + .01), .011, DARKW, n=8) for i in range(5)]
    o = Mesh(); o.lathe([(0, .115), (.050, .118), (.078, .105), (.088, .07), (.092, .012), (.10, .004), (.165, .010), (.172, .004), (.165, -.002), (.08, -.004), (0, -.004)][::-1], mat(11, (1.3, 1.0, .75), 2), (0, 0, 0), 26, 'y', 60); o.lathe([(.093, .010), (.096, .012), (.094, .034), (.090, .036)], IRON, (0, 0, 0), 24, 'y'); m.merge(o, T((x - .075, F + 1.66, z - .26)) @ rot(1.15, 4, 'Z') @ Matrix.Scale(1, 4))

def shelf(m):          # on the south wall between the stove and the table
    x0, x1 = -1.18, -.06; z = SZ
    for k, y in enumerate((F + 1.12, F + 1.50)):
        wood(m, (x0, y, z - .115), (x1, y, z - .115), .23, .030, PLANK, .007)
        for x in (x0 + .12, x1 - .12): o = Mesh(); o.prism(rounded([(0, 0), (.20, 0), (.17, -.04), (.05, -.15), (0, -.17)], [0, .01, .03, .05, .01], 2), -.014, .014, DARKW, .003, 1); m.merge(o, T((x, y - .015, z)) @ rot(PI / 2, 4, 'Y'))
        Y = y + .015; X = x0 + .10
        if k == 0:
            for r, h, c, l in ((.055, .15, (.42, .13, .05), 1), (.055, .15, (.50, .34, .10), 1), (.05, .12, (.16, .24, .08), 1)): turned(m, [(0, 0), (r, 0), (r, h * .74), (r * .72, h * .88), (r * .72, h)], (X, Y, z - .11), mat(GLASS, c), 18); turned(m, [(r * .78, h * .93), (r * .80, h), (r * .78, h * 1.10), (0, h * 1.12)], (X, Y, z - .11), STEELB, 16); X += .135
            cup(m, (X + .02, Y, z - .11), -1.2); cup(m, (X + .14, Y, z - .12), -1.8); X += .29
            for i in range(3): turned(m, [(0, i * .014), (.055, i * .014), (.092, i * .014 + .020), (.086, i * .014 + .020), (0, i * .014 + .006)], (X, Y, z - .115), ENAMEL, 22)
        else:
            for i, (w, h, c) in enumerate(((.035, .20, '6b2f22'), (.045, .22, '2f4a3c'), (.03, .19, '8a6a34'), (.04, .21, '2c3e57'), (.035, .18, '5b2f3f'))): X += w / 2 + .002; m.box((X, Y + h / 2, z - .10), (w, h, .15), WOOL(c), .005); m.box((X, Y + h * .80, z - .1755), (w * .8, .010, .002), BRASS, 0); X += w / 2
            X += .16; m.prism(rounded([(-.10, 0), (.10, 0), (.10, .12), (-.10, .12)], .02, 2), -.07, .07, mat(PAINT, hexc('7b3a22')), .006, 1, xf=T((X, Y, z - .11))); m.box((X, Y + .06, z - .181), (.13, .055, .003), PAPER, 0); X += .22
            turned(m, [(0, 0), (.07, 0), (.075, .01), (.075, .12), (.07, .13), (0, .13)], (X, Y, z - .115), WOODIN, 18); turned(m, [(.077, .02), (.077, .035)], (X, Y, z - .115), COPPER, 18); turned(m, [(.077, .095), (.077, .11)], (X, Y, z - .115), COPPER, 18)
def curtains(m):
    for x0, x1, s in ((-1.15, -.25, -1), (.35, 1.35, 1)):
        z = (NZ if s < 0 else SZ) - s * .05; y = 1.93; m.cyl((x0 - .12, y, z), (x1 + .12, y, z), .010, IRON2, n=8); [m.ball((q, y, z), .020, BRASS) for q in (x0 - .13, x1 + .13)]; w = (x1 - x0) * .27
        for e, d in ((x0 - .07, 1), (x1 + .07, -1)): sheet(m, lambda u, v: (e + d * u * w * (1 - .45 * math.sin(min(1, v * 1.5) * PI / 2) * (1 if v < .67 else 1 - (v - .67) * 1.2)), y + .012 - v * .84, z + .020 * math.sin(u * 22) * (.5 + .5 * v)), 16, 8, PLAID, 2.4)
def lantern(m):          # hangs from the beam; the middle of the flame is at 0
    turned(m, [(0, -.145), (.075, -.145), (.080, -.135), (.080, -.095), (.055, -.080), (.040, -.075), (.040, -.062), (0, -.062)], (0, 0, 0), mat(PAINT, hexc('8e2f22')), 22); turned(m, [(.048, .070), (.052, .078), (.045, .095), (.030, .100), (.036, .125), (.050, .130), (.034, .150), (0, .156)], (0, 0, 0), IRON2, 20); turned(m, [(.046, -.066), (.052, -.064), (.050, -.058)], (0, 0, 0), BRASS, 20)
    for s in (-1, 1): m.tube([(s * .072, -.12, 0), (s * .092, -.07, 0), (s * .090, .05, 0), (s * .055, .105, 0), (s * .03, .115, 0)], .007, IRON2, 6, 3)
    for h in (-.03, .035): m.lathe([(.055, -.002), (.059, 0), (.055, .002)], IRON2, (0, h, 0), 20, 'y')
    m.tube([(-.088, .03, 0), (-.085, .15, 0), (-.04, .215, 0), (0, .228, 0), (.04, .215, 0), (.085, .15, 0), (.088, .03, 0)], .005, IRON2, 5, 4); m.cyl((0, .225, 0), (0, .55, 0), .004, IRON2, n=5); m.cyl((.05, -.11, .05), (.075, -.11, .075), .010, BRASS, n=8)
def globe(m): turned(m, [(.034, -.060), (.046, -.03), (.052, 0), (.046, .035), (.036, .070)], (0, 0, 0), WAX, 16, 80)

PARTS = {'still': [fireplace, stove, firewood, bed, table, chest, rug, wardrobe, shelf, curtains], 'pot': [pot], 'lantern': [lantern], 'globe': [globe]}; AT = {'pot': (WX - .02 + .46, F + .79, -.06), 'lantern': (1.2, 1.76, .1), 'globe': (1.2, 1.76, .1)}
if __name__ == '__main__':
    out = b''; info = {}; walls = Mesh()          # the walls and the floor only take light away in the corners
    for c, d in (((0, F - .06, 0), (6, .1, 5)), ((WX - .06, 1.5, 0), (.1, 3, 5)), ((EX + .06, 1.5, 0), (.1, 3, 5)), ((0, 1.5, NZ - .06), (6, 3, .1)), ((0, 1.5, SZ + .06), (6, 3, .1))): walls.box(c, d, ROCK, 0)
    for k, fs in PARTS.items():
        m = Mesh()
        for f in fs: n = m.tris; f(m); print(f'{f.__name__:10} {m.tris - n:6} triangles')
        # a mesh can hold 65535 corners, so the big one goes in pieces
        ao = shade(m, [walls] if k == 'still' else [], 20, .7); N = 3 * 14000; pieces = range(0, len(m.P), N)
        for i in pieces:
            q = Mesh(); q.P, q.N, q.U, q.C, q.L = (v[i:i + N] for v in (m.P, m.N, m.U, m.C, m.L)); v, t, nv, ni = pack(k, q, ao[i:i + N]); info[k + (str(i // N) if k == 'still' else '')] = [len(out), nv, ni, *AT.get(k, (0, 0, 0))]; out += v + t + b'\0' * (-(len(v) + len(t)) % 4)
    o = os.path.join(HERE, '../../web/assets/'); open(o + 'hut.bin', 'wb').write(out); json.dump(info, open(o + 'hut.json', 'w')); print(len(out) // 1024, 'kB')
