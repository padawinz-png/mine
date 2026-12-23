// Everything that is not diggable rock: mine entrance, supports, trees, grass, far terrain, sky.
import * as THREE from 'three';
import { L, ZE, TEND, tunnelX, groundH, World } from './world.js';
import { fbm, ridge, ss, rng, n3 } from './noise.js';
const M4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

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
  bakeSky(world) { for (let i = 0; i < this.p.length; i += 9) { const c = [0, 1, 2].map(k => (this.p[i + k] + this.p[i + 3 + k] + this.p[i + 6 + k]) / 3), a = Math.max(world.sky(c[0], c[1], c[2], this.n[i], this.n[i + 1], this.n[i + 2]), 0); for (let k = 0; k < 3; k++) this.d[i + k * 3 + 1] = a; } return this; }
  build() { return buildGeo(this.p, this.n, this.u, this.d); }
}
export function buildGeo(p, n, u, d) { const g = new THREE.BufferGeometry(), F = a => a instanceof Float32Array ? a : new Float32Array(a); g.setAttribute('position', new THREE.BufferAttribute(F(p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(F(n), 3)); g.setAttribute('auv', new THREE.BufferAttribute(F(u), 2)); g.setAttribute('adat', new THREE.BufferAttribute(F(d), 3)); g.computeBoundingSphere(); return g; }

export function buildEntrance(world, mat, matD) {
  const G = new Geo(), S = new Geo(), R = rng(5), col = [], rr = (a, b) => a + (b - a) * R(), V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const box = (x, y, z, w, h, d, lay, s, o = {}, r = [0, 0, 0]) => G.add(new THREE.BoxGeometry(w, h, d, 1, 1, 1), M4(x, y, z, ...r), lay, s, { vary: .12, R, ...o });
  const solid = (x0, y0, z0, x1, y1, z1, kind) => col.push({ min: [x0, y0, z0], max: [x1, y1, z1], kind });
  // two big weathered round posts with iron bolts, and the log lintel
  for (const s of [-1, 1]) {
    const x = s * 1.62, g = new THREE.CylinderGeometry(.27, .34, 3.1, 10, 5); G.add(g, M4(x, 1.45, ZE + .42, 0, s, s * .015), L.TIMBER, 1.5, { grain: 'cyl', vary: .14, jit: .035, R }); solid(x - .3, -.2, ZE + .1, x + .3, 3, ZE + .74, 'wood');
    for (const y of [1.05, 2.05]) box(x + .02, y, ZE + .735, .10, .10, .09, L.STEEL, 3, { tint: .55 }, [0, 0, .4]);
  }
  G.add(new THREE.CylinderGeometry(.25, .29, 4.9, 9, 6), M4(0, 3.12, ZE + .40, 0, 0, Math.PI / 2 + .012), L.TIMBER, 1.5, { grain: 'cyl', tint: .74, vary: .16, jit: .05, R }); solid(-2.4, 2.86, ZE + .1, 2.4, 3.4, ZE + .7, 'wood');
  // plank ceiling, inner square frame, open plank door against the right wall
  for (let i = 0; i < 6; i++) box(0, 2.84 + rr(-.01, .01), ZE + .12 - i * .29, 2.9, .07, .27, L.PLANKS, .9, { grain: 'x', tint: rr(.6, .85) });
  for (const s of [-1, 1]) { box(s * 1.24, 1.35, ZE - 1.45, .22, 2.9, .24, L.TIMBER, .8, { grain: 'cyl', tint: .72 }); solid(s * 1.24 - .11, -.2, ZE - 1.57, s * 1.24 + .11, 2.8, ZE - 1.33, 'wood'); }
  box(0, 2.72, ZE - 1.45, 2.75, .24, .26, L.TIMBER, .8, { grain: 'x', tint: .7 });
  for (let i = 0; i < 5; i++) box(1.23, 1.3, ZE - .02 - i * .245, .075, 2.55, .235, L.PLANKS, 1.05, { grain: 'cyl', tint: rr(.75, 1.05) });
  for (const y of [.55, 2.05]) box(1.185, y, ZE - .5, .03, .09, 1.15, L.STEEL, 2, { tint: .5 }); solid(1.17, -.2, ZE - 1.3, 1.35, 2.7, ZE + .12, 'wood');
  // fitted stone wall either side
  for (const s of [-1, 1]) {
    for (let y = -.05; y < 3.9;) { const h = rr(.36, .50); let x = 1.92 + rr(-.05, .1); while (x < 6.3) { const w = rr(.38, 1.0), hh = h * rr(.85, 1.35), l = R() < .08 ? L.GRASS : R() < .3 ? L.FRESH : L.ROCK; S.add(new THREE.DodecahedronGeometry(1, 0), M4(s * (x + w / 2), y + h / 2, ZE + .06 + rr(-.08, .10) - y * .03, rr(-.2, .2), rr(-.25, .25), rr(-.22, .22), w * .66, hh * .74, .42), l, .5, { tint: l === L.GRASS ? .5 : rr(.62, 1.02), vary: .22, jit: .22, R }); x += w * .90; } y += h * .90; }
    solid(Math.min(s * 1.9, s * 6.3), -.3, ZE - .4, Math.max(s * 1.9, s * 6.3), 3.9, ZE + .42, 'stone');
  }
  // stone lintel course above the log
  for (let x = -2.3; x < 2.3;) { const w = rr(.5, .95); S.add(new THREE.DodecahedronGeometry(1, 0), M4(x + w / 2, 3.72, ZE - .02, rr(-.1, .1), 0, rr(-.1, .1), w * .6, .36, .42), R() < .35 ? L.GRASS : L.ROCK, .5, { tint: rr(.65, .95), vary: .2, jit: .25, R }); x += w * .95; }
  solid(-2.4, 3.4, ZE - .4, 2.4, 4.05, ZE + .4, 'stone');
  // boulder by the right post, pebbles, sticks and dry leaves on the path
  S.add(new THREE.DodecahedronGeometry(1, 0), M4(1.75, .20, ZE + 2.15, .2, .5, .1, .58, .36, .42), L.FRESH, .6, { vary: .2, jit: .28, R }); solid(1.25, -.2, ZE + 1.8, 2.25, .5, ZE + 2.5, 'stone');
  for (let i = 0; i < 130; i++) { const z = ZE + rr(-17, 11), x = tunnelX(z) + rr(-1, 1) * (z > ZE ? 4 : 1.2), q = rr(.025, .10); S.add(new THREE.DodecahedronGeometry(1, 0), M4(x, Math.max(0, groundH(x, z)) + q * .2, z, rr(0, 3), rr(0, 3), 0, q * 1.3, q * .8, q), R() < .5 ? L.ROCK : L.FRESH, 1, { vary: .3, jit: .3, R, tint: rr(.7, 1.1) }); }
  for (let i = 0; i < 16; i++) { const z = ZE + rr(.8, 8), x = rr(-3.4, 3.4); G.add(new THREE.CylinderGeometry(.008, .02, rr(.3, 1), 5), M4(x, groundH(x, z) + .04, z, Math.PI / 2, 0, rr(0, 6)), L.TIMBER, 2, { grain: 'cyl', tint: .55, R }); }
  // mine supports with lanterns
  const lamps = [];
  for (const [i, z] of [ZE - 5.2, ZE - 9.6, ZE - 14].entries()) {
    const x = tunnelX(z), a = -Math.atan((tunnelX(z - .5) - tunnelX(z + .5))); for (const s of [-1, 1]) { G.add(new THREE.CylinderGeometry(.12, .14, 2.7, 7, 3), M4(x + s * 1.12, 1.2, z, 0, a, s * .05), L.TIMBER, .8, { grain: 'cyl', tint: .8, vary: .15, jit: .05, R }); solid(x + s * 1.12 - .13, -.2, z - .13, x + s * 1.12 + .13, 2.5, z + .13, 'wood'); }
    G.add(new THREE.CylinderGeometry(.13, .13, 2.75, 7, 3), M4(x, 2.42, z, 0, a, Math.PI / 2), L.TIMBER, .8, { grain: 'cyl', tint: .7, vary: .15, jit: .05, R });
    const lx = x + (i % 2 ? .62 : -.62), ly = 2.02, lz = z + .2; G.add(new THREE.CylinderGeometry(.06, .075, .035, 8), M4(lx, ly - .12, lz), L.STEEL, 3, { tint: .5 }); G.add(new THREE.ConeGeometry(.085, .07, 8), M4(lx, ly + .13, lz), L.STEEL, 3, { tint: .5 }); G.add(new THREE.CylinderGeometry(.006, .006, .2, 4), M4(lx, ly + .24, lz), L.STEEL, 3, { tint: .4 }); lamps.push(new THREE.Vector3(lx, ly, lz));
  }
  // dry grass spilling over the lintel, green fronds behind it, weeds at the foot
  const D = new Geo();
  for (let i = 0; i < 2600; i++) {
    const wide = R() < .35, x = wide ? rr(-6.2, 6.2) : rr(-2.9, 2.9), a = rr(-.9, .9), o = rr(.25, .85), y = wide ? 3.95 : 3.55 + rr(-.15, .35), z = ZE + rr(-.35, .3), dr = R() < .55 ? rr(.3, .95) : -rr(.1, .6), P = V3(x, y, z), pts = [P, V3(x + Math.sin(a) * o * .35, y + rr(.08, .28), z + o * .45), V3(x + Math.sin(a) * o * .75, y - dr * .3, z + o * .75), V3(x + Math.sin(a) * o, y - dr, z + o * rr(.75, .95))];
    D.strip(pts, rr(.008, .017), L.STRAW, V3(Math.cos(a), 0, -Math.sin(a)), rr(.75, 1.25));
  }
  for (let i = 0; i < 900; i++) { const x = rr(-6, 6), z = ZE + rr(-2.2, .1), y = 4.0 + rr(-.2, .2), a = rr(0, 6.28), h = rr(.4, 1.15), b = rr(.1, .5); D.strip([V3(x, y, z), V3(x + Math.cos(a) * b * .3, y + h * .6, z + Math.sin(a) * b * .3), V3(x + Math.cos(a) * b, y + h, z + Math.sin(a) * b)], rr(.010, .024), R() < .5 ? L.GRASS : L.STRAW, V3(-Math.sin(a), 0, Math.cos(a)), rr(.8, 1.4)); }
  for (let i = 0; i < 360; i++) { const s = R() < .5 ? -1 : 1, x = s * rr(1.35, 5.8), z = ZE + rr(.6, 1.3), a = rr(0, 6.28), h = rr(.12, .5), b = rr(.05, .22), y = groundH(x, z) - .03; D.strip([V3(x, y, z), V3(x + Math.cos(a) * b * .4, y + h * .65, z + Math.sin(a) * b * .4), V3(x + Math.cos(a) * b, y + h, z + Math.sin(a) * b)], rr(.006, .016), R() < .6 ? L.GRASS : L.STRAW, V3(-Math.sin(a), 0, Math.cos(a)), rr(.9, 1.4)); }
  for (let i = 0; i < 260; i++) { const x = rr(-4.5, 4.5), z = ZE + rr(.6, 9), y = groundH(x, z) + .03, a = rr(0, 6.28), l = rr(.04, .1); D.strip([V3(x, y, z), V3(x + Math.cos(a) * l, y + .015, z + Math.sin(a) * l), V3(x + Math.cos(a) * 2 * l, y, z + Math.sin(a) * 2 * l)], l * .32, L.STRAW, V3(-Math.sin(a), .2, Math.cos(a)), rr(.45, .9)); }
  const g = new THREE.Group(), a = new THREE.Mesh(G.bakeSky(world).build(), mat), b = new THREE.Mesh(S.bakeSky(world).build(), mat), c = new THREE.Mesh(D.build(), matD); for (const m of [a, b, c]) { m.castShadow = m.receiveShadow = true; g.add(m); }
  const glow = new THREE.MeshBasicMaterial({ color: 0xffc56b }); for (const l of lamps) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.045, .055, .17, 8), glow); m.position.copy(l); g.add(m); }
  return { group: g, colliders: col, lamps };
}

