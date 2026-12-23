"""Paints the branches with leaves and needles that the trees are built from (web/assets/foliage.webp, 4 x 2 tiles of 512 px with transparency).
In every tile the branch starts at the middle of the bottom edge and grows up.  python tools/foliage.py   (needs numpy, scipy, pillow)"""
import numpy as np, os, math
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import distance_transform_edt
S, N = 2048, 512; rgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], float)
class Tile:
    def __init__(t, seed): t.r = np.random.default_rng(seed); t.items = []
    def line(t, z, P, w0, w1, col):
        """a twig that gets thinner; P in 0 to 1, y up"""
        P = np.array(P) * S; t.items.append((z, 'l', P, w0 * S, w1 * S, col))
    def poly(t, z, P, col): t.items.append((z, 'p', np.array(P) * S, col))
    def image(t):
        im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); q = lambda P: [(x, S - y) for x, y in P]; c = lambda v: tuple(int(np.clip(e, 0, 255)) for e in v) + (255,)
        for it in sorted(t.items, key=lambda i: i[0]):
            if it[1] == 'p': d.polygon(q(it[2]), fill=c(it[3]))
            else:
                _, _, P, w0, w1, col = it; n = len(P) - 1
                for i in range(n): w = w0 + (w1 - w0) * i / n; a, b = P[i], P[i + 1]; e = b - a; e = np.array([-e[1], e[0]]) / (np.linalg.norm(e) + 1e-6) * w / 2; d.polygon(q([a + e, b + e, b - e, a - e]), fill=c(col * .72)); d.polygon(q([a + e, b + e, b + e * .1, a + e * .1]), fill=c(col * 1.12))
        a = np.asarray(im, float) / 255; al = a[..., 3:]; k = S // N; pr = (a[..., :3] * al).reshape(N, k, N, k, 3).mean((1, 3)); A = al.reshape(N, k, N, k).mean((1, 3)); o = np.where(A[..., None] > .02, pr / np.maximum(A, .02)[..., None], 0)
        i = distance_transform_edt(A < .3, return_distances=False, return_indices=True); o = np.where(A[..., None] < .3, o[i[0], i[1]], o); far = distance_transform_edt(A < .05); m = o[A > .5].mean(0); o = o + (m - o) * np.clip(far / 40, 0, 1)[..., None]; return np.dstack([o, A])
def curve(a, ang, l, bend, n=6):
    P = [np.array(a, float)]
    for i in range(n): t = ang + bend * i / n; P.append(P[-1] + np.array([math.sin(t), math.cos(t)]) * l / n)
    return P
at = lambda P, t: (lambda i, f: P[i] * (1 - f) + P[min(i + 1, len(P) - 1)] * f)(min(int(t * (len(P) - 1)), len(P) - 2), t * (len(P) - 1) - min(int(t * (len(P) - 1)), len(P) - 2))
def heading(P, t): i = min(int(t * (len(P) - 1)), len(P) - 2); d = P[i + 1] - P[i]; return math.atan2(d[0], d[1])

def needles(t, P, z, dens, ln, cols, spread, w, r0=0., tip=True):
    """short needles on both sides of a twig, the lower ones darker"""
    L = sum(np.linalg.norm(b - a) for a, b in zip(P, P[1:])); n = int(L * dens); C = [rgb(c) for c in cols]
    for i in range(n):
        u = r0 + (1 - r0) * (i + t.r.random()) / n; p, h = at(P, u), heading(P, u); s = t.r.choice([-1, 1]); k = t.r.random(); a = h + s * (spread * (.35 + .75 * t.r.random())) * (1 - .45 * u); l = ln * (.75 + .5 * t.r.random()) * (1 - .3 * u ** 3); e = np.array([math.sin(a), math.cos(a)]); f = np.array([e[1], -e[0]]) * w * (.8 + .5 * t.r.random()) / 2
        col = C[t.r.integers(len(C))] * (.50 + .62 * k) * (.88 + .24 * t.r.random()) * (1 + .22 * u); q = p + e * l + np.array([0, -1]) * l * .05; m = p + e * l * .5
        t.poly(z + k * .5, [p + f * .6, m + f, q, m - f, p - f * .6], col)
