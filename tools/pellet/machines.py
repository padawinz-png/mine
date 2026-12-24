"""The machines of the pellet line in the second shed, made with the modelling kit of the truck.  python machines.py
Every machine has its own space: x along the line in the direction the wood travels, y up from the floor, z towards the open side of the shed; the line runs at z = 0.
MACHINES[name]() gives {part: Mesh} as in tools/mill/machines.py, whose pieces are used here too. Writes web/assets/pellet.bin and pellet.json."""
import sys, os, json, importlib.util
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '../truck'))
S_ = importlib.util.spec_from_file_location('mill_machines', os.path.join(HERE, '../mill/machines.py')); mm = importlib.util.module_from_spec(S_); S_.loader.exec_module(mm)
globals().update({k: v for k, v in vars(mm).items() if not k.startswith('__')})
TEAL = mat(PAINT, hexc('1f857b')); DTEAL = mat(PAINT, hexc('155a54')); WHITEP = mat(PAINT, hexc('dcdcd2')); BLUEP = mat(PAINT, hexc('2f5f9a')); ZINC = mat(PAINT, hexc('a9aeb0')); BELT = mat(RUBBER, (.030, .030, .032)); SAWD = mat(5, (.86, .50, .21), 1.0); BARKM = mat(1, (1.15, 1.0, .85), 1.6); PELL = mat(5, (.55, .30, .12), 3); SCREEN = mat(LAMP, hexc('4fd0a0'))

def motor(m, c, r, l, axis='z', col=TEAL):
    """an electric motor with cooling ribs, a fan cover, a terminal box and feet; the shaft end is at -l/2"""
    o = Mesh(); o.cyl((0, 0, -l * .40), (0, 0, l * .36), r * .90, col, n=20); o.cyl((0, 0, -l * .5), (0, 0, -l * .38), r * .98, col, n=20); o.cyl((0, 0, l * .34), (0, 0, l * .5), r * .96, IRON, n=20); o.box((0, r * .95, -l * .05), (r * .9, r * .5, l * .30), col, .012, 1); o.cyl((0, 0, -l * .66), (0, 0, -l * .5), r * .22, BRIGHT, n=10)
    if not kit.FAR:
        for i in range(14):
            a = i / 14 * 2 * PI; o.box((math.cos(a) * r * .95, math.sin(a) * r * .95, 0), (r * .16, .012, l * .66), col, 0, 1, (0, 0, a))
    for s in (-1, 1): o.box((s * r * .62, -r * 1.0, 0), (r * .5, r * .32, l * .6), col, .008, 1)
    put(m, o, c, axis)
def skid(m, x0, x1, w, h=.12, c=DTEAL):
    for s in (-1, 1): beam_x(m, x0, x1, h / 2, s * w / 2, h, .10, c)
    for x in (x0 + .06, x1 - .06): m.box((x, h / 2, 0), (.10, h, w), c, .006, 1)
def slats(M, name, x0, x1, y, w, pitch=.25):
    """the bars of a level belt; the game slides them along by less than one pitch"""
    p = M.part(name)
    for i in range(int((x1 - x0) / pitch)): p.box((x0 + (i + .5) * pitch, y + .006, 0), (.035, .014, w), BELT, 0)
def incline(M, x0, y0, x1, y1, w=.42, legs=2, c=TEAL):
    """a belt conveyor that climbs from (x0, y0) to (x1, y1), with bars across the belt in a part of their own"""
    m = M.part('body'); L = math.hypot(x1 - x0, y1 - y0); a = math.atan2(y1 - y0, x1 - x0); F = T((x0, y0, 0)) @ Matrix.Rotation(a, 4, 'Z'); o = Mesh()
    o.box((L / 2, -.012, 0), (L, .018, w), BELT, 0); o.box((L / 2, -.115, 0), (L, .018, w), BELT, 0)
    for s in (-1, 1): o.box((L / 2, .0, s * (w / 2 + .022)), (L + .16, .22, .022), c, .004, 1); o.box((L / 2, .115, s * (w / 2 + .034)), (L + .16, .020, .055), c, .003, 1)
    for x in (0, L): o.cyl((x, -.062, -w / 2 - .06), (x, -.062, w / 2 + .06), .055, BRIGHT, n=14)
    if not kit.FAR:
        for i in range(1, int(L / .5)): o.cyl((i * .5, -.045, -w / 2), (i * .5, -.045, w / 2), .026, IRON, n=8)
        for s in (-1, 1): bolts(o, [(i * .4 + .1, .05, s * (w / 2 + .033)) for i in range(int(L / .4))], (0, 0, s), .011)
    m.merge(o, F); mo = Mesh(); motor(mo, (0, 0, 0), .085, .26, 'z', c); m.merge(mo, F @ T((L - .02, -.05, -w / 2 - .22)))
    for i in range(legs):
        q = (i + 1) / (legs + .35); x, y = x0 + (x1 - x0) * q, y0 + (y1 - y0) * q - .10
        if y > .25: [(m.box((x, y / 2, s * (w / 2 + .02)), (.055, y, .05), c, .004, 1), m.box((x, .012, s * (w / 2 + .02)), (.16, .024, .14), c, .003, 1)) for s in (-1, 1)]; m.box((x, y * .45, 0), (.04, .04, w), c, 0)
    p = M.part('slats'); o = Mesh(); [o.box(((i + .5) * .25, .014, 0), (.018, .045, w * .94), BELT, 0) for i in range(int(L / .25))]; p.merge(o, F)
