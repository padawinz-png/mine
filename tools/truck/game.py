"""The truck of the game: number 3 from models.py, cut into the parts that move, with less fine detail.  python game.py
Writes web/assets/truck.bin and truck.json. For each part: corners of 20 bytes (position int16 / 4000, uv int16 / 512, normal int8 x3, material, colour x3 as square roots, openness, 2 spare), then the triangles as uint16.
The parts of the crane lie in the frames that truck.js turns: column at the turntable, boom at the shoulder, arm at the elbow, tele1 and tele2 along the arm."""
import kit, os, json; kit.LOW = True
import models
from parts import *
R, BASE, SH, COL, A, B = .53, 1.23, 3.45, 1.55, 3.3, 2.45; H = SH - BASE - .33; Y, D = mat(PAINT, hexc('e0a106')), BLACK
parts = {}; new = lambda k: parts.setdefault(k, Mesh())

def axles(m, ax, r, track, rim, hub, chunky=0):
    """only the axles; the wheels turn and are parts of their own"""
    for x, k in ax:
        off = track - (.16 if k == 'steer' else .335); m.cyl((x, r, -off), (x, r, off), .075, FRAME, n=12)
        if k == 'drive': m.ball((x, r, 0), .22, FRAME, (1, 1, .8)); m.cyl((x, r, 0), (x + .34, r + .05, 0), .10, FRAME, r1=.07, n=12)
def fixed(m, *a, **k):
    """the crane's foot, and the housing the legs slide out of"""
    m.box((COL, BASE + .05, 0), (.62, .30, 1.0), Y, .025); m.box((COL, BASE - .08, 0), (.78, .10, .92), DARK); m.lathe([(.40, 0), (.40, .05), (.36, .07), (.36, .13), (0, .13)], GREYST, (COL, BASE + .20, 0), 36, 'y')
    for i in range(12): c, q = cs(i / 12 * 2 * math.pi); m.cyl((COL + c * .375, BASE + .25, q * .375), (COL + c * .375, BASE + .285, q * .375), .015, CHR, n=6)
    for s in (-1, 1): m.box((COL - .52, BASE + .02, s * .56), (.17, .17, 1.05), Y, .015)
    m.box((COL + .02, BASE + .10, .72), (.42, .34, .30), DARK, .02)
    for i in range(6): m.cyl((COL - .12 + i * .055, BASE + .27, .74), (COL - .11 + i * .055, BASE + .41, .77), .009, CHR, n=8); m.ball((COL - .11 + i * .055, BASE + .42, .775), .018, RED if i % 2 else BLACK)
    return (0, 0, 0)
models.crane, models.set_wheels = fixed, axles; body, _ = models.three(); parts['body'] = body
b = new('beacon')
for z in (-.8, .8): b.cyl((2.46, 3.21, z), (2.46, 3.26, z), .075, BLACK, n=18); b.lathe([(.066, .05), (.066, .13), (.055, .16), (0, .168)], AMBER, (2.46, 3.21, z), 20, 'y', 60)

_tyre = tyre
import parts as P_
for k in ('steer', 'drive'):
    seen = []
    def light_tyre(m, z, w, R, r0, lugs=34, chunky=0): seen.append(z); _tyre(m, z, w, R, r0, 0 if k == 'drive' and len(seen) == 1 else 26, chunky)        # no tread on the hidden inner tyre
    P_.tyre = light_tyre; parts['wheel_' + k] = wheel(R, k, CHR, CHR)

def leg(s):
    x, z = COL - .52, s * 1.08; m = new('leg' + 'LR'[s > 0]); m.box((x, BASE + .02, s * .72), (.145, .145, .75), GREYST, .01); m.box((x, BASE - .05, z), (.172, .80, .172), Y, .02)
    for q in range(4): m.box((x, BASE - .30 + q * .12, z + s * .089), (.172, .05, .004), Y if q % 2 else BLACK, 0)
    m.tube([(x + .10, BASE + .12, s * .60), (x + .12, BASE + .36, s * .76), (x + .06, BASE + .44, z - s * .1), (x, BASE + .34, z)], .014, TYRE, 6)
    f = new('foot' + 'LR'[s > 0]); f.cyl((x, .06, z), (x, 1.05, z), .048, CHR, n=16); f.lathe([(0, .09), (.06, .09), (.08, .05), (.19, .035), (.20, .0), (0, 0)][::-1], GREYST, (x, .02, z), 24, 'y')