def conifer(seed, cols, wood, wide, dens, ln, droop):
    t = Tile(seed); M = curve((.5, -.01), t.r.normal(0, .03), .985, t.r.normal(0, .08), 14); t.line(5, M, .017, .003, rgb(wood)); needles(t, M, 5.2, 520, ln, cols, 1.0, .0042, .25)
    n = 21
    for i in range(n):
        u = .05 + .90 * i / n; s = 1 if i % 2 else -1; p = at(M, u); L = wide * (1.0 - .82 * u) * (.62 + .38 * min(1, u / .16)) * (.88 + .24 * t.r.random()); a = heading(M, u) + s * (1.12 - .42 * u + t.r.normal(0, .06)); B = curve(p, a, L, -s * (.38 + droop), 8); z = t.r.random() * 2; t.line(z, B, .0075, .002, rgb(wood)); needles(t, B, z + .1, dens, ln, cols, .95, .0042, .08)
        k = int(L / .050)
        for j in range(k):
            v = .16 + .76 * j / max(1, k); s2 = 1 if j % 2 else -1; l = L * .44 * (1 - v * .78) * (.8 + .4 * t.r.random())
            if l > .025: D = curve(at(B, v), heading(B, v) + s2 * (.80 + t.r.normal(0, .1)), l, -s2 * .30, 5); z2 = z + (t.r.random() - .55); t.line(z2, D, .004, .0015, rgb(wood)); needles(t, D, z2 + .1, dens, ln * .92, cols, .95, .0042)
    return t.image()
def larch(seed):
    """tufts of soft needles on thin twigs"""
    t = Tile(seed); cols = ['c98f1c', 'e0a92a', 'edc34c', 'b97d18', 'd9a030', 'a9a03a']; C = [rgb(c) for c in cols]; wood = rgb('6b4a32')
    def tufts(P, z, step, r):
        L = sum(np.linalg.norm(b - a) for a, b in zip(P, P[1:]))
        for i in range(max(1, int(L / step))):
            p = at(P, min(1, (i + .5 + .3 * t.r.normal()) * step / L)); k = t.r.random(); c = C[t.r.integers(len(C))]
            for j in range(26): a = t.r.random() * 6.283; l = r * (.65 + .5 * t.r.random()); e = np.array([math.sin(a), math.cos(a) * .92 + .15]); f = np.array([e[1], -e[0]]) * .0021; q = p + e * l; m = p + e * l * .5; t.poly(z + k + t.r.random() * .3, [p, m + f, q, m - f], c * (.55 + .5 * k) * (.82 + .36 * t.r.random()))
    M = curve((.5, -.01), t.r.normal(0, .03), .97, t.r.normal(0, .1), 14); t.line(3, M, .015, .003, wood); tufts(M[3:], 3.1, .034, .036)
    for i in range(19):
        u = .06 + .88 * i / 19; s = 1 if i % 2 else -1; L = .47 * (1.02 - .80 * u) * (.65 + .35 * min(1, u / .2)) * (.8 + .4 * t.r.random()); B = curve(at(M, u), heading(M, u) + s * (1.12 - .35 * u + t.r.normal(0, .08)), L, -s * .5, 8); z = t.r.random() * 2; t.line(z, B, .0065, .002, wood); tufts(B, z + .1, .030, .036)
        for j in range(int(L / .085)):
            s2 = 1 if j % 2 else -1; l = L * .40 * (.7 + .5 * t.r.random()) * (1 - j * .085 / L * .6); D = curve(at(B, .2 + .7 * j * .085 / L), heading(B, .5) + s2 * .8, l, -s2 * .3, 5); t.line(z - .2, D, .004, .0015, wood); tufts(D, z - .1, .030, .034)
    return t.image()
def blade(t, z, p, a, l, w, col, shape, vein, fold=0.):
    """one leaf: two halves with their own light, and veins"""
    e = np.array([math.sin(a), math.cos(a)]); f = np.array([e[1], -e[0]]); wl, wr = w * (1 - fold), w * (1 + min(fold, .1)); U = lambda s, ww: [p + e * l * u + f * s * ww * v for u, v in shape]; lit = 1 if f @ np.array([-.5, .85]) > 0 else -1
    t.poly(z, U(1, wr), col * (1.12 if lit > 0 else .84)); t.poly(z, U(-1, wl), col * (.84 if lit > 0 else 1.12)); g = col * .5 + vein * .62; b = f * l * .013; t.poly(z + 1e-4, [p - b, p + e * l * .97, p + b], g)
    for u in (.22, .38, .54, .70):
        for s, ww in ((1, wr), (-1, wl)): v = np.interp(u + .12, [q[0] for q in shape], [q[1] for q in shape]) * .82; m = p + e * l * u; q = p + e * l * (u + .13) + f * s * ww * v; t.poly(z + 1e-4, [m - e * l * .008, q, m + e * l * .008], g * .92)