def funnel(m, c, top, bot, h, col, t=.012):
    """an open hopper with four sloping sides; c is the middle of its lower end"""
    (a, b), (e, f) = top, bot; o = Mesh(); q0 = [(-e / 2, -f / 2), (e / 2, -f / 2), (e / 2, f / 2), (-e / 2, f / 2)]; q1 = [(-a / 2, -b / 2), (a / 2, -b / 2), (a / 2, b / 2), (-a / 2, b / 2)]
    def quad(p): 
        n = (V(p[1]) - V(p[0])).cross(V(p[2]) - V(p[0])).normalized()
        for i in (0, 1, 2, 0, 2, 3): o.P.append(tuple(p[i])); o.N.append(tuple(n)); o.U.append((p[i][0] + p[i][2], p[i][1])); o.C.append(col[1]); o.L.append(col[0])
    for i in range(4): k = (i + 1) % 4; A, B, C, D = [(x, y, z) for (x, z), y in ((q0[i], 0), (q0[k], 0), (q1[k], h), (q1[i], h))]; quad([A, D, C, B]); quad([A, B, C, D])
    m.merge(o, T(c)); y = c[1] + h
    for s in (-1, 1): m.box((c[0], y, c[2] + s * b / 2), (a + .05, .035, .035), col, .004, 1); m.box((c[0] + s * a / 2, y, c[2]), (.035, .035, b + .05), col, .004, 1)
def panel(m, c, w, h, lamps=True):
    m.box(c, (w, h, .06), IRON, .008, 1); z = c[2] + .032
    if not kit.FAR: m.box((c[0], c[1] + h * .2, z), (w * .62, h * .3, .004), SCREEN, 0); [m.cyl((c[0] + x * w, c[1] - h * .22, z), (c[0] + x * w, c[1] - h * .22, z + .015), .014, k, n=10) for x, k in ((-.28, GLOWG), (0, RED), (.28, YEL))]

# ---------------------------------------------------------------- 1. belt that feeds logs and bark into the chipper, and the chipper
def infeed():
    M = Machine(); m = M.part('body'); y = .72; m.box((0, y - .01, 0), (3.0, .018, .60), BELT, 0)
    for s in (-1, 1): m.box((0, y - .03, s * .325), (3.1, .20, .022), TEAL, .005, 1); m.box((0, y + .20, s * .44), (3.0, .012, .26), ZINC, 0, 1, (-s * 1.02, 0, 0)); [m.box((x, y + .15, s * .46), (.04, .32, .03), TEAL, 0, 1, (s * .5, 0, 0)) for x in (-1.3, -.45, .45, 1.3)]
    for x in (-1.5, 1.5): m.cyl((x, y - .065, -.36), (x, y - .065, .36), .058, BRIGHT, n=14)
    for x in (-1.2, 0, 1.2): [foot(m, x, s * .31, y - .12, c=TEAL, w=.075) for s in (-1, 1)]; m.box((x, .32, 0), (.05, .05, .60), TEAL, 0)
    motor(m, (-1.42, .50, -.50), .10, .30, 'z'); slats(M, 'slats', -1.5, 1.5, y, .54); return M
