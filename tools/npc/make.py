"""The woman who stands at the sawmill, with a skeleton.  python make.py
Thins out every part to a budget of triangles, says which bones move each corner, and writes web/assets/npc.bin, npc.json, npc-cloth.jpg, npc-normal.jpg and npc-face.jpg.
The bones and how they are named are used in web/src/npc.js. The shapes come from body.py and parts.py, the painting from tex.py."""
import sys, os, json, subprocess, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '../truck')]; OUTDIR = os.path.join(HERE, '../../web/assets/')
import bpy, numpy as np
from PIL import Image
import kit
import body as B
from parts import O
BUDGET = dict(head=1700, torso=360, sl0=340, sl1=340, cuff0=130, cuff1=130, turn0=130, turn1=130, boot0=420, boot1=420, sole0=110, sole1=110, collar=300, pants=900, bib=420, straps=560, pocket=80, band=160, kerchief=340, handR=560, handL=560, hat=400, brim=520, pom=300, back=420)
FARB = dict(head=420, torso=120, sl0=90, sl1=90, cuff0=36, cuff1=36, turn0=40, turn1=40, boot0=90, boot1=90, sole0=30, sole1=30, collar=60, pants=300, bib=110, straps=120, band=60, kerchief=90, handR=110, handL=110, hat=120, brim=130, pom=60, back=130, locks=330)
FARB.update({'braid-1': 420, 'braid1': 420}); FARSKIP = ('lace', 'pocket', 'pencil', 'eraser', 'ruler', 'brass', 'tie')
lin = lambda *c: tuple(((x / 255 + .055) / 1.055) ** 2.4 if x > 10 else x / 3294 for x in c)
KNIT, RIB, DENIM, PLAID, LEATHER, HAIR, PLAIN, FACE = range(8)          # layers of the cloth picture; the face has a picture of its own
#            layer, colour, roughness
MAT = dict(face=(FACE, (1, 1, 1), .55), skin=(PLAIN, lin(238, 174, 136), .55), sweater=(KNIT, lin(240, 172, 48), .9), rib=(RIB, lin(226, 156, 40), .9), denim=(DENIM, (1, 1, 1), .85), denimlight=(DENIM, (1, 1, 1), .85), plaid=(PLAID, (1, 1, 1), .85), leather=(LEATHER, (1, 1, 1), .5), sole=(PLAIN, lin(46, 34, 28), .9), cream=(PLAIN, lin(232, 214, 180), .85), pom=(PLAIN, lin(232, 214, 180), .95),
           cream_knit=(KNIT, lin(250, 238, 214), .9), cream_rib=(RIB, lin(250, 238, 214), .9), hair=(HAIR, (1, 1, 1), .55), red=(PLAIN, lin(176, 30, 34), .6), brass=(PLAIN, lin(214, 164, 74), .3), pencil=(PLAIN, lin(230, 120, 30), .4), pink=(PLAIN, lin(226, 120, 120), .7), wood=(PLAIN, lin(205, 160, 95), .7))

# ---------------------------------------------------------------- the skeleton: name, parent, joint (Z up, she faces -Y, 0 is her right side)
KNU = [B.WR[i] + B.FD[i] * .070 for i in (0, 1)]; MID = [B.WR[i] + B.FD[i] * .100 for i in (0, 1)]
BONES = [('hips', None, (0, 0, .93)), ('spine', 'hips', (0, 0, 1.02)), ('chest', 'spine', (0, 0, 1.13)), ('neck', 'chest', (0, .018, 1.275)), ('head', 'neck', (0, .016, 1.350))]
for i, n in enumerate('RL'):
    s = i * 2 - 1; BONES += [('arm' + n, 'chest', B.SH[i]), ('fore' + n, 'arm' + n, B.EL[i]), ('hand' + n, 'fore' + n, B.WR[i]), ('fingA' + n, 'hand' + n, KNU[i]), ('fingB' + n, 'fingA' + n, MID[i])]
    BONES += [('leg' + n, 'hips', (s * .078, 0, .84)), ('shin' + n, 'leg' + n, B.KN[i]), ('foot' + n, 'shin' + n, (B.AN[i][0], B.AN[i][1], .10)), ('toe' + n, 'foot' + n, (B.AN[i][0] + s * .015, -.088, .030)), ('braid' + n, 'chest', (s * .124, -.085, 1.262))]
