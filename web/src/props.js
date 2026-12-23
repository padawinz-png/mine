// Everything that is not a tree to chop: the sawmill shed, ground, grass, far forest and sky.
import { squares } from './squares.js';
import * as THREE from 'three';
import { L, SHED, EDGE, groundH, groundLayer, inShed, onPath } from './world.js';
import { fbm, ridge, ss, rng, n3 } from './noise.js';
export const M4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

export class Geo {              // accumulates flat triangles in the shared vertex format
  constructor() { this.p = []; this.n = []; this.u = []; this.d = []; }
  tri(P, lay, U, ao = 1, t = 1) {
    const [a, b, c] = P, n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)); if (n.lengthSq() < 1e-12) return; n.normalize();
    P.forEach((v, i) => { this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z); this.u.push(U[i][0], U[i][1]); this.d.push(lay, Array.isArray(ao) ? ao[i] : ao, Array.isArray(t) ? t[i] : t); });
  }
  add(g, m, lay, scale = 1, { grain = '', tint = 1, vary = 0, R = Math.random, jit = 0 } = {}) {
    g = g.index ? g.toNonIndexed() : g; const q = g.attributes.position, J = new Map();
    const jv = v => { if (!jit) return v; const k = v.toArray().map(e => e.toFixed(3)).join(); if (!J.has(k)) J.set(k, v.clone().multiplyScalar(1 + (R() - .5) * jit)); return J.get(k).clone(); };
    for (let i = 0; i < q.count; i += 3) {
      const l = [0, 1, 2].map(k => jv(new THREE.Vector3().fromBufferAttribute(q, i + k))), n = l[1].clone().sub(l[0]).cross(l[2].clone().sub(l[0])), a = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)]; let U;
      const s = new THREE.Vector3().setFromMatrixScale(m), w = l.map(v => v.clone().multiply(s));
      if (grain === 'cyl' && a[1] < Math.max(a[0], a[2])) { const t0 = Math.atan2(w[0].z, w[0].x); U = w.map(v => { let t = Math.atan2(v.z, v.x); if (Math.hypot(v.x, v.z) < 1e-4) t = t0; while (t - t0 > 3.2) t -= 2 * Math.PI; while (t0 - t > 3.2) t += 2 * Math.PI; return [t / Math.PI * scale, v.y * scale * .6]; }); }
      else if (grain === 'x') U = w.map(v => [(a[1] > a[2] ? v.z : v.y) * scale, v.x * scale]);
      else if (grain === 'z') U = w.map(v => [(a[1] > a[0] ? v.x : v.y) * scale, v.z * scale]);
      else U = w.map(v => a[0] >= a[1] && a[0] >= a[2] ? [v.z * scale, v.y * scale] : a[1] >= a[2] ? [v.x * scale, v.z * scale] : [v.x * scale, v.y * scale]);
      this.tri(l.map(v => v.applyMatrix4(m)), lay, U, 1, tint * (1 + (R() - .5) * vary));
    }
  }
  strip(pts, w, lay, side, tint = 1) {     // a grass blade: tapering ribbon
    for (let i = 0; i < pts.length - 1; i++) { const a = w * (1 - i / (pts.length - 1)), b = w * (1 - (i + 1) / (pts.length - 1)), A = pts[i], B = pts[i + 1], s = side, q = [A.clone().addScaledVector(s, -a), A.clone().addScaledVector(s, a), B.clone().addScaledVector(s, b), B.clone().addScaledVector(s, -b)], u = [[.1, i * .3], [.2, i * .3], [.2, i * .3 + .3], [.1, i * .3 + .3]], t = tint * (.62 + .38 * (i + 1) / (pts.length - 1)); this.tri([q[0], q[1], q[2]], lay, [u[0], u[1], u[2]], 1, t); if (b > 1e-4) this.tri([q[0], q[2], q[3]], lay, [u[0], u[2], u[3]], 1, t); }
  }
  build() { return buildGeo(this.p, this.n, this.u, this.d); }
}
export function buildGeo(p, n, u, d) { const g = new THREE.BufferGeometry(), F = a => a instanceof Float32Array ? a : new Float32Array(a); g.setAttribute('position', new THREE.BufferAttribute(F(p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(F(n), 3)); g.setAttribute('auv', new THREE.BufferAttribute(F(u), 2)); g.setAttribute('adat', new THREE.BufferAttribute(F(d), 3)); g.computeBoundingSphere(); return g; }


const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export function buildShed(mat, matD) {
  const G = new Geo(), R = rng(5), col = [], rr = (a, b) => a + (b - a) * R(), X = SHED.x, Z = SHED.z, W = SHED.w / 2 - .3, D = SHED.d / 2 - .3, EV = 2.95, RI = 4.55;
  const box = (x, y, z, w, h, d, lay, s, o = {}, r = [0, 0, 0]) => G.add(new THREE.BoxGeometry(w, h, d), M4(x, y, z, ...r), lay, s, { vary: .12, R, ...o });
  const cyl = (x, y, z, r0, r1, h, k, lay, s, o = {}, r = [0, 0, 0]) => G.add(new THREE.CylinderGeometry(r0, r1, h, k, h > 1 ? 3 : 1), M4(x, y, z, ...r), lay, s, { grain: 'cyl', vary: .14, R, ...o });
  const solid = (x0, y0, z0, x1, y1, z1, kind = 'wood') => col.push({ min: [x0, y0, z0], max: [x1, y1, z1], kind });
  const log = (x, y, z, r, l, dir, lay = L.BARK, t = 1) => { const m = dir === 'x' ? M4(x, y, z, 0, 0, Math.PI / 2) : M4(x, y, z, Math.PI / 2, 0, 0), g = new THREE.CylinderGeometry(r, r * 1.05, l, 9, 1, true); G.add(g, m, lay, .9, { grain: 'cyl', vary: .15, R, tint: t }); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28318, b = (i + 1) / 9 * 6.28318, q = s > 0 ? r : r * 1.05, p = [V3(0, s * l / 2, 0), V3(Math.sin(a) * q, s * l / 2, Math.cos(a) * q), V3(Math.sin(b) * q, s * l / 2, Math.cos(b) * q)]; if (s < 0) [p[1], p[2]] = [p[2], p[1]]; const U = p.map(v => [.5 + v.x / (q * 2.15), .5 + v.z / (q * 2.15)]); G.tri(p.map(v => v.applyMatrix4(m)), L.RINGS, U, 1, t * rr(.95, 1.05)); } };
  // frame: round posts, plates, trusses, rafters
  const px = [-W, -W / 3, W / 3, W];
  for (const x of px) for (const z of [-D, D]) { cyl(X + x, EV / 2 - .1, Z + z, .125, .155, EV + .2, 8, L.TIMBER, 1.5, { jit: .03 }); box(X + x, .05, Z + z, .46, .18, .46, L.ROCK, .8); solid(X + x - .16, -.3, Z + z - .16, X + x + .16, EV, Z + z + .16); if (z > 0) for (const s of [-1, 1]) { if (Math.abs(x + s * .5) > W) continue; box(X + x + s * .34, EV - .36, Z + z, .09, .92, .09, L.TIMBER, 1.4, { grain: 'cyl', tint: .85 }, [0, 0, -s * .78]); } }
  for (const z of [-D, D]) cyl(X, EV, Z + z, .12, .13, SHED.w + .5, 8, L.TIMBER, 1.5, { tint: .8, jit: .02 }, [0, 0, Math.PI / 2]);
  cyl(X, RI - .10, Z, .10, .10, SHED.w + .5, 7, L.TIMBER, 1.5, { tint: .75 }, [0, 0, Math.PI / 2]);
  for (const x of px) { cyl(X + x, EV + .03, Z, .10, .10, SHED.d - .3, 7, L.TIMBER, 1.5, { tint: .78 }, [Math.PI / 2, 0, 0]); cyl(X + x, (EV + RI) / 2, Z, .08, .09, RI - EV, 6, L.TIMBER, 1.5, { tint: .75 }); }
  const run = SHED.d / 2 + .45, rise = RI - EV + .22, an = Math.atan2(rise, run), len = Math.hypot(run, rise);
  for (const s of [-1, 1]) {
    for (let x = -SHED.w / 2; x <= SHED.w / 2 + .01; x += SHED.w / 9) box(X + x, RI - rise / 2 + .02, Z + s * run / 2, .07, .12, len, L.PLANKS, 1.2, { grain: 'z', tint: .75 }, [s * an, 0, 0]);
    for (let i = 0; i < 9; i++) { const t = (i + .5) / 9; box(X, RI + .10 - rise * t, Z + s * run * t, SHED.w + .7, .025, len / 9 + .01, L.PLANKS, .9, { grain: 'x', tint: rr(.65, .9) }, [s * an, 0, 0]); }
    const n = V3(0, Math.cos(an), s * Math.sin(an)), dn = V3(0, -Math.sin(an), s * Math.cos(an)); for (let i = 0; i < 12; i++) for (let k = 0; k < 14; k++) { const w = (SHED.w + .9) / 14, x = X - SHED.w / 2 - .45 + k * w, a = V3(x, RI + .13, Z).addScaledVector(dn, i * (len + .12) / 12).addScaledVector(n, .012 + rr(0, .012)), b = a.clone().addScaledVector(dn, (len + .12) / 12 + .03).addScaledVector(n, .035), w1 = V3(w, 0, 0), u0 = k * .5, v0 = i / 3 * .5, t = rr(.8, 1.12), A = a, B = a.clone().add(w1), Cc = b.clone().add(w1), Dd = b; const q = s > 0 ? [[A, Dd, Cc], [A, Cc, B]] : [[A, Cc, Dd], [A, B, Cc]], uv = p => [p.x * .42, 1 - (p === A || p === B ? v0 : v0 + .17)]; for (const T of q) G.tri(T, L.SHINGLE, T.map(uv), 1, t); }
  }
  box(X, RI + .16, Z, SHED.w + .9, .05, .34, L.PLANKS, 1, { grain: 'x', tint: .7 });
  // back wall of wide boards and a low side wall, so the front stays open
  for (let x = -W; x < W - .01; x += .29) { const h = 2.15 + rr(-.05, .05); box(X + x + .145, h / 2, Z - D - .06, .275, h, .035, L.PLANKS, .9, { grain: 'cyl', tint: rr(.7, 1) }, [0, 0, rr(-.008, .008)]); } solid(X - W, -.3, Z - D - .2, X + W, 2.2, Z - D + .03);
  for (let z = -D; z < D - .01; z += .29) { const h = 1.1 + rr(-.04, .04); box(X - W - .1, h / 2, Z + z + .145, .035, h, .275, L.PLANKS, .9, { grain: 'cyl', tint: rr(.7, 1) }); } solid(X - W - .2, -.3, Z - D, X - W, 1.12, Z + D);
  // ---- the sawmill: rails, log carriage with a half sawn log, and a big circular blade
  const sz = Z + .15, bx = X - 1.35; for (const s of [-1, 1]) { box(X - 2.0, .34, sz + s * .34, 5.6, .07, .06, L.STEEL, 1.4, { tint: .7 }); for (let x = -4.6; x < 1; x += 1.05) box(X + x, .15, sz + s * .34, .12, .32, .12, L.TIMBER, 1.4, { grain: 'cyl', tint: .8 }); }
  for (let x = -4.6; x < 1; x += 1.05) box(X + x, .07, sz, .14, .12, 1.0, L.TIMBER, 1.4, { grain: 'z', tint: .75 });
  box(X - 3.15, .47, sz, 2.5, .11, .80, L.PLANKS, 1, { grain: 'x', tint: .85 }); for (const x of [-4.2, -2.1]) for (const s of [-1, 1]) cyl(X + x, .40, sz + s * .34, .075, .075, .05, 10, L.STEEL, 3, { tint: .6 }, [Math.PI / 2, 0, 0]);
  log(X - 3.15, .78, sz - .12, .27, 2.35, 'x'); box(X - 3.15, .80, sz + .135, 2.30, .46, .03, L.WOOD, .8, { grain: 'x' }); for (const x of [-4.1, -2.2]) { box(X + x, .72, sz - .42, .07, .45, .07, L.STEEL, 2, { tint: .55 }); box(X + x, .95, sz - .30, .05, .05, .26, L.STEEL, 2, { tint: .55 }); }
  solid(X - 4.5, -.2, sz - .5, X - 1.9, 1.05, sz + .4);
  { const r = .56, k = 36, c = V3(bx, .62, sz + .19), th = .012, P = (a, q, s) => V3(c.x + Math.cos(a) * q, c.y + Math.sin(a) * q, c.z + s * th); for (let i = 0; i < k; i++) { const a = i / k * 6.28318, b = (i + 1) / k * 6.28318; for (const s of [-1, 1]) { const T = (p) => G.tri(s > 0 ? p : [p[0], p[2], p[1]], L.BLADE, p.map(v => [v.x * 1.5, v.y * 1.5]), 1, .85); T([P(a, .0, s), P(a, r, s), P(b, r, s)]); T([P(a, r, s), P(a + .02, r + .06, s), P(b, r, s)]); } } }
  cyl(bx, .62, sz + .19, .09, .09, .10, 10, L.STEEL, 3, { tint: .5 }, [Math.PI / 2, 0, 0]); cyl(bx, .62, sz + .62, .035, .035, .85, 8, L.STEEL, 3, { tint: .7 }, [Math.PI / 2, 0, 0]); cyl(bx, .62, sz + .98, .24, .24, .10, 14, L.STEEL, 2, { tint: .55 }, [Math.PI / 2, 0, 0]); for (const z of [.42, .84]) { box(bx, .30, sz + z, .30, .62, .10, L.TIMBER, 1.3, { grain: 'cyl', tint: .8 }); box(bx, .64, sz + z, .18, .13, .13, L.STEEL, 2, { tint: .5 }); }
  box(bx + .75, .26, sz + 1.15, .62, .52, .46, L.STEEL, 1.1, { tint: .55 }); cyl(bx + .75, .60, sz + 1.12, .15, .15, .5, 12, L.STEEL, 2, { tint: .7 }, [0, 0, Math.PI / 2]); cyl(bx + .62, .85, sz + 1.25, .035, .035, .55, 7, L.STEEL, 3, { tint: .45 }); for (const y of [.36, .86]) box(bx + .38, y > .5 ? .76 : .50, sz + 1.03, .82, .02, .09, L.LEATHER, 3, { tint: .5 });
  solid(bx - .62, -.2, sz + .05, bx + .62, 1.2, sz + 1.05); solid(bx + .4, -.2, sz + .9, bx + 1.1, .9, sz + 1.4); solid(X - 1.9, -.2, sz - .42, X + .8, .42, sz + .42);
  const pile = (x, z, r, h) => { for (let i = 0; i < 11; i++) { const a = i / 11 * 6.28318, b = (i + 1) / 11 * 6.28318, q = t => r * (.85 + .25 * n3(Math.cos(t) * 2, x, Math.sin(t) * 2)), y = groundH(x, z) - .02; const p = [V3(x, y + h, z), V3(x + Math.sin(a) * q(a), y, z + Math.cos(a) * q(a)), V3(x + Math.sin(b) * q(b), y, z + Math.cos(b) * q(b))]; G.tri(p, L.WOOD, p.map(v => [v.x * 2.3 + v.z, v.z * 2.3]), 1, rr(.9, 1.08)); } }; pile(bx + .15, sz - .75, .75, .34); pile(bx - .5, sz + .75, .45, .18); pile(X + .3, sz + .1, .42, .14);
  // stacks of sawn boards on stickers, and a deck of logs waiting outside
  const stack = (x, y, z, n, m, l, dir) => { for (let i = 0; i < n; i++) { for (let k = 0; k < m; k++) { const o = (k - (m - 1) / 2) * .235, q = rr(-.05, .05), c = { grain: dir, tint: rr(.82, 1.05) }; dir === 'x' ? box(x + q, y + .07 + i * .085, z + o, l, .05, .215, L.WOOD, .8, c) : box(x + o, y + .07 + i * .085, z + q, .215, .05, l, L.WOOD, .8, c); } for (const s of [-.38, .38]) dir === 'x' ? box(x + s * l, y + .025 + i * .085, z, .05, .035, m * .235, L.PLANKS, 1) : box(x, y + .025 + i * .085, z + s * l, m * .235, .035, .05, L.PLANKS, 1); } const a = dir === 'x' ? [l / 2, m * .118] : [m * .118, l / 2]; solid(x - a[0], y - .2, z - a[1], x + a[0], y + n * .085 + .02, z + a[1]); };
  stack(X - 3.2, 0, Z - 1.85, 11, 4, 2.7, 'x'); stack(X - .15, 0, Z - 1.95, 6, 4, 2.2, 'x'); stack(X - 7.1, 0, Z + .4, 8, 4, 3.0, 'z');
  for (const [y, n] of [[.24, 5], [.68, 4], [1.12, 3]]) for (let i = 0; i < n; i++) log(X - 8.9 + (i - (n - 1) / 2) * .53, y, Z - .1 + rr(-.1, .1), .25 + rr(-.02, .02), 3.4, 'z', L.BARK, rr(.85, 1.1)); solid(X - 10.3, -.3, Z - 1.9, X - 7.6, 1.1, Z + 1.7);
  // ---- workbench with a vise, tools on the wall above it, a stool and a crate
  const wx = X + 3.05, wz = Z - D + .52, TH = .92; for (let i = 0; i < 4; i++) box(wx, TH, wz - .30 + i * .20, 2.7, .085, .195, L.PLANKS, .8, { grain: 'x', tint: rr(1.05, 1.25) }); for (const x of [-1.2, 1.2]) for (const z of [-.3, .3]) box(wx + x, TH / 2 - .02, wz + z, .12, TH, .12, L.TIMBER, 1.3, { grain: 'cyl', tint: .9 }); box(wx, .76, wz + .34, 2.5, .15, .045, L.PLANKS, .9, { grain: 'x' }); box(wx, .27, wz, 2.5, .04, .68, L.PLANKS, .9, { grain: 'x', tint: .85 }); solid(wx - 1.35, -.2, wz - .42, wx + 1.35, TH + .05, wz + .42);
  const vx = wx - .98, vy = TH + .04, vz = wz + .30; box(vx, vy + .05, vz, .16, .10, .20, L.STEEL, 3, { tint: .5 }); box(vx, vy + .15, vz - .02, .20, .12, .07, L.STEEL, 3, { tint: .6 }); box(vx, vy + .15, vz + .12, .20, .12, .06, L.STEEL, 3, { tint: .6 }); cyl(vx, vy + .11, vz + .22, .018, .018, .22, 7, L.STEEL, 3, {}, [Math.PI / 2, 0, 0]); cyl(vx, vy + .11, vz + .32, .010, .010, .24, 6, L.STEEL, 3, {}, [0, 0, .5]);
  box(wx + .25, TH + .065, wz + .10, .85, .045, .20, L.WOOD, 1, { grain: 'x' }, [0, .12, 0]); box(wx + .95, TH + .06, wz + .05, .035, .035, .34, L.HANDLE, 3, { grain: 'z' }, [0, .7, 0]); box(wx + .84, TH + .075, wz - .08, .15, .06, .055, L.STEEL, 3, { tint: .6 }, [0, .7, 0]); cyl(wx - .45, TH + .11, wz - .18, .055, .05, .14, 9, L.STEEL, 3, { tint: .75 }); for (let i = 0; i < 4; i++) cyl(wx - .45 + rr(-.025, .025), TH + .20, wz - .18 + rr(-.025, .025), .006, .006, .18, 5, [L.HANDLE, L.CLOTH][i % 2], 4, {}, [rr(-.2, .2), 0, rr(-.2, .2)]);
  const wy = 1.62, bz = Z - D - .02; { const p = [V3(wx - .95, wy + .08, bz), V3(wx - .95, wy - .06, bz), V3(wx - .15, wy - .13, bz), V3(wx - .15, wy + .10, bz)], u = p.map(v => [v.x, v.y]); G.tri([p[0], p[1], p[2]], L.BLADE, [u[0], u[1], u[2]], 1, .9); G.tri([p[0], p[2], p[3]], L.BLADE, [u[0], u[2], u[3]], 1, .9); box(wx - .05, wy - .02, bz + .01, .22, .20, .035, L.HANDLE, 3, { grain: 'cyl' }); }
  for (const [x, h, k] of [[.35, .42, 0], [.62, .36, 1], [.88, .46, 2]]) { box(wx + x, wy - .02, bz + .015, .035, h, .03, L.HANDLE, 3, { grain: 'cyl' }); if (k === 1) cyl(wx + x, wy + .2, bz + .02, .05, .05, .15, 8, L.TIMBER, 3, {}, [0, 0, Math.PI / 2]); else box(wx + x + (k ? .03 : 0), wy + h / 2, bz + .02, k ? .17 : .15, k ? .11 : .05, .04, k ? L.STEEL : L.STEEL, 3, { tint: .65 }); } box(wx, wy + .36, bz + .06, 2.5, .035, .18, L.PLANKS, 1, { grain: 'x' }); for (let i = 0; i < 6; i++) cyl(wx - 1.05 + i * .38, wy + .44 + (i % 2) * .02, bz + .07, .05, .05, .13 + (i % 2) * .04, 8, [L.STEEL, L.CLOTH, L.STRAW][i % 3], 2, { tint: .8 });
  cyl(wx + .2, .56, wz + .95, .19, .17, .05, 9, L.PLANKS, 2, {}); for (let i = 0; i < 3; i++) { const a = i * 2.094; cyl(wx + .2 + Math.cos(a) * .13, .27, wz + .95 + Math.sin(a) * .13, .02, .024, .56, 6, L.TIMBER, 3, {}, [Math.sin(a) * .12, 0, -Math.cos(a) * .12]); }
  box(wx + 1.2, .22, wz + 1.3, .55, .42, .42, L.PLANKS, 1.4, { grain: 'x' }); solid(wx + .92, -.2, wz + 1.08, wx + 1.48, .44, wz + 1.52);
  // chopping block, and the rack that fills up as wood is collected
  { const cx = X + 4.0, cz = Z + D + 1.7; G.add(new THREE.CylinderGeometry(.33, .38, .52, 10, 1, true), M4(cx, .25, cz), L.BARK, .9, { grain: 'cyl', R, vary: .1 }); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28318, b = (i + 1) / 10 * 6.28318, p = [V3(cx, .51, cz), V3(cx + Math.sin(a) * .33, .51, cz + Math.cos(a) * .33), V3(cx + Math.sin(b) * .33, .51, cz + Math.cos(b) * .33)]; G.tri(p, L.RINGS, p.map(v => [.5 + (v.x - cx) / .7, .5 + (v.z - cz) / .7]), 1, 1); } solid(cx - .3, -.2, cz - .3, cx + .3, .51, cz + .3); for (let i = 0; i < 7; i++) log(cx + rr(.6, 1.5), .08, cz + rr(-.6, .7), rr(.06, .09), .42, R() < .5 ? 'x' : 'z', R() < .5 ? L.BIRCH : L.BARK); }
  const kx = X + W + 1.25, kz = Z - .2; for (const z of [-1.5, 1.5]) for (const x of [-.32, .32]) box(kx + x, .85, kz + z, .09, 1.8, .09, L.TIMBER, 1.4, { grain: 'cyl' }); for (const x of [-.32, .32]) box(kx + x, .10, kz, .09, .10, 3.1, L.TIMBER, 1.4, { grain: 'z' }); solid(kx - .42, -.2, kz - 1.56, kx + .42, 1.75, kz + 1.56);
  const Rk = new Geo(), keep = [G.p, G.n, G.u, G.d]; [G.p, G.n, G.u, G.d] = [Rk.p, Rk.n, Rk.u, Rk.d]; log(0, 0, 0, .105, .78, 'x'); [G.p, G.n, G.u, G.d] = keep; const rack = new THREE.InstancedMesh(Rk.build(), mat, 91); let n = 0; for (let row = 0; row < 7; row++) for (let i = 0; i < 13; i++) { rack.setMatrixAt(n++, M4(kx + rr(-.03, .03), .26 + row * .205, kz - 1.34 + i * .222 + (row % 2) * .02, rr(0, 6), 0, 0, 1, rr(.88, 1), rr(.88, 1))); } rack.castShadow = rack.receiveShadow = true; rack.frustumCulled = false; rack.count = 0;
  // two lanterns on the tie beams
  const lamps = [V3(X + W / 3 + .02, EV - .42, Z + .55), V3(X - W / 3, EV - .42, Z + .9)]; for (const l of lamps) { cyl(l.x, l.y - .12, l.z, .06, .075, .035, 8, L.STEEL, 3, { tint: .5 }); G.add(new THREE.ConeGeometry(.085, .07, 8), M4(l.x, l.y + .13, l.z), L.STEEL, 3, { tint: .5, R }); cyl(l.x, l.y + .26, l.z, .006, .006, .24, 4, L.STEEL, 3, { tint: .4 }); }
  for (let i = 0; i < G.p.length; i += 9) { const x = (G.p[i] + G.p[i + 3] + G.p[i + 6]) / 3, y = (G.p[i + 1] + G.p[i + 4] + G.p[i + 7]) / 3, z = (G.p[i + 2] + G.p[i + 5] + G.p[i + 8]) / 3, in_ = Math.min(SHED.w / 2 + .3 - Math.abs(x - X), SHED.d / 2 + .3 - Math.abs(z - Z)), roof = RI + .1 - (RI - EV) * Math.abs(z - Z) / (SHED.d / 2); if (in_ > 0 && y < roof) { const a = 1 - .42 * Math.min(1, in_ / 1.6) - .22 * Math.max(0, -(z - Z) / D); for (let k = 0; k < 3; k++) G.d[i + k * 3 + 1] = Math.max(.38, a); } }   // shade under the roof
  const g = new THREE.Group(), a = new THREE.Mesh(G.build(), matD); a.castShadow = a.receiveShadow = true; g.add(a, rack); const glow = new THREE.MeshBasicMaterial({ color: 0xffc56b }); for (const l of lamps) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.045, .055, .17, 8), glow); m.position.copy(l); g.add(m); }
  return { group: g, colliders: col, lamps, rack, bench: V3(wx, 1, wz) };
}