def chipper():
    M = Machine(); m = M.part('body'); skid(m, -.85, .85, .96)
    side(m, rounded([(-.42, .12), (.42, .12), (.42, 1.02), (.34, 1.12), (-.34, 1.12), (-.42, 1.02)], .04, 2), -.42, .72, WHITEP, .02)
    # drum housing: a round hood above the knives
    m.prism(rounded([(-.40, 1.02), (.62, 1.02), (.62, 1.22), (.50, 1.50), (.20, 1.62), (-.12, 1.58), (-.36, 1.38)], [.02, .02, .08, .12, .14, .12, .08], 3), -.40, .40, TEAL, .02, 2); [m.prism(rounded([(-.30, 1.08), (.52, 1.08), (.52, 1.20), (.42, 1.40), (.18, 1.50), (-.10, 1.47), (-.27, 1.32)], .05, 2), s * .405 - .008, s * .405 + .008, DTEAL, .004, 1) for s in (-1, 1)]
    for z in (-.30, -.1, .1, .30): m.box((.13, 1.62, z), (.10, .05, .05), IRON, .008, 1)
    # feed mouth with steel cheeks and a rubber curtain
    for s in (-1, 1): m.box((-.66, 1.03, s * .36), (.50, .72, .03), TEAL, .008, 1); bolts(m, [(-.82 + i * .16, y, s * .375) for i in range(3) for y in (.78, 1.30)], (0, 0, s), .013)
    m.box((-.66, 1.40, 0), (.50, .03, .74), TEAL, .008, 1); m.box((-.66, .69, 0), (.50, .03, .70), ZINC, 0); m.box((-.425, 1.03, 0), (.012, .66, .68), SOOT, 0)
    r = M.part('roll', (-.62, 1.31, 0)); r.cyl((0, 0, -.33), (0, 0, .33), .055, BRIGHT, n=12)
    for k in range(5): z = -.26 + k * .13; o = sprocket(.088, 10, .05, IRON); r.merge(o, T((0, 0, z)) @ Matrix.Rotation(k * .3, 4, 'Z'))
    # flywheel and its belt guard on the open side, motor behind
    w = M.part('wheel', (.16, .92, .50)); w.merge(spoked(.36, .09, 5, REDP, .2, .14), T((0, 0, 0))); m.cyl((.16, .92, .40), (.16, .92, .47), .10, IRON, n=16); m.prism([(.40 * math.cos(a) + .16, .40 * math.sin(a) + .92) for a in np.linspace(PI * 1.12, PI * .02, 14)] + [(.45 * math.cos(a) + .16, .45 * math.sin(a) + .92) for a in np.linspace(PI * .02, PI * 1.12, 14)], .43, .60, TEAL, .006, 1, smooth=50)
    motor(m, (.12, .40, -.72), .19, .52, 'z', TEAL); m.box((.12, .12, -.72), (.6, .12, .56), DTEAL, .01, 1)
    m.box((.92, .52, 0), (.44, .30, .44), TEAL, .012, 1, (0, 0, -.10)); m.box((1.12, .47, 0), (.02, .22, .38), SOOT, 0); plaque(m, (.46, .42, .428), .2, .09); bolts(m, [(x, y, .42) for x in (-.36, .66) for y in (.2, .55, .9)], (0, 0, 1), .015); panel(m, (-.18, .46, .44), .22, .30); m.box((.16, .30, .428), (.34, .22, .014), DTEAL, .006, 1); return M
def belt1(): M = Machine(); incline(M, 1.05, .34, 3.02, 2.02, .40, 2); return M          # x = 0 in the middle of the chipper

# ---------------------------------------------------------------- 2. hammer mill, with a fan that blows the meal over to the dryer
def hammer():
    M = Machine(); m = M.part('body'); skid(m, -.70, .75, .84, .14); m.box((0, .30, 0), (1.20, .32, .74), TEAL, .03, 2, taper=(.88, .9))
    m.prism(rounded([(-.52, .46), (.52, .46), (.62, .86), (.52, 1.22), (.28, 1.42), (-.28, 1.42), (-.52, 1.22), (-.62, .86)], .04, 2), -.32, .32, WHITEP, .02, 2)
    for s in (-1, 1): m.prism(rounded([(-.40, .56), (.40, .56), (.48, .86), (.40, 1.14), (.22, 1.30), (-.22, 1.30), (-.40, 1.14), (-.48, .86)], .04, 2), s * .325 - .01, s * .325 + .01, WHITEP, .008, 1); m.cyl((0, .88, s * .33), (0, .88, s * .42), .15, TEAL, n=22); ring_bolts(m, (0, .88, s * .42), .115, 8, 'z', .013, s)
    bolts(m, [(x, y, .335) for x, y in ((-.42, .62), (.42, .62), (-.50, .86), (.50, .86), (-.41, 1.12), (.41, 1.12), (-.22, 1.27), (.22, 1.27))], (0, 0, 1), .014); [m.box((s * .60, .86, 0), (.05, .30, .44), TEAL, .012, 1) for s in (-1, 1)]
    m.box((0, 1.47, 0), (.50, .10, .50), TEAL, .012, 1); funnel(m, (0, 1.52, 0), (.78, .70), (.42, .42), .36, WHITEP); motor(m, (0, .80, .95), .23, .66, 'z', TEAL); m.box((0, .36, .95), (.52, .44, .56), DTEAL, .02, 1); m.box((0, .06, .95), (.62, .12, .66), DTEAL, .01, 1)
    k = M.part('rotor', (0, .84, .52)); k.cyl((0, 0, -.10), (0, 0, .10), .07, IRON, n=14); [k.cyl((.052 * c, .052 * s, -.055), (.052 * c, .052 * s, .055), .016, YEL, n=6) for c, s in (cs(i * PI / 3) for i in range(6))]
    # fan, blowing pipe, cyclone
    m.cyl((.30, .46, -.42), (.30, .46, -.60), .27, TEAL, n=24); m.cyl((.30, .46, -.60), (.30, .46, -.66), .12, IRON, n=14); m.tube([(.30, .70, -.51), (.62, .74, -.51), (.72, .95, -.51), (.72, 1.3, -.51)], .085, ZINC, 14, 4); m.cyl((.72, 1.2, -.51), (.72, 2.75, -.51), .085, ZINC, n=16); m.tube([(.72, 2.7, -.51), (.74, 2.88, -.50), (.92, 2.93, -.42), (1.38, 2.93, -.22)], .085, ZINC, 14, 5)
    for y in (1.25, 2.05): m.lathe([(.085, -.018), (.115, -.015), (.115, .015), (.085, .018)], IRON, (.72, y, -.51), 18, 'y')
    m.lathe([(.085, 1.76), (.10, 1.80), (.30, 2.52), (.30, 3.00), (.14, 3.02), (.14, 3.16)], WHITEP, (1.55, 0, 0), 26, 'y'); m.lathe([(.14, 3.14), (.21, 3.16), (.21, 3.19), (0, 3.27)], TEAL, (1.55, 0, 0), 22, 'y'); [m.lathe([(.30, y - .015), (.315, y - .012), (.315, y + .012), (.30, y + .015)], TEAL, (1.55, 0, 0), 26, 'y') for y in (2.54, 2.98)]; plaque(m, (0, .30, .36), .2, .08); return M