ID = {b[0]: i for i, b in enumerate(BONES)}
def st(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def weights(name, P):
    """for each corner how much every bone pulls at it"""
    W = np.zeros((len(P), len(BONES))); x, y, z = P.T
    def chain(a, k, b): W[:, ID[b]] += W[:, ID[a]] * k; W[:, ID[a]] *= 1 - k          # hands over a share k from bone a to bone b
    def trunk(): W[:, ID['hips']] = 1; chain('hips', st(.95, 1.06, z), 'spine'); chain('spine', st(1.05, 1.17, z), 'chest')
    if name in ('sl0', 'sl1', 'cuff0', 'cuff1', 'handR', 'handL'):
        i = {'0': 0, '1': 1, 'R': 0, 'L': 1}[name[-1]]; n = 'RL'[i]; q = (P - B.EL[i]) @ ((B.UD[i] + B.FD[i]) / 2)
        if name[:2] == 'sl': W[:, ID['arm' + n]] = 1; chain('arm' + n, st(-.050, .050, q), 'fore' + n)
        elif name[:4] == 'cuff': W[:, ID['fore' + n]] = 1
        else:
            t = (P - B.WR[i]) @ B.FD[i]; thumb = (P[:, 1] - B.WR[i][1] - t * B.FD[i][1]) < -.043; W[:, ID['fore' + n]] = 1; chain('fore' + n, st(-.03, .004, t), 'hand' + n); chain('hand' + n, st(.058, .082, t) * ~thumb, 'fingA' + n); chain('fingA' + n, st(.092, .110, t), 'fingB' + n)
    elif name[:-1] in ('turn', 'boot', 'sole', 'lace'):
        i = int(name[-1]); n = 'RL'[i]
        if name[:4] == 'turn': W[:, ID['shin' + n]] = 1
        else: W[:, ID['foot' + n]] = 1; chain('foot' + n, st(.115, .185, z), 'shin' + n); q = B.bl(P, i)[:, 1]; chain('foot' + n, st(-.072, -.104, q), 'toe' + n)
    elif name == 'pants':
        W[:, ID['hips']] = 1; k = st(.90, .74, z); s = st(-.028, .028, x); W[:, ID['legR']] = k * (1 - s); W[:, ID['legL']] = k * s; W[:, ID['hips']] = 1 - k; chain('hips', st(.95, 1.06, z), 'spine')
        for n in 'RL': chain('leg' + n, st(.525, .405, z), 'shin' + n)
    elif name in ('torso', 'bib', 'straps', 'pocket', 'band', 'brass', 'pencil', 'eraser', 'ruler'): trunk(); chain('chest', st(1.27, 1.33, z) * .6, 'neck')
    elif name in ('kerchief', 'collar'): W[:, ID['chest']] = 1; chain('chest', st(1.255, 1.315, z) * .6, 'neck')
    elif name == 'head': W[:, ID['chest']] = 1; chain('chest', st(1.24, 1.29, z), 'neck'); chain('neck', st(1.30, 1.36, z), 'head')
    elif name[:5] == 'braid' or name[:3] == 'tie': n = 'L' if name[-2:] != '-1' else 'R'; W[:, ID['head']] = 1; chain('head', st(1.375, 1.255, z), 'chest'); chain('chest', st(1.27, 1.19, z), 'braid' + n)
    else: W[:, ID['head']] = 1          # hat, hair
    return W
# ---------------------------------------------------------------- thinning out
def thin(name, far):
    m, V, F, U = O[name]
    if m == 'face': U = U.copy(); U[..., 1] = np.maximum(U[..., 1], .02)
    me = bpy.data.meshes.new(name); me.from_pydata(np.asarray(V).tolist(), [], np.asarray(F).tolist()); me.uv_layers.new().data.foreach_set('uv', np.asarray(U).reshape(-1).astype('f4')); me.polygons.foreach_set('use_smooth', [True] * len(F)); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); want = (FARB if far else BUDGET).get(name)
    if want and want < len(F): d = o.modifiers.new('d', 'DECIMATE'); d.ratio = want / len(F)
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); q = bpy.data.meshes.new_from_object(e); q.calc_loop_triangles(); T = np.array([t.loops[:] for t in q.loop_triangles]).reshape(-1); vi = np.array([l.vertex_index for l in q.loops]); P = np.array([v.co[:] for v in q.vertices]); N = np.array([n.vector[:] for n in q.corner_normals]); uv = np.array([u.uv[:] for u in q.uv_layers[0].data]); bpy.data.objects.remove(o); return P[vi[T]], N[T], uv[T]
def export(far):
    M = kit.Mesh(); W = []; L = []; C = []; R = []; U = []
    for name in O:
        if far and name.startswith(FARSKIP): continue
        p, n, u = thin(name, far); lay, col, rough = MAT[O[name][0]]; M.P += [(a[0], a[2], -a[1]) for a in p.tolist()]; M.N += [(a[0], a[2], -a[1]) for a in n.tolist()]; W.append(weights(name, p)); k = len(p); L += [lay] * k; C += [col] * k; R += [rough] * k
        if lay != FACE: u = u.reshape(-1, 3, 2); u = (u - np.floor(u.mean(1, keepdims=True))).reshape(-1, 2)          # small numbers keep their precision
        U.append(u)
    W = np.concatenate(W); U = np.concatenate(U); L = np.array(L); ao = kit.shade(M, (), 20, .35); top = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, top, 1); w /= w.sum(1, keepdims=True); w8 = np.round(w * 255).astype(int); w8[:, 0] += 255 - w8.sum(1); top = np.where(w8 > 0, top, 0)
    a = np.zeros(len(L), dtype=[('p', '<i2', 3), ('u', '<i2', 2), ('n', 'i1', 3), ('l', 'u1'), ('c', 'u1', 3), ('a', 'u1'), ('r', 'u1'), ('b', 'u1', 4), ('w', 'u1', 4), ('_', 'u1')]); a['p'] = np.round(np.array(M.P) * 16000); a['u'] = np.round(U * np.where(L == FACE, 16000, 2048)[:, None]).clip(-32768, 32767); a['n'] = np.round(np.array(M.N) * 127); a['l'] = L; a['c'] = np.round(np.sqrt(np.array(C)) * 255); a['a'] = np.round(ao * 255); a['r'] = np.round(np.array(R) * 255); a['b'] = top; a['w'] = w8
    raw = np.frombuffer(a.tobytes(), dtype=f'V{a.itemsize}'); q, i = np.unique(raw, return_inverse=True); print('far' if far else 'near', len(L) // 3, 'triangles', len(q), 'corners', a.itemsize, 'bytes each'); assert len(q) < 65536; v = q.tobytes(); return v + b'\0' * (-len(v) % 4), i.astype('<u2').tobytes(), len(q), len(i)
if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True); kit.LOW = False; out = b''; info = {'bones': [[n, -1 if p is None else ID[p], round(float(c[0]), 4), round(float(c[2]), 4), round(-float(c[1]), 4)] for n, p, c in BONES]}
    for k in ('near', 'far'): v, i, nv, ni = export(k == 'far'); info[k] = [len(out), nv, len(out) + len(v), ni]; out += v + i + b'\0' * (-len(i) % 4)
    open(OUTDIR + 'npc.bin', 'wb').write(out); json.dump(info, open(OUTDIR + 'npc.json', 'w')); print(len(out) // 1024, 'kB')
    tmp = tempfile.mkdtemp(); subprocess.run([sys.executable, os.path.join(HERE, 'tex.py')], cwd=tmp, check=True); S = 256; load = lambda n, s=S: Image.open(os.path.join(tmp, n + '.png')).convert('RGB').resize((s, s), Image.LANCZOS)
    cloth = Image.new('RGB', (4 * S, 2 * S), (255, 255, 255)); nrm = Image.new('RGB', (4 * S, 2 * S), (128, 128, 255))
    for i, (n, k) in enumerate((('knit', 1.6), ('rib', 2.2), ('denim', .35), ('plaid', .2), ('leather', .8), ('hair', 1.2))):
        # hair and denim a little lighter, to suit the light in the game
        at = (i % 4 * S, i // 4 * S); cloth.paste(load('t_' + n).point(lambda c, g={'hair': 1.28, 'denim': 1.22}.get(n, 1): min(255, round(c * g))), at); h = np.asarray(Image.open(f'{tmp}/h_{n}.png').resize((S, S))).astype(float) / 255; gx, gy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; v = np.stack([-gx, gy, np.ones_like(h)], -1); v /= np.linalg.norm(v, axis=-1, keepdims=True); nrm.paste(Image.fromarray(((v * .5 + .5) * 255).astype('u1')), at)
    cloth.save(OUTDIR + 'npc-cloth.jpg', quality=86); nrm.save(OUTDIR + 'npc-normal.jpg', quality=88)
    f = Image.new('RGB', (1024, 1024)); f.paste(load('t_face', 1024), (0, 0)); f.save(OUTDIR + 'npc-face.jpg', quality=88); load('t_shut', 1024).crop((0, 300, 1024, 700)).resize((512, 200), Image.LANCZOS).save(OUTDIR + 'npc-shut.jpg', quality=88)          # closed eyes: only the strip of the face where they are
