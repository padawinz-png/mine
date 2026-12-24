"""Small modelling kit on top of Blender's bmesh for the lumber trucks. x = forward, y = up, z = to the truck's right side, in metres.
Every piece is bevelled and gets weighted normals, so that edges catch the light. A mesh is written as loose triangles (see write)."""
import bpy, bmesh, numpy as np, math
from mathutils import Vector as V, Matrix, Euler
from mathutils.bvhtree import BVHTree
# material: texture layer (32 and up are drawn by the shader without a texture), colour, texture repeats per metre
PAINT, GLASS, CHROME, RUBBER, LAMP, PLASTIC = 32, 33, 34, 35, 36, 37
STEEL, BLADE, TREAD, TIMBER = 10, 19, 30, 8
LOW = False          # True leaves out detail that is too small to see in the game (used by game.py)
FAR = False          # True makes the shapes for a distance and for casting shadows: no bevels, half as many sides
def fewer(n, q, least): return max(4 if FAR else least, int(round(n * q * (.42 if FAR else 1)))) if LOW else n
def mat(layer, col=(1, 1, 1), rep=1.5): return (layer, tuple(col), rep)
def hexc(h): c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]; return tuple(((v + .055) / 1.055) ** 2.4 if v > .04045 else v / 12.92 for v in c)
BLACK = mat(PLASTIC, (.016, .017, .019)); DARK = mat(PLASTIC, (.035, .036, .039)); FRAME = mat(PLASTIC, (.028, .030, .034)); TYRE = mat(RUBBER, (.020, .020, .021)); GLS = mat(GLASS, (.012, .017, .020)); CHR = mat(CHROME, (.78, .79, .80)); ALU = mat(CHROME, (.62, .64, .66)); PLATE = mat(TREAD, (1, 1, 1), 1.6); GREYST = mat(STEEL, (.95, .97, 1.0), 1.2)
AMBER = mat(LAMP, hexc('ff8a12')); RED = mat(LAMP, hexc('b01208')); WHITE = mat(LAMP, (.80, .84, .88)); YEL = mat(PLASTIC, hexc('e2a012')); LENS = mat(CHROME, (.88, .92, .96))

def rounded(P, r, n=4):
    """polygon with rounded corners; r is one radius or one for each corner"""
    if FAR and np.max(r) < .07: return [tuple(p) for p in P]
    n = fewer(n, .5, 1); P = [np.array(p, float) for p in P]; R = r if hasattr(r, '__len__') else [r] * len(P); o = []
    for i, p in enumerate(P):
        a, b = P[i - 1] - p, P[(i + 1) % len(P)] - p; la, lb = np.linalg.norm(a), np.linalg.norm(b); q = R[i]
        if q <= 0: o.append(tuple(p)); continue
        c = np.clip(a @ b / la / lb, -1, 1); d = min(q / max(1e-3, math.tan(math.acos(c) / 2)), la * .48, lb * .48); s, e = p + a / la * d, p + b / lb * d
        for k in range(n + 1): t = k / n; o.append(tuple((1 - t) ** 2 * s + 2 * t * (1 - t) * p + t * t * e))
    return o
def grow(P, d):
    """offset a polygon outwards by d"""
    P = [np.array(p, float) for p in P]; A = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(P, P[1:] + P[:1])); s = 1 if A > 0 else -1; o = []
    for i, p in enumerate(P):
        e, f = p - P[i - 1], P[(i + 1) % len(P)] - p; n1, n2 = (np.array([v[1], -v[0]]) / (np.linalg.norm(v) + 1e-9) * s for v in (e, f)); m = n1 + n2; m /= max(.35, m @ m / 2); o.append(tuple(p + m * d))
    return o
def spline(P, n=6):
    P = [np.array(p, float) for p in P]; Q = [2 * P[0] - P[1]] + P + [2 * P[-1] - P[-2]]; o = []
    for i in range(1, len(Q) - 2):
        for k in range(n): t = k / n; a, b, c, d = Q[i - 1:i + 3]; o.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return o + [P[-1]]