function tuftGeo(lay, seed) { const G = new Geo(), R = rng(seed); for (let i = 0; i < 8; i++) { const a = R() * 6.283, h = .5 + R() * .6, b = .12 + R() * .35, x = (R() - .5) * .3, z = (R() - .5) * .3; G.strip([new THREE.Vector3(x, -.05, z), new THREE.Vector3(x + Math.cos(a) * b * .35, h * .6, z + Math.sin(a) * b * .35), new THREE.Vector3(x + Math.cos(a) * b, h, z + Math.sin(a) * b)], .022 + R() * .016, lay, new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)), .85 + R() * .5); } for (let i = 0; i < G.n.length; i += 3) { G.n[i] *= .3; G.n[i + 1] = .95; G.n[i + 2] *= .3; } return G.build(); }

export function buildPlants(mat, matGrass, trees) {
  const g = new THREE.Group(), R = rng(77), P = V3(), Qn = new THREE.Quaternion(), S = V3(), Y = V3(0, 1, 0), M = new THREE.Matrix4();
  const put = (geo, m_, max, gen, shadow) => { const all = []; for (let t = 0; t < max * 14 && all.length < max; t++) { const q = gen(); if (!q) continue; P.set(q.x, groundH(q.x, q.z) - (q.d || .02), q.z); Qn.setFromAxisAngle(Y, R() * 6.283); S.set(q.s * (.85 + R() * .3), q.s, q.s * (.85 + R() * .3)); all.push({ x: q.x, z: q.z, m: M.compose(P, Qn, S).clone() }); }
    return squares(all, 40).map(l => { const m = new THREE.InstancedMesh(geo, m_, l.length); l.forEach((q, i) => m.setMatrixAt(i, q.m)); m.userData.full = l.length; m.castShadow = !!shadow; m.receiveShadow = true; m.computeBoundingSphere(); g.add(m); return m; }); };
  const gr = (lo, hi, want) => () => { const a = R() * 6.283, r = lo + (hi - lo) * R(), x = Math.cos(a) * r, z = Math.sin(a) * r; if (inShed(x, z, .9) || onPath(x, z) || (want && groundLayer(x, z) !== L.GRASS && R() < .8)) return null; return { x, z, s: .28 + R() * .45 }; };
  const fern = new Geo(), rf = rng(8); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + rf() * .4, l = .6 + rf() * .35, d = V3(Math.cos(a), 0, Math.sin(a)); fern.strip([V3(0, 0, 0), V3(d.x * l * .35, .42, d.z * l * .35), V3(d.x * l * .8, .48, d.z * l * .8), V3(d.x * l * 1.15, .25, d.z * l * 1.15)], .10, L.PINE, V3(-d.z, .25, d.x), 1.5 + rf() * .5); } for (let i = 0; i < fern.n.length; i += 3) { fern.n[i] *= .4; fern.n[i + 1] = .9; fern.n[i + 2] *= .4; }
  const rock = new Geo(); rock.add(new THREE.DodecahedronGeometry(1, 0), M4(0, .2, 0, 0, 0, 0, 1, .7, .85), L.ROCK, .5, { R, jit: .35, vary: .25 });
  const grass = [...put(tuftGeo(L.GRASS, 2), matGrass, 2300, gr(5, 30, 1)), ...put(tuftGeo(L.STRAW, 1), matGrass, 700, gr(6, 34, 1)), ...put(tuftGeo(L.GRASS, 5), matGrass, 1500, gr(28, 80, 1)), ...put(fern.build(), matGrass, 800, () => { const q = gr(16, 85, 0)(); return q && groundLayer(q.x, q.z) === L.FOREST ? { ...q, s: .7 + R() * .7 } : null; })];
  put(rock.build(), mat, 90, () => { const q = gr(15, 95, 0)(); return q && !trees.some(t => Math.hypot(t.x - q.x, t.z - q.z) < 1.6) ? { ...q, s: .15 + R() ** 3 * .9, d: .1 } : null; }, true);
  // distant trees beyond the edge of the walkable forest: cheap cones
  const G = new Geo(), r2 = rng(3); for (let i = 0; i < 4; i++) { const r = .24 - .045 * i, h = .36 - .03 * i, y = .14 + i * .2, k = 7, tip = V3(0, y + h, 0), c = [...Array(k)].map((_, j) => { const a = (j + r2() * .35) / k * 6.283 + i; return V3(Math.cos(a) * r, y - r2() * .035, Math.sin(a) * r); }); for (let j = 0; j < k; j++) { const t = .85 + r2() * .35; G.tri([c[(j + 1) % k], c[j], tip], L.PINE, [[0, 0], [.5, 0], [.25, .7]], 1, [t * 1.2, t * 1.2, t * .7]); } } G.add(new THREE.CylinderGeometry(.02, .035, .3, 5), M4(0, .08, 0), L.BARK, 2, { grain: 'cyl', R: r2 });
  put(G.build(), mat, 1300, () => { const a = R() * 6.283, r = EDGE + 3 + 85 * R(), x = Math.cos(a) * r, z = Math.sin(a) * r; return fbm(x / 30, 5, z / 30, 2) < -.16 ? null : { x, z, s: 9 + R() * 6, d: .3 }; });
  return { group: g, grass };
}