# ---------------------------------------------------------------- 3. dryer: a long drum that turns above a burner; sawdust is tipped into the hopper in front
def dryer():
    M = Machine(); m = M.part('body'); y = 1.25; r = .56; x0, x1 = -1.75, 2.05; L = x1 - x0; cx = (x0 + x1) / 2
    d = M.part('drum', (cx, y, 0)); h = L / 2; d.lathe([(r * .80, -h - .10), (r * .82, -h), (r, -h + .10), (r, h - .10), (r * .82, h), (r * .80, h + .10)], ZINC, n=36, axis='x')
    for x in (-1.15, 1.15): d.lathe([(r, x - .07), (r + .075, x - .065), (r + .075, x + .065), (r, x + .07)], BRIGHT, n=36, axis='x')
    N = 14 if kit.FAR else 40; q = [(rr_, a) for i in range(N) for rr_, a in ((r + .035, (i + .1) / N), (r + .10, (i + .32) / N), (r + .10, (i + .62) / N), (r + .035, (i + .85) / N))]; o = Mesh(); o.prism([(p * math.cos(a * 2 * PI), p * math.sin(a * 2 * PI)) for p, a in q], -.045, .045, TEAL, 0, 1); d.merge(o, T((.55, 0, 0)) @ RY)
    for x in (-.62, .05, 1.55): d.lathe([(r, x - .012), (r + .012, x - .010), (r + .012, x + .010), (r, x + .012)], ZINC, n=30, axis='x')
    if not kit.FAR:
        for i in range(8): c, s = cs(i * PI / 4); [d.box((x, c * (r + .006), s * (r + .006)), (w_, .012 if abs(c) > .8 else .05, .05 if abs(c) > .8 else .012), IRON, 0) for x, w_ in ((-.30, .40), (1.0, .10))]
    for x in (-1.15, 1.15):          # cradles with rollers
        X = cx + x; m.box((X, .16, 0), (.34, .32, 1.30), DTEAL, .02, 1)
        for s in (-1, 1): m.prism(rounded([(-.13, .30), (.13, .30), (.09, .66), (-.09, .66)], .03, 2), s * .40 - .11, s * .40 + .11, TEAL, .01, 1, xf=T((X, 0, 0))); m.cyl((X - .10, .69, s * .345), (X + .10, .69, s * .345), .10, IRON, n=18); m.cyl((X - .16, .69, s * .345), (X + .16, .69, s * .345), .032, BRIGHT, n=8)
    motor(m, (cx + .20, .32, .62), .15, .42, 'x'); m.cyl((cx + .49, .42, .56), (cx + .61, .42, .56), .12, IRON, n=14); m.box((cx + .20, .08, .62), (.60, .16, .40), DTEAL, .01, 1)
    # inlet house with the burner
    m.box((-2.16, 1.02, 0), (.72, 1.80, 1.16), TEAL, .025, 2); m.box((-2.16, .06, 0), (.84, .12, 1.28), DTEAL, .01, 1); m.lathe([(r + .02, -1.80), (r + .10, -1.80), (r + .10, -1.72), (r + .02, -1.72)], IRON, (0, y, 0), 34, 'x'); m.cyl((-2.16, 1.9, 0), (-2.16, 1.98, 0), .15, IRON, n=16)
    m.box((-2.16, .42, .585), (.46, .42, .03), IRON, .012, 1); [m.box((-2.16, .34 + i * .055, .604), (.30, .022, .006), GLOW, 0) for i in range(4)]; [m.cyl((-2.40, q_, .59), (-2.40, q_ + .06, .59), .016, BRIGHT, n=8) for q_ in (.26, .52)]; m.tube([(-1.99, .50, .60), (-1.99, .50, .64), (-1.99, .40, .64), (-1.99, .40, .60)], .010, BRIGHT, 6, 1); gauge(m, (-1.92, 1.62, .582), .06); gauge(m, (-2.10, 1.62, .582), .06); m.cyl((-2.56, .55, .1), (-2.80, .55, .1), .13, IRON, n=18); motor(m, (-2.70, .55, -.28), .09, .26, 'z')
    # sawdust hopper in front, with a screw up into the house
    X, Z = -2.16, 1.30; funnel(m, (X, .52, Z), (.92, .80), (.34, .30), .44, WHITEP); [m.box((X + a * .40, .46, Z + b * .34), (.05, .92, .05), TEAL, .004, 1) for a in (-1, 1) for b in (-1, 1)]; m.cyl((X, .47, Z + .16), (X, 1.42, .52), .085, ZINC, n=16); m.box((X, .47, Z), (.36, .14, .36), TEAL, .01, 1); motor(m, (X, .40, Z + .34), .085, .26, 'z')
    p = M.part('dust', (X, .52, Z)); lay, col, rep = SAWD; n = 14; R_ = (0, .35, .7, 1.0)          # from 1 by 1 metre; the game scales it to the level
    def g(i, j): a = (i + .5) / n * 2 * PI; k = R_[j] * .5 / max(abs(math.cos(a)), abs(math.sin(a))); return (math.cos(a) * k, .10 * (1 - R_[j] ** 1.6) + .012 * math.sin(i * 2.4 + j * 1.9) * (0 < j < 3), math.sin(a) * k)
    for i in range(n):
        for j in range(3):
            k = [g(i, j), g(i + 1, j), g(i + 1, j + 1), g(i, j + 1)]
            for t in ((0, 1, 2), (0, 2, 3)) if j else ((0, 2, 3),):
                for e in t: v = V((k[e][0] * .5, 1, k[e][2] * .5)).normalized(); p.P.append(k[e]); p.N.append(tuple(v)); p.U.append((k[e][0] * .6, k[e][2] * .6)); p.C.append(col); p.L.append(lay)
    # outlet house with the chimney
    m.box((2.42, 1.10, 0), (.70, 1.60, 1.14), TEAL, .025, 2); m.box((2.42, .15, 0), (.60, .30, .60), DTEAL, .012, 1); m.lathe([(r + .02, 2.02), (r + .10, 2.02), (r + .10, 2.10), (r + .02, 2.10)], IRON, (0, y, 0), 34, 'x'); m.lathe([(.22, 1.86), (.15, 2.05), (.15, 6.00), (.17, 6.0), (.17, 6.06), (.12, 6.06)], ZINC, (2.42, 0, -.18), 22, 'y'); [m.lathe([(.15, q_ - .02), (.18, q_ - .016), (.18, q_ + .016), (.15, q_ + .02)], IRON, (2.42, 0, -.18), 22, 'y') for q_ in (2.6, 3.8)]; m.lathe([(0, 6.34), (.26, 6.22), (.26, 6.20), (0, 6.22)][::-1], ZINC, (2.42, 0, -.18), 20, 'y'); [m.cyl((2.42 + c * .15, 6.0, -.18 + s * .15), (2.42 + c * .15, 6.24, -.18 + s * .15), .008, IRON, n=4) for c, s in (cs(i * 2.09) for i in range(3))]
    m.box((2.42, 1.30, .575), (.40, .50, .02), DTEAL, .01, 1); bolts(m, [(2.42 + a * .16, 1.30 + b * .20, .585) for a in (-1, 1) for b in (-1, 1)], (0, 0, 1), .014); plaque(m, (2.42, .86, .575), .24, .10)
    # screw that lifts the dry meal to the pellet mill, x = 4.35
    a, b = V((2.62, .36, 0)), V((4.12, 2.62, 0)); e = (b - a).normalized(); m.cyl(tuple(a), tuple(b), .10, ZINC, n=18); [m.cyl(tuple(a + e * q_), tuple(a + e * (q_ + .035)), .130, IRON, n=18) for q_ in (.35, 1.35, 2.40)]; motor(m, tuple(b + e * .20), .10, .28, 'x'); m.cyl((4.35, 2.52, 0), (4.35, 2.20, 0), .085, ZINC, n=16); m.box((4.22, 2.55, 0), (.40, .22, .24), TEAL, .012, 1); [m.box((3.45, .80, s * .15), (.05, 1.60, .05), TEAL, 0) for s in (-1, 1)]; return M