leg(-1); leg(1)

c = new('column'); c.prism(rounded([(-.24, 0), (.24, 0), (.20, .45), (.17, H - .35), (.22, H - .16), (.24, H + .02), (.14, H + .17), (-.14, H + .17), (-.28, H - .05), (-.24, H - .4), (-.19, .5)], .05, 3), -.17, .17, Y, .018, 3)
for s in (-1, 1): c.prism(rounded([(-.24, H - .42), (.20, H - .42), (.27, H - .04), (.16, H + .19), (-.12, H + .19), (-.30, H - .06)], .06, 3), s * .185 - .02, s * .185 + .02, Y, .008, 2); c.cyl((0, H, s * .15), (0, H, s * .25), .10, GREYST, n=20); c.box((0, .16, s * .20), (.44, .30, .05), Y, .012)
c.cyl((-.02, 0, 0), (-.02, .12, 0), .30, Y, n=28); c.box((.24, .52, 0), (.16, .16, .30), Y, .015); c.box((.03, .95, .245), (.26, .42, .15), DARK, .015)
for i in range(3): z = -.09 + i * .09; c.tube([(-.24, .02, z), (-.50 - i * .03, .16, z * 1.7), (-.54 - i * .02, .62, z * 1.9), (-.36, 1.05, z * 1.5), (-.28, H - .35, z)], .026, TYRE, 9, 6)

b = new('boom'); boxarm(b, A, .44, .33, .25, Y)
for s in (-1, 1): b.prism(rounded([(A * .30, -.075), (A * .66, -.075), (A * .70, .075), (A * .34, .075)], .015, 2), s * .1265 - .003, s * .1265 + .003, BLACK, .001, 1); b.box((A * .42, -.25, s * .10), (.26, .20, .035), Y); b.box((A * .45, -.20, s * .10), (.22, .16, .035), Y)
b.box((A - .55, -.20, 0), (.24, .16, .16), Y, .015)
for z in (.05, -.05): b.tube([(-.10, .30, z), (.3, .34, z + .01), (A * .5, .30, z + .01), (A - .3, .25, z + .01)], .016, TYRE, 8)
for q in (.35, .55, .8): b.box((A * q, .28, .015), (.05, .06, .16), DARK)
a = new('arm'); boxarm(a, B, .33, .25, .21, Y); a.box((.45, .24, 0), (.18, .16, .12), Y, .015); a.cyl((.42, .25, 0), (2.34, .20, 0), .045, BLACK, n=16); a.cyl((2.28, .20, 0), (2.36, .20, 0), .054, BLACK, n=16); a.box((.50, -.14, 0), (.24, .12, .13), Y)
for i, z in enumerate((-.10, -.035, .035, .10)): a.tube([(-.16, .08 + .02 * i, z), (-.13, .23 + i * .02, z), (.12, .27 + i * .02, z), (.42, .24, z * .8)], .017, TYRE, 8, 6)
t = new('tele1'); t.box((B * .5, -.01, 0), (B - .02, .185, .155), Y); t.box((B - .03, -.01, 0), (.07, .235, .205), Y); t.box((B - .02, .15, 0), (.07, .16, .07), Y); t.cyl((B - 1.52, .20, 0), (B, .20, 0), .024, CHR, n=14)
t = new('tele2'); t.box((B * .5, -.01, 0), (B - .02, .14, .115), GREYST); t.box((B - .03, -.01, 0), (.07, .19, .165), Y); t.cyl((B, 0, -.09), (B, 0, .09), .05, GREYST, n=16); t.box((B - .05, 0, 0), (.18, .13, .10), Y, .02)
for s in (-1, 1): t.tube([(B - .5, .10, s * .07), (B - .1, .20, s * .09), (B + .16, .02, s * .08), (B + .13, -.22, s * .05)], .014, TYRE, 7)
for k, r, l, zz in (('ram1', .062, .95, (-.10, .10)), ('ram2', .055, .95, (0,))):         # along +x from the pin; the rod is one metre long and gets stretched
    q = new(k); d = new(k + 'rod')
    for z in zz: q.cyl((0, 0, z), (l, 0, z), r, BLACK, n=16); q.cyl((l - .05, 0, z), (l + .03, 0, z), r * 1.16, BLACK, n=16); q.cyl((0, 0, z - r * 1.25), (0, 0, z + r * 1.25), r * 1.1, GREYST, n=14); d.cyl((0, 0, z), (1, 0, z), r * .55, CHR, n=16)

