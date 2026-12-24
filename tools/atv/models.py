"""The ATV and its log wagon, made with the modelling kit of the truck.  python models.py
x = forward, y = up, z = to the right. ATV: x = 0 at the rear axle. Wagon: x = 0 in the middle between its two axles, the eye of the drawbar is at (EYE, HITCH).
Writes web/assets/atv.bin and atv.json, in the same way as tools/pellet/machines.py. The sizes here are used in web/src/atv.js."""
import sys, os, json, importlib.util
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '../truck'))
S_ = importlib.util.spec_from_file_location('mill_machines', os.path.join(HERE, '../mill/machines.py')); mm = importlib.util.module_from_spec(S_); S_.loader.exec_module(mm)
globals().update({k: v for k, v in vars(mm).items() if not k.startswith('__')})
from parts import tyre, fender
BODY = mat(PAINT, hexc('9c2418')); DBODY = mat(PAINT, hexc('6e1a12')); FRM = mat(PLASTIC, (.030, .031, .034)); SEAT = mat(11, (.16, .15, .15), 3); ALUM = mat(CHROME, (.55, .57, .59)); GRIP = mat(RUBBER, (.022, .022, .023)); WAG = mat(PAINT, hexc('2f5a41')); STAKE = mat(PAINT, hexc('d99a1e')); PLNK = mat(9, (.95, .90, .82), 1.0)
R, WB, HITCH, EYE, WR, BED = .30, 1.24, .42, 2.35, .24, .58          # wheel radius, wheelbase, height and distance of the coupling, wagon wheel radius, height of the bunks

def tyred(r, w, lugs, rim):
    """a low wide wheel with big lugs; the outside faces +z"""
    m = Mesh(); r0 = r * .52; tyre(m, -w / 2, w, r - .012, r0, lugs, 1); z = w / 2
    m.lathe([(r0, z - .03), (r0 + .008, z - .018), (r0 - .012, z - .012), (r0 - .022, z - .05), (r0 * .62, z - .062), (r0 * .52, z - .030), (r0 * .26, z - .022), (r0 * .22, z + .006), (0, z + .008)], rim, n=26, smooth=32); m.lathe([(0, -z + .04), (r0, -z + .03)], FRM, n=20)
    if not kit.FAR:
        for i in range(4): c, k = cs(i / 4 * 2 * PI + .4); m.cyl((c * r0 * .40, k * r0 * .40, z - .03), (c * r0 * .40, k * r0 * .40, z - .010), .010, BRIGHT, n=6, bev=0)
        for i in range(8): c, k = cs(i / 8 * 2 * PI); m.cyl((c * r0 * .80, k * r0 * .80, z - .058), (c * r0 * .80, k * r0 * .80, z - .048), .014, SOOT, n=8, bev=0)
    return m