# ---------------------------------------------------------------- 4. pellet mill: rollers press the meal through a ring die
def press():
    M = Machine(); m = M.part('body'); m.box((0, .05, 0), (1.10, .10, 1.20), DTEAL, .015, 1); m.box((0, .28, 0), (.92, .38, .96), TEAL, .04, 2, taper=(.90, .9)); m.lathe([(.43, .46), (.43, .52), (.38, .54), (.38, .78), (.47, .80), (.47, .86)], TEAL, (0, 0, 0), 32, 'y'); m.lathe([(.47, .86), (.50, .88), (.50, 1.32), (.47, 1.36), (.40, 1.42), (.26, 1.50), (.22, 1.52), (.22, 1.60)], WHITEP, (0, 0, 0), 36, 'y'); m.lathe([(.50, 1.05), (.515, 1.055), (.515, 1.13), (.50, 1.135)], TEAL, (0, 0, 0), 36, 'y')
    ring_bolts(m, (0, .86, 0), .485, 14, 'y', .014); ring_bolts(m, (0, .535, 0), .405, 12, 'y', .014); m.lathe([(.22, 1.60), (.27, 1.62), (.27, 1.68), (.20, 1.70), (.20, 1.98), (.12, 2.20)], TEAL, (0, 0, 0), 28, 'y')
    m.box((0, 1.12, .49), (.44, .40, .07), WHITEP, .02, 2); m.box((0, 1.12, .528), (.26, .22, .012), GLS, .006, 1); [m.cyl((s * .19, 1.12 + q * .15, .52), (s * .19, 1.12 + q * .15, .56), .020, BRIGHT, n=8) for s in (-1, 1) for q in (-1, 1)]; m.tube([(.14, 1.22, .53), (.14, 1.22, .58), (.14, 1.05, .58), (.14, 1.05, .53)], .010, BRIGHT, 6, 1)
    motor(m, (0, .46, -.98), .30, .84, 'z'); m.box((0, .10, -.98), (.70, .20, .80), DTEAL, .015, 1); k = M.part('feed', (0, 1.84, .20)); k.merge(sprocket(.115, 16, .025, REDP), T((0, 0, .06))); k.cyl((0, 0, -.02), (0, 0, .10), .025, BRIGHT, n=8); motor(m, (.33, 1.84, .02), .085, .26, 'z'); m.box((.28, 1.70, 0), (.30, .04, .22), TEAL, .006, 1)
    m.box((.56, .82, 0), (.34, .24, .34), TEAL, .012, 1, (0, 0, -.65)); m.box((.72, .70, 0), (.12, .02, .28), ZINC, 0, 1, (0, 0, -.65)); gauge(m, (-.22, 1.30, .46), .05, (-.35, 0, .94)); m.tube([(-.40, .40, .30), (-.52, .60, .32), (-.50, .95, .20), (-.46, 1.2, .16)], .018, COPPER, 8, 4); panel(m, (-.24, .30, .475), .22, .24); plaque(m, (.16, .30, .465), .24, .1); return M