export function buildGround(mat) {
  const g = new THREE.Group(), R = rng(9), part = (step, lo, hi) => { const G = new Geo(), N = Math.round(hi / step), n = Math.round(lo / step), J = (i, k) => { const x = i * step, z = k * step, e = Math.max(Math.abs(i), Math.abs(k)), q = e <= n || e >= N ? 0 : step * .38, X = x + n3(i * .77, 1, k * .77) * q, Z = z + n3(i * .77, 5, k * .77) * q; return V3(X, groundH(X, Z) - (n && e <= n ? .25 : 0), Z); }; for (let i = -N; i < N; i++) for (let k = -N; k < N; k++) { if (i >= -n && i < n && k >= -n && k < n) continue; const a = J(i, k), b = J(i + 1, k), c = J(i + 1, k + 1), d = J(i, k + 1); for (const T of [[a, d, c], [a, c, b]]) { const l = groundLayer((T[0].x + T[1].x + T[2].x) / 3, (T[0].z + T[1].z + T[2].z) / 3); G.tri(T, l, T.map(v => [v.x * .36, v.z * .36]), 1, .88 + R() * .24); } } const m = new THREE.Mesh(G.build(), mat); m.receiveShadow = true; g.add(m); }; part(1.25, 0, 50); part(6, 48, 240);
  const G = new Geo();
  const rings = 15, seg = 110, h = (a, r) => { const x = Math.cos(a) * r, z = Math.sin(a) * r, m = ss(205, 330, r) * ss(560, 420, r); return m * Math.max(0, 62 + 62 * ridge(x / 95, 1, z / 95, 4) + 26 * fbm(x / 60, 4, z / 60, 3)) + 6 - 12 * ss(215, 200, r); };
  const Pt = (i, k) => { const a = (k + (i % 2) * .5) / seg * 6.283185, r = 200 + i * 24 + 7 * n3(i * 3.1, k % seg * 1.7, 2); return new THREE.Vector3(Math.cos(a) * r, h(a, r), Math.sin(a) * r); };
  for (let i = 0; i < rings; i++) for (let k = 0; k < seg; k++) { const a = Pt(i, k), b = Pt(i + 1, k), c = Pt(i + 1, k + 1), d = Pt(i, k + 1), T = (p, q, r) => { const n = q.clone().sub(p).cross(r.clone().sub(p)).normalize(), y = (p.y + q.y + r.y) / 3, l = y > 70 + R() * 14 && n.y > .45 ? L.SNOW : y < 14 + R() * 34 && n.y > .42 ? L.GRASS : L.ROCK; G.tri([p, q, r], l, [p, q, r].map(v => l === L.GRASS ? [v.x * .05, v.z * .05] : [Math.atan2(p.z, p.x) * 9 + (v.x * -Math.sin(Math.atan2(p.z, p.x)) + v.z * Math.cos(Math.atan2(p.z, p.x))) * .035, Math.hypot(v.x, v.z) * .02 + v.y * .04]), 1, .85 + R() * .3); }; if (i % 2) { T(a, d, b); T(b, d, c); } else { T(a, d, c); T(a, c, b); } }
  g.add(new THREE.Mesh(G.build(), mat)); return g;
}