def atv():
    M = Machine(); m = M.part('body'); F = WB
    # frame, belly plate, engine and gearbox
    for s in (-1, 1): m.tube([(-.42, .56, s * .13), (-.10, .42, s * .15), (.25, .30, s * .16), (.95, .30, s * .16), (1.35, .40, s * .14), (1.46, .62, s * .13)], .020, FRM, 8, 4)
    m.box((.55, .265, 0), (1.15, .02, .36), PLATE, .004, 1); m.box((.50, .42, 0), (.46, .28, .28), DARK, .03, 2); m.cyl((.62, .52, 0), (.70, .68, 0), .10, ALUM, n=16)
    if not kit.FAR: [m.cyl((.63 + i * .015, .54 + i * .03, 0), (.632 + i * .015, .544 + i * .03, 0), .118, ALUM, n=16) for i in range(5)]
    m.cyl((.42, .42, .13), (.42, .42, .18), .11, ALUM, n=18); m.cyl((.42, .42, .18), (.42, .42, .19), .06, FRM, n=14)
    for x, y in ((0, R), (F, R)): m.cyl((x, y, -.42), (x, y, .42), .022, FRM, n=8); m.ball((x, y, 0), .085, FRM, (1, 1, .9))
    for s in (-1, 1):          # swing arms and springs
        for x, h in ((F, .74), (0, .66)):
            m.box((x - .04, .34, s * .27), (.05, .03, .26), FRM, .004, 1, (0, 0, 0)); a, b = V((x - .04, .34, s * .32)), V((x - .10, h, s * .20)); m.cyl(tuple(a), tuple(b), .018, BRIGHT, n=8)
            if not kit.FAR: [m.cyl(tuple(a.lerp(b, .25 + i * .09)), tuple(a.lerp(b, .28 + i * .09)), .036, STAKE, n=10) for i in range(7)]
        # mudguards, with a flat top edge, and footrests between them
        for x, a0, a1 in ((F, 6, 165), (0, 18, 176)): fender(m, x, R, *(s * q for q in ((.24, .62) if s > 0 else (.62, .24))), BODY, a0, a1, .115, .020, .024)
        m.box((.62, .335, s * .40), (.52, .022, .27), PLATE, .004, 1); m.tube([(.33, .35, s * .52), (.62, .33, s * .55), (.90, .35, s * .52)], .014, FRM, 6, 3); m.box((.86, .43, s * .40), (.02, .20, .26), FRM, .004, 1, (0, 0, .35)); m.box((.40, .43, s * .40), (.02, .20, .24), FRM, .004, 1, (0, 0, -.35))
        # side panels, tail lights, headlights, winch bumper
        m.prism(rounded([(-.36, .68), (.30, .60), (.62, .56), (.60, .74), (.20, .76), (-.30, .78)], .04), s * .165, s * .195, BODY, .008, 1); m.box((-.47, .70, s * .24), (.03, .05, .12), RED, .008, 1)
        m.box((1.425, .735, s * .185), (.09, .11, .15), FRM, .025, 2, (0, 0, .25)); m.box((1.468, .728, s * .185), (.012, .075, .115), WHITE, .006, 1, (0, 0, .25))
        m.tube([(1.30, .36, s * .14), (1.56, .38, s * .17), (1.62, .56, s * .19), (1.56, .72, s * .17), (1.46, .84, s * .15)], .016, FRM, 8, 4)
    for y, x in ((.40, 1.575), (.56, 1.62)): m.cyl((x, y, -.19), (x, y, .19), .015, FRM, n=8)
    m.cyl((1.52, .47, -.10), (1.52, .47, .10), .045, ALUM, n=14); m.box((1.52, .47, -.14), (.09, .11, .07), FRM, .01, 1); m.box((1.575, .47, 0), (.02, .06, .20), FRM, .004, 1)
    # nose and tank, seat, tail
    m.prism(rounded([(.56, .60), (.58, .80), (.72, .92), (1.00, .90), (1.36, .80), (1.44, .70), (1.38, .58), (1.0, .52)], [.03, .05, .09, .08, .06, .04, .05, .05]), -.175, .175, BODY, .035, 3); m.prism(rounded([(.70, .915), (.98, .905), (1.24, .845), (1.24, .85), (.98, .925), (.72, .935)], .008), -.075, .075, FRM, .004, 1); m.cyl((.74, .92, 0), (.735, .955, 0), .036, FRM, n=14)
    m.box((1.425, .66, 0), (.05, .12, .20), FRM, .012, 1, (0, 0, .2))
    if not kit.FAR: [m.box((1.452, .63 + i * .024, 0), (.012, .008, .17), ALUM, 0, 1) for i in range(4)]
    m.prism(rounded([(-.32, .72), (-.34, .80), (-.12, .835), (.16, .80), (.42, .81), (.60, .885), (.64, .80), (.60, .72)], [.02, .05, .08, .1, .1, .04, .03, .02]), -.155, .155, SEAT, .035, 3); m.prism(rounded([(-.44, .62), (-.46, .74), (-.30, .75), (.1, .70), (.1, .60)], .03), -.17, .17, BODY, .012, 1)
    # racks
    for x0, x1, y, w in ((1.00, 1.46, .955, .36), (-.60, -.24, .885, .34)):
        P = [(x0, y, -w), (x1, y, -w), (x1, y, w), (x0, y, w)]
        for a, b in zip(P, P[1:] + P[:1]): m.cyl(a, b, .012, FRM, n=8)
        for i in range(1, 6): z = -w + i * w / 3; m.cyl((x0, y, z), (x1, y, z), .008, FRM, n=6)
        for s in (-1, 1): m.cyl((x0 + .10, y, s * .20), (x0 + .12, y - .20, s * .17), .011, FRM, n=6); m.cyl((x1 - .06, y, s * .20), (x1 - .10, y - .20, s * .16), .011, FRM, n=6)
    # silencer, tow bar with its ball
    m.cyl((-.02, .50, .20), (-.44, .58, .21), .052, ALUM, n=16); m.cyl((-.44, .58, .21), (-.50, .59, .21), .022, FRM, n=10); m.tube([(.55, .40, .16), (.35, .34, .22), (.10, .44, .21), (-.02, .50, .20)], .018, ALUM, 8, 4)
    m.box((-.40, HITCH - .035, 0), (.34, .03, .07), FRM, .004, 1); m.cyl((-.55, HITCH - .03, 0), (-.55, HITCH, 0), .012, BRIGHT, n=8); m.ball((-.55, HITCH + .012, 0), .026, BRIGHT)
    # handlebars: turn round (.86, *, 0)
    b = M.part('bars', (.86, .90, 0)); y = .20; b.cyl((.06, -.08, 0), (-.02, y - .02, 0), .022, FRM, n=10); b.box((-.02, y - .01, 0), (.07, .05, .13), FRM, .012, 1)
    b.tube([(-.10, y, -.42), (-.06, y + .005, -.24), (.0, y + .015, -.12), (.0, y + .02, 0), (.0, y + .015, .12), (-.06, y + .005, .24), (-.10, y, .42)], .012, FRM, 8, 4)
    b.box((.0, y + .055, 0), (.10, .035, .19), FRM, .014, 2, (0, 0, .5)); b.cyl((-.012, y + .070, 0), (-.022, y + .088, 0), .046, SOOT, n=20); b.cyl((-.022, y + .088, 0), (-.0225, y + .0889, 0), .038, DIAL, n=20, bev=0)
    if not kit.FAR: n = V((-.485, .874, 0)); q = V((-.0232, y + .0905, 0)); b.cyl(tuple(q), tuple(q + V((.022, .0122, .016))), .0022, RED, n=4, bev=0)
    for s in (-1, 1):
        b.cyl((-.066, y + .004, s * .275), (-.102, y, s * .43), .0185, GRIP, n=12); b.cyl((-.102, y, s * .43), (-.103, y, s * .437), .023, GRIP, n=12); b.box((-.055, y + .006, s * .235), (.05, .045, .055), FRM, .008, 1); b.tube([(-.03, y, s * .245), (.0, y - .004, s * .29), (-.018, y - .008, s * .40)], .006, ALUM, 6, 3)
        b.tube([(.02, y - .02, s * .10), (.06, y - .10, s * .09), (.05, y - .22, s * .08)], .006, SOOT, 5, 3)
    M['wheelF'] = tyred(R, .20, 13, ALUM); M.pivot['wheelF'] = (F, R, .50); M['wheelR'] = tyred(R, .26, 13, ALUM); M.pivot['wheelR'] = (0, R, .47); return M