BIRCH = [(0, 0), (.06, .20), (.16, .43), (.26, .50), (.36, .47), (.42, .43), (.50, .37), (.60, .28), (.72, .17), (.86, .07), (1, 0)]
OAK = [(0, 0), (.10, .09), (.19, .22), (.25, .24), (.29, .15), (.36, .30), (.43, .38), (.48, .34), (.51, .22), (.58, .38), (.66, .48), (.72, .43), (.745, .29), (.81, .36), (.88, .34), (.93, .24), (.98, .12), (1, 0)]
def birch(seed):
    """thin twigs that hang down, with small leaves"""
    t = Tile(seed); C = [rgb(c) for c in ('55802a', '668f30', '7a9f38', '8fae45', '4b7427', '6d9836', 'b9b03f')]; wood = rgb('4a332a'); V = rgb('d2dc92'); W = []
    M = curve((.5, -.01), t.r.normal(0, .05), .90, t.r.normal(0, .15), 12); t.line(2, M, .012, .003, wood); W.append((M, 2))
    for i in range(15): u = .05 + .80 * i / 15; s = 1 if i % 2 else -1; L = (.50 - .27 * u) * (.75 + .4 * t.r.random()); B = curve(at(M, u), heading(M, u) + s * (.85 - .2 * u + t.r.normal(0, .12)), L, -s * (.75 + .2 * t.r.random()), 9); z = t.r.random() * 4; t.line(z, B, .0055, .002, wood); W.append((B, z))
    for P, z in W:
        L = sum(np.linalg.norm(b - a) for a, b in zip(P, P[1:]))
        for i in range(int(L / .0150)):
            u = min(1, (i + 1) * .0150 / L); s = 1 if i % 2 else -1; h = heading(P, u) + s * (.85 + t.r.normal(0, .35)); p = at(P, u); st = .016; q = p + st * np.array([math.sin(h), math.cos(h)]); zz = z + (t.r.random() - .4) * 2.4; t.line(zz, [p, q], .0022, .0018, wood * 1.3); l = .054 * (.72 + .5 * t.r.random()); k = np.clip((zz + 1) / 6.5, 0, 1); blade(t, zz + .01, q, h + t.r.normal(0, .25), l, l * .98, C[min(6, int(t.r.random() ** 1.15 * 6.35))] * (.56 + .52 * k) * (.9 + .2 * t.r.random()), BIRCH, V, t.r.random() * .5)
    return t.image()
def oak(seed):
    """a spray of lobed leaves in bunches"""
    t = Tile(seed); C = [rgb(c) for c in ('365c1c', '426b22', '4f7b29', '5e8a31', '2f5119', '6d9438')]; wood = rgb('55483a'); V = rgb('b9c97f'); M = curve((.5, -.01), t.r.normal(0, .06), .74, t.r.normal(0, .3), 10); t.line(1, M, .020, .006, wood); T = [(M, 1, .30)]
    for i in range(11): u = .06 + .84 * i / 11; s = 1 if i % 2 else -1; L = (.36 - .16 * u) * (.8 + .4 * t.r.random()); B = curve(at(M, u), heading(M, u) + s * (1.12 - .35 * u + t.r.normal(0, .12)), L, -s * .35, 7); z = t.r.random() * 3; t.line(z, B, .009, .004, wood); T.append((B, z, .10))
    for P, z, r0 in T:
        L = sum(np.linalg.norm(b - a) for a, b in zip(P, P[1:])); n = int(L / .0165)
        for i in range(n + 6):
            end = i >= n; u = 1 if end else r0 + (1 - r0) * (i + .5) / n; h = heading(P, u) + ((i - n - 2.5) * .52 + t.r.normal(0, .15) if end else (1 if i % 2 else -1) * (1.05 + t.r.normal(0, .35))); zz = z + (t.r.random() - .3) * 3; l = .122 * (.72 + .45 * t.r.random()); k = np.clip((zz + 1) / 6, 0, 1); blade(t, zz, at(P, u), h, l, l * .72, C[int(t.r.random() * 6)] * (.50 + .60 * k) * (.9 + .2 * t.r.random()), OAK, V, t.r.random() * .45)
    return t.image()
SPRUCE = ['2a451b', '375722', '476a2b', '597e33', '223817', '6d8c3c']
if __name__ == '__main__':
    T = [conifer(1, SPRUCE, '4c3524', .46, 620, .030, .05), conifer(2, SPRUCE, '4c3524', .42, 620, .031, .15), birch(3), birch(4), oak(5), oak(6), larch(7), larch(8)]; pad = 6
    for t in T: t[:3, :, 3] = 0; t[:, :3, 3] = 0; t[:, -3:, 3] = 0
    A = np.concatenate([np.concatenate(T[:4], 1), np.concatenate(T[4:], 1)], 0); o = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../web/assets/foliage.webp'); im = Image.fromarray((A * 255).round().astype('uint8'), 'RGBA'); im.save(o, quality=86, alpha_quality=90, method=6, exact=True); print(os.path.getsize(o) // 1024, 'kB', [round(float((t[..., 3] > .5).mean()), 2) for t in T])
    bg = Image.new('RGBA', im.size, (150, 180, 205, 255)); bg.alpha_composite(im); bg.convert('RGB').save('/tmp/t/fol/atlas.jpg', quality=92)