class Mesh:
    def __init__(s): s.P, s.N, s.U, s.C, s.L = [], [], [], [], []; s.M = Matrix.Identity(4); s.warp = None
    def emit(s, bm, m, smooth=40, xf=None, flip=False):
        """take over a finished bmesh"""
        if xf is not None: bmesh.ops.transform(bm, matrix=xf, verts=bm.verts)
        if FAR:          # leave out what is too small to see
            q = np.array([v.co[:] for v in bm.verts]); q = np.sort(np.ptp(q, 0))
            if q[1] < .045 or q[2] < .13: bm.free(); return
        if s.warp:
            for v in bm.verts: v.co = s.warp(v.co)
        bm.normal_update(); cs = math.cos(math.radians(smooth)); A = {f.index: f.calc_area() for f in (bm.faces.index_update() or bm.faces)}; lay, col, rep = m; M3 = s.M.to_3x3(); sg = -1 if flip else 1; cache = {}
        for T in bm.calc_loop_triangles():
            f = T[0].face; n = f.normal; ax = max(range(3), key=lambda k: abs(n[k])); a, b = [(2, 1), (0, 2), (0, 1)][ax]
            for l in (reversed(T) if flip else T):
                v = l.vert; k = (f.index, v.index)
                if k not in cache:
                    q = V((0, 0, 0))
                    for g in v.link_faces:
                        if g.normal.dot(n) > cs: q += g.normal * A[g.index]
                    cache[k] = (q.normalized() if q.length > 1e-12 else n.copy())
                w = s.M @ v.co; s.P.append(w[:]); s.N.append((M3 @ cache[k] * sg)[:]); s.U.append((v.co[a] * rep, v.co[b] * rep)); s.C.append(col); s.L.append(lay)
        bm.free()
    # ---- shapes
    def box(s, c, d, m, bev=.012, seg=2, r=(0, 0, 0), taper=None, smooth=40):
        if FAR: bev = 0
        if LOW: seg = 1; bev = bev if sorted(d)[0] > .034 and sorted(d)[1] > .06 else 0
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts:
            v.co = V((v.co.x * d[0], v.co.y * d[1], v.co.z * d[2]))
            if taper and v.co.y > 0: v.co.x *= taper[0]; v.co.z *= taper[1]
        bev = min(bev, min(d) * .45)
        if bev > 0: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=seg, profile=.5, affect='EDGES', clamp_overlap=True)
        s.emit(bm, m, smooth, Matrix.Translation(c) @ Euler(r).to_matrix().to_4x4())
    def cyl(s, a, b, r, m, r1=None, n=18, bev=.006, smooth=50):
        n = fewer(n, .62, 5 if r < .03 else 8); bev = 0 if FAR or LOW and r < .09 else bev
        a, b = V(a), V(b); d = b - a; bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r if r1 is None else r1, depth=d.length)
        if bev: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if e.calc_face_angle(0) > .9], offset=min(bev, r * .4), segments=1 if LOW else 2, profile=.5, affect='EDGES')
        s.emit(bm, m, smooth, Matrix.Translation((a + b) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4())
    def ball(s, c, r, m, sc=(1, 1, 1), n=2): bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=1 if LOW else n, radius=r); s.emit(bm, m, 60, Matrix.Translation(c) @ Matrix.Diagonal((*sc, 1)))
    def tube(s, P, r, m, n=8, k=6):
        """round hose or pipe through points"""
        n = fewer(n, .6, 5 if r > .02 else 4); k = fewer(k, .5, 2) if k > 1 else 1
        P = spline(P, k) if k > 1 else [np.array(p, float) for p in P]; bm = bmesh.new(); up = None; rings = []
        for i, p in enumerate(P):
            t = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]; t /= np.linalg.norm(t) + 1e-9
            if up is None: up = np.cross(t, [0, 0, 1.] if abs(t[2]) < .9 else [1., 0, 0])
            up = up - t * (up @ t); up /= np.linalg.norm(up); w = np.cross(t, up); rings.append([bm.verts.new(p + r * (math.cos(a) * up + math.sin(a) * w)) for a in np.arange(n) / n * 2 * math.pi])
        for A, B in zip(rings, rings[1:]):
            for i in range(n): bm.faces.new((A[i], A[(i + 1) % n], B[(i + 1) % n], B[i]))
        bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); s.emit(bm, m, 60)
    def lathe(s, Q, m, c=(0, 0, 0), n=32, axis='z', smooth=35):
        """turn a closed or open outline [(radius, along)] round an axis"""
        n = fewer(n, .6, 10); bm = bmesh.new(); R = []
        for r, z in Q: R.append([bm.verts.new((r * math.cos(a), r * math.sin(a), z)) for a in np.arange(n) / n * 2 * math.pi] if r > 1e-5 else [bm.verts.new((0, 0, z))] * n)
        for A, B in zip(R, R[1:]):
            for i in range(n):
                q = []; [q.append(v) for v in (A[i], A[(i + 1) % n], B[(i + 1) % n], B[i]) if v not in q]
                if len(q) > 2: bm.faces.new(q)
        rot = {'z': Matrix.Identity(4), 'x': Matrix.Rotation(math.pi / 2, 4, 'Y'), 'y': Matrix.Rotation(-math.pi / 2, 4, 'X')}[axis]; s.emit(bm, m, smooth, Matrix.Translation(c) @ rot)
    def prism(s, P, z0, z1, m, bev=.015, seg=2, nz=1, xf=None, smooth=38, slices=None, sharp=.5):
        """an outline in x and y, given thickness along z"""
        seg = fewer(seg, .5, 1); nz = fewer(nz, .6, 1) if nz > 1 else 1; bev = 0 if FAR or LOW and abs(z1 - z0) < .013 and bev < .006 else bev
        A = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(P, P[1:] + P[:1])); P = P if A > 0 else P[::-1]; bm = bmesh.new(); f = bm.faces.new([bm.verts.new((x, y, z0)) for x, y in P]); f.normal_update(); e = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, verts=[v for v in e['geom'] if isinstance(v, bmesh.types.BMVert)], vec=(0, 0, z1 - z0)); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        if bev: bmesh.ops.bevel(bm, geom=[q for q in bm.edges if q.calc_face_angle(0) > sharp], offset=bev, segments=seg, profile=.5, affect='EDGES', clamp_overlap=True)
        for k in range(1, nz): bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, z0 + (z1 - z0) * k / nz), plane_no=(0, 0, 1))
        for ax, at in slices or []: bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=[at if i == ax else 0 for i in range(3)], plane_no=[1 if i == ax else 0 for i in range(3)])
        s.emit(bm, m, smooth, xf)
    def plate(s, P, a, b, w, m, bev=.006, up=(0, 1, 0)):
        """a flat outline P [(along, across)] placed on the line a to b, w thick"""
        a, b = V(a), V(b); x = (b - a).normalized(); z = x.cross(V(up)).normalized(); y = z.cross(x); s.prism(P, -w / 2, w / 2, m, bev, 2, xf=Matrix.Translation(a) @ Matrix((x, y, z)).transposed().to_4x4())
    def merge(s, o, M=None, mirror=False):
        """add another mesh, moved by M"""
        if not o.P: return
        M = M or Matrix.Identity(4); A = np.array(M); p = np.array(o.P) @ A[:3, :3].T + A[:3, 3]; n = np.array(o.N) @ A[:3, :3].T
        if mirror: p[:, 2] *= -1; n[:, 2] *= -1; p, n = (q.reshape(-1, 3, 3)[:, ::-1].reshape(-1, 3) for q in (p, n))
        U = np.array(o.U); C = np.array(o.C)
        if mirror: U, C = (q.reshape(-1, 3, q.shape[1])[:, ::-1].reshape(-1, q.shape[1]) for q in (U, C))
        s.P += [tuple(q) for q in p]; s.N += [tuple(q) for q in n]; s.U += [tuple(q) for q in U]; s.C += [tuple(q) for q in C]; s.L += o.L
    @property
    def tris(s): return len(s.P) // 3