def belt2(): M = Machine(); incline(M, .60, .46, 1.92, 2.44, .34, 1); return M          # x = 0 in the middle of the pellet mill
# ---------------------------------------------------------------- 5. cooler: a box on legs that blows cold air through the pellets
def cooler():
    M = Machine(); m = M.part('body'); h = 1.18; w = .46
    for a in (-1, 1):
        for b in (-1, 1): m.box((a * w, h / 2, b * w), (.09, h, .09), TEAL, .008, 1); m.box((a * w, .015, b * w), (.20, .03, .20), TEAL, .004, 1); bolts(m, [(a * w + .06, .03, b * w + .06), (a * w - .06, .03, b * w - .06)], (0, 1, 0), .013)
    for s in (-1, 1): [m.box((0, y, s * w), (2 * w, .07, .06), TEAL, .006, 1) for y in (h, )]; [m.box((s * w, y, 0), (.06, .07, 2 * w), TEAL, .006, 1) for y in (h, .42)]; m.box((0, .80, s * w), (1.12, .035, .03), TEAL, 0, 1, (0, 0, .68 * s))
    Y0, Y1 = h + .04, 2.16
    for s in (-1, 1): m.box((s * (w + .02), (Y0 + Y1) / 2, 0), (.03, Y1 - Y0, 1.0), WHITEP, .008, 1); [m.box((s * (w + .038), (Y0 + Y1) / 2 + q, 0), (.012, .035, .9), WHITEP, 0) for q in (-.3, 0, .3)]
    m.box((0, (Y0 + Y1) / 2, -w - .02), (1.0, Y1 - Y0, .03), WHITEP, .008, 1); f = w + .02          # the front has a window where the pellets show
    m.box((0, Y1 - .11, f), (1.0, .22, .03), WHITEP, .008, 1); m.box((0, Y0 + .10, f), (1.0, .20, .03), WHITEP, .008, 1); [m.box((s * .38, (Y0 + Y1) / 2, f), (.24, Y1 - Y0 - .4, .03), WHITEP, 0) for s in (-1, 1)]; [m.box((0, y, f + .02), (.60, .035, .02), TEAL, .003, 1) for y in (Y0 + .20, Y1 - .22)]; [m.box((s * .28, (Y0 + Y1) / 2, f + .02), (.035, Y1 - Y0 - .4, .02), TEAL, .003, 1) for s in (-1, 1)]; m.box((0, (Y0 + Y1) / 2, .20), (.62, Y1 - Y0 - .3, .012), SOOT, 0)
    m.box((0, Y1 + .02, 0), (1.06, .05, 1.06), TEAL, .010, 1); funnel(m, (-.10, Y1 + .04, 0), (.60, .52), (.40, .40), .20, WHITEP); m.cyl((.30, Y1 + .04, -.24), (.30, Y1 + .22, -.24), .16, TEAL, n=22); k = M.part('fan', (.30, Y1 + .20, -.24)); k.cyl((0, 0, 0), (0, .05, 0), .035, IRON, n=10); [k.box((math.cos(a) * .08, .025, math.sin(a) * .08), (.12, .008, .045), BRIGHT, 0, 1, (.45, -a, 0)) for a in np.arange(4) * PI / 2]
    q = [(-w, h), (-.16, .84), (.16, .84), (w, h)]; o = Mesh(); funnel(o, (0, .80, 0), (.90, .90), (.30, .30), h - .80, WHITEP); m.merge(o); m.box((0, .77, 0), (.32, .08, .32), TEAL, .008, 1); motor(m, (0, .74, -.32), .075, .24, 'z')
    l = M.part('level', (0, Y0 + .2, .24)); l.box((0, .5, 0), (.56, 1.0, .02), PELL, 0); panel(m, (-.42, .62, w + .06), .20, .26); return M