function pineGeo() { const G = new Geo(), R = rng(3); G.add(new THREE.CylinderGeometry(.03, .06, .4, 6), M4(0, .1, 0), L.TIMBER, 2, { grain: 'cyl', tint: .45 }); const n = 4; for (let i = 0; i < n; i++) { const r = .235 - .045 * i, h = .36 - .03 * i, y = .16 + i * .19, k = 7, tip = new THREE.Vector3(0, y + h, 0), c = []; for (let j = 0; j < k; j++) { const a = (j + R() * .35) / k * 6.283 + i; c.push(new THREE.Vector3(Math.cos(a) * r * (.88 + R() * .24), y - R() * .035, Math.sin(a) * r * (.88 + R() * .24))); } for (let j = 0; j < k; j++) { const a = c[j], b = c[(j + 1) % k], t = .85 + R() * .35; G.tri([b, a, tip], L.PINE, [[0, 0], [.5, 0], [.25, .7]], 1, [t * 1.2, t * 1.2, t * .7]); G.tri([a, b, new THREE.Vector3(0, y + h * .25, 0)], L.PINE, [[0, 0], [.5, 0], [.25, .4]], .5, .45); } } return G.build(); }
function tuftGeo(lay, seed) { const G = new Geo(), R = rng(seed); for (let i = 0; i < 8; i++) { const a = R() * 6.283, h = .5 + R() * .6, b = .12 + R() * .35, x = (R() - .5) * .3, z = (R() - .5) * .3; G.strip([new THREE.Vector3(x, -.05, z), new THREE.Vector3(x + Math.cos(a) * b * .35, h * .6, z + Math.sin(a) * b * .35), new THREE.Vector3(x + Math.cos(a) * b, h, z + Math.sin(a) * b)], .022 + R() * .016, lay, new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)), .85 + R() * .5); } for (let i = 0; i < G.n.length; i += 3) { G.n[i] *= .3; G.n[i + 1] = .95; G.n[i + 2] *= .3; } return G.build(); }