def shade(m, others=(), rays=24, far=1.1):
    """how open each corner is to the sky and surroundings, 0 to 1"""
    ps = np.array(m.P); al = [ps] + [np.array(o.P) for o in others]; allp = np.concatenate(al); bvh = BVHTree.FromPolygons([tuple(p) for p in allp], [(i, i + 1, i + 2) for i in range(0, len(allp), 3)]); g = (1 + 5 ** .5) / 2; D = []
    for i in range(rays): y = 1 - 2 * (i + .5) / rays; a = 2 * math.pi * i / g; r = math.sqrt(1 - y * y); D.append(V((r * math.cos(a), y, r * math.sin(a))))
    memo = {}; o = np.zeros(len(ps))
    for i, (p, n) in enumerate(zip(m.P, m.N)):
        k = (*[round(v, 3) for v in p], *[round(v, 1) for v in n]); q = memo.get(k)
        if q is None:
            N = V(n); s = V(p) + N * .012; t = h = 0
            for d in D:
                c = d.dot(N)
                if c <= .08: continue
                t += c; hit = bvh.ray_cast(s, d, far)[3]
                if hit is None: h += c * (1 if d.y > -.2 or s.y > .9 else .72)
                else: h += c * .75 * (hit / far) ** 1.2
            q = memo[k] = h / max(t, 1e-6)
        o[i] = q
    return o
def write(path, m, ao, dust=(.115, .088, .060), dirt=1.):
    """per corner 20 bytes: position int16 / 4000, uv int16 / 512, normal int8 x3, layer, colour 8 bit x3 (square root), openness 8 bit"""
    p = np.array(m.P); c = np.array(m.C); L = np.array(m.L); u = np.array(m.U).reshape(-1, 3, 2); u = (u - np.floor(u.min(1, keepdims=True))).reshape(-1, 2)
    n3 = np.sin(p[:, 0] * 7.1 + 1.3) * np.sin(p[:, 1] * 9.3) * np.sin(p[:, 2] * 8.7 + .6); k = np.clip(.62 - p[:, 1] * .52 + .18 * n3, 0, .55) * dirt * np.where(np.isin(L, [LAMP, GLASS]), .3, 1); c = c * (1 - k[:, None]) + np.array(dust) * k[:, None] * np.where(L == TREAD, 4, 1)[:, None]
    a = np.zeros(len(p), dtype=[('p', '<i2', 3), ('u', '<i2', 2), ('n', 'i1', 3), ('l', 'u1'), ('c', 'u1', 3), ('a', 'u1'), ('_', '<u2')]); a['p'] = np.round(p * 4000); a['u'] = np.round(u * 512).clip(-32768, 32767); a['n'] = np.round(np.array(m.N) * 127); a['l'] = L; a['c'] = np.round(np.sqrt(np.clip(c, 0, 1)) * 255); a['a'] = np.round(np.clip(ao, 0, 1) * 255); open(path, 'wb').write(a.tobytes())