def belt3(): M = Machine(); incline(M, -.12, .44, 1.06, 2.34, .30, 1); return M          # x = 0 in the middle of the cooler
# ---------------------------------------------------------------- 6. packing machine: weighs, fills and sews the bags; then the lifter puts them on a pallet
def packer():
    M = Machine(); m = M.part('body'); m.box((0, .03, -.42), (.70, .06, .50), DTEAL, .008, 1); [m.box((s * .24, 1.25, -.42), (.10, 2.40, .10), BLUEP, .008, 1) for s in (-1, 1)]; [m.box((0, y, -.42), (.48, .10, .08), BLUEP, .006, 1) for y in (.35, 1.15, 2.40)]
    funnel(m, (0, 1.95, 0), (.66, .60), (.30, .30), .42, WHITEP); m.box((0, 1.74, -.02), (.50, .42, .50), WHITEP, .02, 1); m.box((0, 1.74, .24), (.34, .26, .02), BLUEP, .006, 1); m.box((0, 1.78, -.28), (.40, .10, .30), BLUEP, .006, 1); funnel(m, (0, 1.32, 0), (.40, .40), (.24, .20), .22, ZINC); m.box((0, 1.28, 0), (.30, .07, .22), IRON, .01, 1); [m.cyl((s * .17, 1.27, .0), (s * .27, 1.27, .0), .035, BLUEP, n=12) for s in (-1, 1)]
    panel(m, (.36, 1.45, .10), .24, .34); m.cyl((.36, 1.45, .05), (.26, 1.5, -.36), .018, BLUEP, n=8)
    # belt for the bags, x from -.45 to 1.50
    x0, x1, y = -.45, 1.50, .42; m.box(((x0 + x1) / 2, y - .01, 0), (x1 - x0, .018, .40), BELT, 0); [(m.box(((x0 + x1) / 2, y - .035, s * .222), (x1 - x0 + .1, .13, .02), BLUEP, .004, 1), [foot(m, x, s * .21, y - .08, c=BLUEP, w=.06) for x in (x0 + .15, x1 - .15)]) for s in (-1, 1)]; [m.cyl((x, y - .06, -.24), (x, y - .06, .24), .05, BRIGHT, n=14) for x in (x0, x1)]; slats(M, 'slats', x0, x1 - .2, y, .36); motor(m, (1.30, .28, -.36), .08, .24, 'z')
    [m.box((.20 + .62, y + .34 + q * .22, s * .20), (1.25, .02, .02), BRIGHT, 0) for s in (-1, ) for q in (0, 1)]
    # sewing head
    m.cyl((.62, .03, -.36), (.62, 1.62, -.36), .035, BRIGHT, n=12); m.box((.62, .02, -.36), (.30, .04, .30), BLUEP, .006, 1); m.box((.62, 1.38, -.20), (.20, .16, .34), WHITEP, .02, 1); m.box((.62, 1.36, .02), (.14, .24, .10), WHITEP, .02, 1); m.cyl((.62, 1.48, -.24), (.62, 1.64, -.24), .05, CREAM, r1=.03, n=12); k = M.part('needle', (.62, 1.20, .02)); k.cyl((0, .10, 0), (0, -.02, 0), .007, BRIGHT, n=5); return M