g = new('grab'); g.cyl((0, .02, 0), (0, -.10, 0), .035, GREYST, n=12); g.box((0, -.02, 0), (.09, .12, .15), BLACK, .015); g.lathe([(0, 0), (.10, 0), (.125, -.02), (.125, -.17), (.10, -.19), (.15, -.20), (.15, -.235), (0, -.235)][::-1], BLACK, (0, -.10, 0), 26, 'y'); g.box((0, -.40, 0), (.44, .15, .30), BLACK, .03); ram(g, (0, -.50, -.20), (0, -.50, .20), .038, .6, BLACK)
for s in (-1, 1):
    g.cyl((-.24, -.42, s * .16), (.24, -.42, s * .16), .042, GREYST, n=16); g.tube([(.12, -.14, s * .06), (.22, -.24, s * .10), (.20, -.36, s * .10)], .013, TYRE, 7)
    q = Mesh(); curl(q, s, BLACK, GREYST); new('claw' + 'LR'[s > 0]).merge(q, Matrix.Translation((0, .42, 0)))

def pack(k, m, ao):
    p, n, u, c, L = (np.array(v) for v in (m.P, m.N, m.U, m.C, m.L))
    w = np.sin(p[:, 0] * 7.1 + 1.3) * np.sin(p[:, 1] * 9.3) * np.sin(p[:, 2] * 8.7 + .6); low = np.clip(.62 - p[:, 1] * .52 + .18 * w, 0, .55) * .32 if k == 'body' or 'foot' in k else np.full(len(p), .10 if 'wheel' in k else 0); low = low * np.where(np.isin(L, [LAMP, GLASS, CHROME]), .3, 1)
    c = c * (1 - low[:, None]) + np.array((.115, .088, .060)) * low[:, None] * np.where(L == TREAD, 4, 1)[:, None]
    a = np.zeros(len(p), dtype=[('p', '<i2', 3), ('u', '<i2', 2), ('n', 'i1', 3), ('l', 'u1'), ('c', 'u1', 3), ('a', 'u1'), ('_', '<u2')]); a['p'] = np.round(p * 4000); a['u'] = np.round(u * 512).clip(-32768, 32767); a['n'] = np.round(n * 127); a['l'] = L; a['c'] = np.round(np.sqrt(np.clip(c, 0, 1)) * 255); a['a'] = np.round(np.clip(ao, 0, 1) * 63) * 4
    raw = np.frombuffer(a.tobytes(), dtype='V20'); q, i = np.unique(raw, return_inverse=True); i = i.reshape(-1, 3); i = i[(i[:, 0] != i[:, 1]) & (i[:, 1] != i[:, 2]) & (i[:, 0] != i[:, 2])]; assert len(q) < 65536, k
    return q.tobytes(), i.astype('<u2').tobytes(), len(q), i.size
if __name__ == '__main__':
    W = Mesh()
    for x, k in ((5.12, 'steer'), (-2.15, 'drive'), (-3.58, 'drive')):
        for s in (1, -1): W.merge(parts['wheel_' + k], Matrix.Translation((x, R, 1.20 - (.16 if k == 'steer' else .335))), mirror=s < 0)
    out = b''; info = {}; T = 0
    for k, m in parts.items():
        v, i, nv, ni = pack(k, m, shade(m, [W] if k == 'body' else [])); info[k] = [len(out), nv, ni]; out += v + i + b'\0' * (-(len(v) + len(i)) % 4); n = {'wheel_steer': 2, 'wheel_drive': 4}.get(k, 1); T += ni // 3 * n; print(f'{k:12} {ni // 3:6} triangles {nv:6} corners')
    o = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../web/assets/'); open(o + 'truck.bin', 'wb').write(out); json.dump(info, open(o + 'truck.json', 'w')); print('all wheels included:', T, 'triangles,', len(out) // 1024, 'kB')