def wagon():
    M = Machine(); m = M.part('body'); top = BED
    m.box((-.10, top - .15, 0), (2.10, .11, .09), WAG, .008, 1); m.tube([(.90, top - .15, 0), (1.25, top - .155, 0), (1.65, HITCH + .01, 0), (EYE - .12, HITCH + .01, 0)], .036, WAG, 10, 4); m.box((EYE - .05, HITCH + .018, 0), (.17, .055, .07), FRM, .012, 1); m.box((EYE - .08, HITCH + .06, 0), (.10, .02, .03), BRIGHT, .003, 1)
    [m.tube([(1.75, HITCH + .02, s * .02), (1.95, HITCH + .01, s * .05), (2.2, HITCH, s * .045)], .006, BRIGHT, 5, 3) for s in (-1, 1)]; m.cyl((1.62, HITCH - .30, .07), (1.62, HITCH + .22, .07), .020, BRIGHT, n=10); m.cyl((1.62, HITCH - .31, .07), (1.62, HITCH - .29, .07), .05, FRM, n=12); m.cyl((1.62, HITCH + .22, .07), (1.62, HITCH + .22, .16), .008, FRM, n=6)
    # swinging beams with the four wheels
    m.box((0, .36, 0), (.09, .09, .98), WAG, .008, 1); m.box((0, .40, 0), (.16, .10, .14), WAG, .006, 1)
    for s in (-1, 1):
        m.prism(rounded([(-.36, .20), (-.36, .28), (-.08, .40), (.08, .40), (.36, .28), (.36, .20), (.24, .20), (0, .30), (-.24, .20)], .02), s * .395, s * .425, WAG, .006, 1); m.cyl((0, .36, s * .43), (0, .36, s * .45), .035, BRIGHT, n=12)
        for x in (-.30, .30): m.cyl((x, WR, s * .38), (x, WR, s * .50), .020, BRIGHT, n=8)
    # bunks with stakes
    for x in (-.86, .02, .86):
        m.box((x, top - .05, 0), (.10, .10, 1.24), WAG, .008, 1); m.box((x, top - .004, 0), (.06, .012, 1.08), FRM, 0)
        if x == .02: continue
        for s in (-1, 1): m.cyl((x, top - .10, s * .60), (x, top + .96, s * .60), .026, STAKE, n=12); m.cyl((x, top + .96, s * .60), (x, top + .975, s * .60), .030, FRM, n=12); m.box((x, top - .02, s * .60), (.10, .14, .08), WAG, .008, 1); m.box((x + .075, top + .08, s * .585), (.10, .20, .012), WAG, .003, 1, (0, 0, .5))
    # a frame at the front keeps the load off the rider
    for s in (-1, 1): m.box((1.26, top + .22, s * .50), (.045, .60, .045), WAG, .006, 1); m.box((1.06, top - .05, s * .50), (.44, .05, .045), WAG, .004, 1)
    for y in (.10, .30, .50): m.box((1.26, top + y, 0), (.035, .04, 1.0), WAG, .005, 1)
    if not kit.FAR: [m.cyl((1.26, top + .10, z), (1.26, top + .50, z), .006, FRM, n=5) for z in np.linspace(-.42, .42, 9)]
    m.box((-1.17, top - .12, 0), (.03, .11, 1.12), FRM, .006, 1)
    for s in (-1, 1): m.box((-1.19, top - .12, s * .46), (.02, .07, .13), RED, .006, 1); m.box((-1.19, top - .12, s * .32), (.02, .07, .07), AMBER, .006, 1)
    m.box((-1.19, top - .13, 0), (.012, .10, .26), DIAL, .003, 1)
    M['wheel'] = tyred(WR, .17, 11, DIAL); M.pivot['wheel'] = (.30, WR, .53); return M
MACHINES = {'atv': atv, 'wagon': wagon}
if __name__ == '__main__':
    out = b''; info = {}
    for far in (False, True):          # the names of the shapes for a distance end in ~
        kit.FAR = far
        for name, f in MACHINES.items():
            M = f(); n = 0
            for k, m in M.items():
                others = []
                if k == 'body': q = Mesh(); [q.merge(o, T(M.pivot[j])) for j, o in M.items() if j != k and o.P]; others = [q] if q.P else []
                v, i, nv, ni = pack(k, m, shade(m, others, 16, .5)); info[f'{name}.{k}' + '~' * far] = [len(out), nv, ni, *[round(float(q), 4) for q in M.pivot[k]]]; out += v + i + b'\0' * (-(len(v) + len(i)) % 4); n += ni // 3
            print(f'{name:10} {n:6} triangles')
    o = os.path.join(HERE, '../../web/assets/'); open(o + 'atv.bin', 'wb').write(out); json.dump(info, open(o + 'atv.json', 'w')); print(len(out) // 1024, 'kB')