def lifter():          # x = 0, z = 0 in the middle of the pallet
    M = Machine(); m = M.part('body'); X0, X1, Zz, H = -1.10, 1.10, 1.42, 2.62
    for x in (X0, X1): [post(m, x, s * Zz, H, .12, BLUEP) for s in (-1, 1)]; beam_z(m, -Zz - .1, Zz + .1, H + .05, x, .13, .11, BLUEP); [m.box((x, H - .16, s * (Zz - .17)), (.05, .05, .44), BLUEP, 0, 1, (s * .78, 0, 0)) for s in (-1, 1)]
    beam_x(m, X0, X1, H + .05, -Zz, .12, .10, BLUEP); b = M.part('bridge', (0, H + .16, 0)); beam_x(b, X0 - .08, X1 + .08, .04, 0, .12, .10, YEL); [b.box((x, 0, 0), (.10, .12, .30), IRON, .01, 1) for x in (X0, X1)]
    t = M.part('trolley', (0, H + .10, 0)); t.box((0, .02, 0), (.26, .12, .24), YEL, .012, 1); motor(t, (0, .02, .20), .07, .20, 'z', BLUEP); r = M.part('rope', (0, 0, 0)); r.cyl((0, 0, 0), (0, 1, 0), .022, BRIGHT, n=8)
    c = M.part('cup', (0, 0, 0)); c.box((0, .08, 0), (.44, .05, .24), YEL, .01, 1); c.cyl((0, .08, 0), (0, .18, 0), .04, IRON, n=10); [(c.cyl((x, .06, z), (x, .02, z), .02, BRIGHT, n=6), c.cyl((x, .025, z), (x, .0, z), .035, TYRE, n=12, r1=.05)) for x in (-.17, .17) for z in (-.08, .08)]; return M
def cabinet():
    M = Machine(); m = M.part('body'); m.box((0, .06, 0), (.62, .12, .40), DTEAL, .01, 1); m.box((0, .78, 0), (.56, 1.32, .34), WHITEP, .02, 2); m.box((0, .62, .175), (.46, .74, .012), WHITEP, .006, 1); m.cyl((.18, .62, .18), (.18, .62, .20), .02, IRON, n=10); m.box((0, 1.20, .175), (.42, .26, .012), IRON, .006, 1); m.box((-.06, 1.23, .183), (.24, .14, .004), SCREEN, 0); [m.cyl((x, 1.11, .18), (x, 1.11, .20), .016, k, n=10) for x, k in ((-.15, GLOWG), (-.08, YEL), (-.01, RED))]; m.cyl((0, 1.44, 0), (0, 1.50, 0), .05, IRON, n=14)
    l = M.part('light', (0, 1.55, 0)); l.lathe([(.045, -.05), (.05, -.04), (.05, .03), (.03, .055), (0, .06)], RED, (0, 0, 0), 14, 'y'); k = M.part('knob', (.14, 1.18, .19)); k.cyl((0, 0, 0), (0, 0, .025), .045, REDP, n=16); k.box((0, 0, .035), (.02, .085, .02), REDP, .004, 1); return M
def bin():          # crate for the bark beside the debarker of the sawmill, x = 0, z = 0 in its middle
    M = Machine(); m = M.part('body'); w, d = 1.02, .74
    for i in range(3):
        y = .13 + i * .165
        for s in (-1, 1): m.box((0, y, s * d / 2), (w, .15, .028), DECK, .004, 1); m.box((s * w / 2, y, 0), (.028, .15, d), DECK, .004, 1)
    for a in (-1, 1):
        for b in (-1, 1): m.box((a * (w / 2 - .035), .28, b * (d / 2 - .035)), (.06, .56, .06), WOODB, .006, 1)
    m.box((0, .06, 0), (w, .02, d), DECK, 0); k = M.part('bark', (0, .08, 0)); R = np.random.RandomState(4); lay, col, rep = BARKM
    for i in range(16 if kit.FAR else 46): x, z = R.uniform(-.40, .40), R.uniform(-.27, .27); k.box((x, .07 * (1 - (x / .5) ** 2) * (1 - (z / .36) ** 2) + R.uniform(-.01, .02), z), (R.uniform(.10, .26), .014, R.uniform(.05, .11)), (lay, tuple(c * R.uniform(.7, 1.15) for c in col), rep), 0, 1, (R.uniform(-.35, .35), R.uniform(0, 3), R.uniform(-.3, .3)))
    k.box((0, -.012, 0), (w - .06, .02, d - .06), BARKM, 0); return M
MACHINES = {k.__name__: k for k in (infeed, chipper, belt1, hammer, dryer, press, belt2, cooler, belt3, packer, lifter, cabinet, bin)}
if __name__ == '__main__':
    out = b''; info = {}
    for far in (False, True):          # the names of the shapes for a distance end in ~
        kit.FAR = far; total = 0
        for name, f in MACHINES.items():
            M = f(); n = 0
            for k, m in M.items():
                if not m.P: continue
                others = []
                if k == 'body' and len(M) > 1: q = Mesh(); [q.merge(o, T(M.pivot[j])) for j, o in M.items() if j not in (k, 'rope', 'cup') and o.P]; others = [q] if q.P else []
                v, i, nv, ni = pack(k, m, shade(m, others, 16, .8)); info[f'{name}.{k}' + '~' * far] = [len(out), nv, ni, *[round(float(q), 4) for q in M.pivot[k]]]; out += v + i + b'\0' * (-(len(v) + len(i)) % 4); n += ni // 3
            total += n; print(f'{name:10} {n:6} triangles')
        print('far' if far else 'near', total, 'triangles')
    o = os.path.join(HERE, '../../web/assets/'); open(o + 'pellet.bin', 'wb').write(out); json.dump(info, open(o + 'pellet.json', 'w')); print(len(out) // 1024, 'kB')