export function buildPlants(world, matTree, matGrass) {
  const g = new THREE.Group(), R = rng(77), decor = [], P = new THREE.Vector3(), Qn = new THREE.Quaternion(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4();
  const put = (geo, mat, max, gen, shadow, inGridTrack) => { const m = new THREE.InstancedMesh(geo, mat, max); let n = 0; for (let t = 0; t < max * 14 && n < max; t++) { const q = gen(); if (!q) continue; P.set(q.x, q.y, q.z); Qn.setFromAxisAngle(Y, R() * 6.283); S.set(q.s * (.85 + R() * .3), q.s, q.s * (.85 + R() * .3)); m.setMatrixAt(n, M.compose(P, Qn, S)); if (Math.abs(q.x) < 60 && Math.abs(q.z) < 60) decor.push({ m, i: n, x: q.x, y: q.y, z: q.z }); n++; } m.count = n; m.userData.full = n; m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; g.add(m); return m; };
  const clear = (x, z) => z > ZE - 8 && Math.abs(x) < 8 + Math.max(0, z - ZE) * .35 && z < 95;
  const surf = (x, z) => { let y = world.height(x, z) + 1.5; if (Math.abs(x) < 59 && Math.abs(z) < 59) { if (world.at(x, y, z) > 0) return null; for (let i = 0; i < 40; i++) { y -= .12; if (world.at(x, y, z) > 0) return y; } return null; } return groundH(x, z) - .05; };
  const slope = (x, z) => Math.hypot(world.height(x + .7, z) - world.height(x - .7, z), world.height(x, z + .7) - world.height(x, z - .7)) / 1.4;
  const trees = put(pineGeo(), matTree, 900, () => { const a = R() * 6.283, r = 40 + 130 * R() ** 1.2, x = Math.cos(a) * r, z = Math.sin(a) * r; if (clear(x, z) || fbm(x / 22, 5, z / 22, 2) < -.12) return null; if (Math.abs(x) < 60 && Math.abs(z) < 60 && (world.height(x, z) > 13 || slope(x, z) > .8)) return null; const y = surf(x, z); return y === null ? null : { x, y: y - .15, z, s: 5 + R() * 5 }; }, true);
  const gr = near => () => { let x, z; if (near) { x = (R() - .5) * 40; z = ZE - 8 + R() * 38; } else { const a = R() * 6.283, r = 30 + 55 * R(); x = Math.cos(a) * r; z = Math.sin(a) * r; } if (Math.abs(x) < 2.6 + n3(x, 1, z) && z > ZE - 1) return null; if (Math.abs(x) < 6.6 && z < ZE + .9 && z > ZE - 1) return null; if (slope(x, z) > 1.1 || world.height(x, z) > 17) return null; const y = surf(x, z); return y === null ? null : { x, y, z, s: .35 + R() * .5 }; };
  const grass = [put(tuftGeo(L.STRAW, 1), matGrass, 1500, gr(1)), put(tuftGeo(L.GRASS, 2), matGrass, 1500, gr(1)), put(tuftGeo(L.STRAW, 4), matGrass, 900, gr(0)), put(tuftGeo(L.GRASS, 5), matGrass, 900, gr(0))];
  return { group: g, decor, trees, grass };
}

export function buildFar(mat) {
  const G = new Geo(), step = 6, N = 40, H = (x, z) => groundH(x, z) - ((Math.abs(x) <= 60 && Math.abs(z) <= 60) ? .35 : 0), R = rng(9), J = (i, k) => { const x = i * step, z = k * step, e = Math.abs(i) <= 10 && Math.abs(k) <= 10; const jx = e ? 0 : (n3(i * .7, 1, k * .7)) * 4, jz = e ? 0 : n3(i * .7, 5, k * .7) * 4; return new THREE.Vector3(x + jx, H(x + jx, z + jz), z + jz); };
  for (let i = -N; i < N; i++) for (let k = -N; k < N; k++) { if (i >= -9 && i < 9 && k >= -9 && k < 9) continue; const a = J(i, k), b = J(i + 1, k), c = J(i + 1, k + 1), d = J(i, k + 1), U = v => [v.x * .36, v.z * .36]; const t = () => .88 + R() * .24; G.tri([a, d, c], L.GRASS, [U(a), U(d), U(c)], 1, t()); G.tri([a, c, b], L.GRASS, [U(a), U(c), U(b)], 1, t()); }
  const rings = 15, seg = 110, h = (a, r) => { const x = Math.cos(a) * r, z = Math.sin(a) * r, m = ss(205, 330, r) * ss(560, 420, r); return m * Math.max(0, 62 + 62 * ridge(x / 95, 1, z / 95, 4) + 26 * fbm(x / 60, 4, z / 60, 3)) + 6 - 12 * ss(215, 200, r); };
  const Pt = (i, k) => { const a = (k + (i % 2) * .5) / seg * 6.283185, r = 200 + i * 24 + 7 * n3(i * 3.1, k % seg * 1.7, 2); return new THREE.Vector3(Math.cos(a) * r, h(a, r), Math.sin(a) * r); };
  for (let i = 0; i < rings; i++) for (let k = 0; k < seg; k++) { const a = Pt(i, k), b = Pt(i + 1, k), c = Pt(i + 1, k + 1), d = Pt(i, k + 1), T = (p, q, r) => { const n = q.clone().sub(p).cross(r.clone().sub(p)).normalize(), y = (p.y + q.y + r.y) / 3, l = y > 70 + R() * 14 && n.y > .45 ? L.SNOW : y < 14 + R() * 34 && n.y > .42 ? L.GRASS : L.ROCK; G.tri([p, q, r], l, [p, q, r].map(v => l === L.GRASS ? [v.x * .05, v.z * .05] : [Math.atan2(p.z, p.x) * 9 + (v.x * -Math.sin(Math.atan2(p.z, p.x)) + v.z * Math.cos(Math.atan2(p.z, p.x))) * .035, Math.hypot(v.x, v.z) * .02 + v.y * .04]), 1, .85 + R() * .3); }; if (i % 2) { T(a, d, b); T(b, d, c); } else { T(a, d, c); T(a, c, b); } }
  const m = new THREE.Mesh(G.build(), mat); m.receiveShadow = true; return m;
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