export function buildSky() {
  const u = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, cloud: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, sun: { value: new THREE.Vector3(0, 1, 0) }, t: { value: 0 }, star: { value: 0 } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `
varying vec3 d; uniform vec3 top,hor,cloud,sunC,sun; uniform float t,star;
float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y);} 
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);} 
float fb(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*vn(p); p=p*2.03+17.; a*=.5; } return s; }
void main(){ vec3 n=normalize(d); float y=max(n.y,0.); vec3 c=mix(hor,top,1.-exp(-y*4.2)); float s=max(dot(n,sun),0.);
 c+=sunC*(pow(s,900.)*6.+pow(s,40.)*.22+pow(s,6.)*.07); if(star>0.){ vec2 q=n.xz/(n.y+.35)*70.; float r=h2(floor(q)); c+=star*step(.992,r)*(1.-smoothstep(.0,.35,length(fract(q)-.5)))*step(0.,n.y); }
 vec2 p=n.xz/(y+.14)*.75+t*.004; float k=smoothstep(.52,.80,fb(p+fb(p*1.7)*.5))*smoothstep(0.,.12,n.y)*.85; c=mix(c,cloud*(1.+.35*pow(s,3.)),k);
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}` })); m.frustumCulled = false; m.renderOrder = -10; return m;
}
