// Builds models out of simple coloured or textured pieces, all in one geometry for the shared material.
// Every piece has a colour and a surface: a texture layer from world.js, or a plain one (32 paint, 34 chrome, 36 lamp, 37 matt).
import * as THREE from 'three';
import { rng } from './noise.js';
export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), MATT = 37, PAINT = 32, CHROME = 34, GLOW = 36;
const UP = V3(0, 1, 0), C = new Map(), col = c => { if (c.isColor) return c; if (!C.has(c)) C.set(c, new THREE.Color(c)); return C.get(c); };
export const M4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V3(sx, sy, sz));
// a round shape from a list of [radius, height]
const between = (a, b) => { const d = b.clone().sub(a), l = d.length(), m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), V3(1, 1, 1)); return [m, l]; };

// a box with worn edges, which catch the light
function soft(w, h, d) {
  const b = Math.min(.022, Math.min(w, h, d) * .16), H = [w / 2, h / 2, d / 2], P = [], N = [], sg = [-1, 1], put = (a, b, c, n) => { const g = b.clone().sub(a).cross(c.clone().sub(a)); if (g.dot(n[0]) < 0) { [b, c] = [c, b]; n = [n[0], n[2], n[1]]; } P.push(a, b, c); N.push(...n); }, four = (q, n) => { put(q[0], q[1], q[2], [n[0], n[1], n[2]]); put(q[0], q[2], q[3], [n[0], n[2], n[3]]); }, ax = i => V3(i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0), at = (i, si, j, sj, k, sk) => { const v = V3(); v.setComponent(i, si * H[i]); v.setComponent(j, sj * (H[j] - b)); v.setComponent(k, sk * (H[k] - b)); return v; };      // on side i, at its corner
  for (let i = 0; i < 3; i++) { const j = (i + 1) % 3, k = (i + 2) % 3; for (const s of sg) { const n = ax(i).multiplyScalar(s); four([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, c]) => at(i, s, j, a, k, c)), [n, n, n, n]); for (const t of sg) { const m = ax(j).multiplyScalar(t); four([at(i, s, j, t, k, -1), at(i, s, j, t, k, 1), at(j, t, k, 1, i, s), at(j, t, k, -1, i, s)], [n, n, m, m]); } } }
  for (const x of sg) for (const y of sg) for (const z of sg) put(at(0, x, 1, y, 2, z), at(1, y, 0, x, 2, z), at(2, z, 0, x, 1, y), [V3(x, 0, 0), V3(0, y, 0), V3(0, 0, z)]);
  const g = new THREE.BufferGeometry(), f = l => new THREE.Float32BufferAttribute(l.flatMap(v => [v.x, v.y, v.z]), 3); g.setAttribute('position', f(P)); g.setAttribute('normal', f(N)); return g;
}
// a drum with rounded rims
function drum(r0, r1, h, seg) { const b = Math.min(h * .25, Math.min(r0, r1) * .16, .02), p = [[.0005, -h / 2], [r0 - b, -h / 2], [r0 - b * .3, -h / 2 + b * .3], [r0, -h / 2 + b], [r1, h / 2 - b], [r1 - b * .3, h / 2 - b * .3], [r1 - b, h / 2], [.0005, h / 2]]; return new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), seg); }
// a smooth outline through the given points; sharp corners stay
function round(p) {
  const o = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)], u = c.clone().sub(b), bend = (q, r, s) => { const x = r.clone().sub(q), y = s.clone().sub(r); return x.length() && y.length() ? x.dot(y) / x.length() / y.length() : 1; }, ta = bend(a, b, c) > .25 ? c.clone().sub(a).multiplyScalar(.5) : u.clone(), tb = bend(b, c, d) > .25 ? d.clone().sub(b).multiplyScalar(.5) : u.clone(), l = u.length(); for (const t of [ta, tb]) if (t.length() > l) t.setLength(l); const n = u.length() < .004 ? 1 : 3; for (let k = 1; k <= n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; o.push(new THREE.Vector2(Math.max(.0005, b.x * (2 * t3 - 3 * t2 + 1) + ta.x * (t3 - 2 * t2 + t) + c.x * (3 * t2 - 2 * t3) + tb.x * (t3 - t2)), b.y * (2 * t3 - 3 * t2 + 1) + ta.y * (t3 - 2 * t2 + t) + c.y * (3 * t2 - 2 * t3) + tb.y * (t3 - t2))); } } return o;
}

export class Kit {
  // fine: how much rounder than usual its round pieces are
  constructor(seed = 1, fine = 1) { this.fine = fine; this.p = []; this.n = []; this.u = []; this.d = []; this.c = []; this.R = rng(seed); this.base = null; }
  at(m) { this.base = m; return this; }
  // color2: the colour at the top, for a piece that changes from bottom to top. grain: 'x' or 'z' lays the texture along that side.
  add(g, m, color, { lay = MATT, scale = 1, color2 = null, ao = 1, grain = '', gain = 1, vary = 0, flat = false } = {}) {
    if (this.base) m = this.base.clone().multiply(m); g = g.index ? g.toNonIndexed() : g; if (flat) g.computeVertexNormals(); const P = g.attributes.position, N = g.attributes.normal, nm = new THREE.Matrix3().getNormalMatrix(m), s = V3().setFromMatrixScale(m), v = V3(), a = col(color), b = color2 === null ? a : col(color2); let lo = 1e9, hi = -1e9;
    if (color2 !== null) for (let i = 0; i < P.count; i++) { lo = Math.min(lo, P.getY(i)); hi = Math.max(hi, P.getY(i)); } const flip = m.determinant() < 0;
    for (let i = 0; i < P.count; i += 3) {
      const q = [0, 1, 2].map(k => v.fromBufferAttribute(P, i + k).multiply(s).toArray()), e = q[1].map((x, k) => x - q[0][k]), f = q[2].map((x, k) => x - q[0][k]), ax = [Math.abs(e[1] * f[2] - e[2] * f[1]), Math.abs(e[2] * f[0] - e[0] * f[2]), Math.abs(e[0] * f[1] - e[1] * f[0])], big = ax.indexOf(Math.max(...ax)), t = gain * (1 + (this.R() - .5) * vary);
      for (const k of flip ? [0, 2, 1] : [0, 1, 2]) {
        const [x, y, z] = q[k], h = color2 === null ? 0 : (P.getY(i + k) - lo) / (hi - lo || 1); v.fromBufferAttribute(P, i + k).applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i + k).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z);
        const uv = grain === 'x' ? [big === 1 ? z : y, x] : grain === 'z' ? [big === 1 ? x : y, z] : big === 0 ? [z, y] : big === 1 ? [x, z] : [x, y]; this.u.push(uv[0] * scale, uv[1] * scale); this.d.push(lay, ao, 1); this.c.push((a.r + (b.r - a.r) * h) * t, (a.g + (b.g - a.g) * h) * t, (a.b + (b.b - a.b) * h) * t);
      }
    }
    return this;
  }
  box(x, y, z, w, h, d, c, o = {}, r = [0, 0, 0]) { return this.add(Math.min(w, h, d) < .012 || o.sharp ? new THREE.BoxGeometry(w, h, d) : soft(w, h, d), M4(x, y, z, ...r), c, o); }
  ball(x, y, z, rx, ry, rz, c, o = {}, r = [0, 0, 0]) { const [a, b] = (o.seg || [10, 7]).map(q => Math.round(q * this.fine)); return this.add(new THREE.SphereGeometry(1, a, b), M4(x, y, z, ...r, rx, ry, rz), c, o); }
  cyl(x, y, z, r0, r1, h, c, o = {}, r = [0, 0, 0]) { return this.add(this.fine > 1 && !o.open && h > .02 && Math.min(r0, r1) > h * .12 ? drum(r0, r1, h, Math.round((o.seg || 8) * this.fine)) : new THREE.CylinderGeometry(r1, r0, h, Math.round((o.seg || 8) * this.fine), 1, !!o.open), M4(x, y, z, ...r), c, o); }
  // a rod from a to b, with round ends if asked
  rod(a, b, r0, r1, c, o = {}) { const [m, l] = between(a, b); this.add(new THREE.CylinderGeometry(r1, r0, l, Math.round((o.seg || 7) * this.fine), 1, !!o.round), m, c, o); if (o.round) { this.ball(a.x, a.y, a.z, r0, r0, r0, c, { ...o, color2: null, seg: [o.seg || 7, 5] }); this.ball(b.x, b.y, b.z, r1, r1, r1, o.color2 ?? c, { ...o, color2: null, seg: [o.seg || 7, 5] }); } return this; }
  lathe(prof, m, c, o = {}) { let p = prof.map(q => new THREE.Vector2(...q)); if (this.fine > 1 && !o.edgy) p = round(p); return this.add(new THREE.LatheGeometry(p, Math.round((o.seg || 10) * this.fine)), m, c, o); }
  // a flat piece cut out along points [x, y], with a worked edge
  cut(pts, thick, m, c, o = {}) { const s = new THREE.Shape(pts.map(q => new THREE.Vector2(...q))), e = o.edge ?? thick * .3; return this.add(new THREE.ExtrudeGeometry(s, { depth: thick - 2 * e, bevelThickness: e, bevelSize: e * (o.grind || 1), bevelSegments: 2, curveSegments: 6 }).translate(0, 0, e - thick / 2), m, c, o); }
  // a leaf that starts at p, goes along dir and bends down by droop
  leaf(p, dir, len, wide, c, { droop = .3, seg = 3, color2 = c, lay = MATT, fold = .25 } = {}) {
    dir = dir.clone().normalize(); const side = Math.abs(dir.y) > .98 ? V3(1, 0, 0) : V3().crossVectors(UP, dir).normalize(), up = V3().crossVectors(dir, side).normalize(), rows = [], a = col(c), b = col(color2), pos = [], nor = [], cl = [], mid = [];
    for (let i = 0; i <= seg; i++) { const t = i / seg, w = wide * Math.sin(Math.PI * Math.min(.97, .12 + .88 * t)) ** .8 * .5, m = p.clone().addScaledVector(dir, len * t).addScaledVector(UP, -droop * len * t * t); const e = 1 + .10 * Math.sin(i * 2.6 + len * 40); rows.push([m.clone().addScaledVector(side, -w * e).addScaledVector(up, w * fold), m, m.clone().addScaledVector(side, w * (2 - e)).addScaledVector(up, w * fold)].map((q, k) => [q, up.clone().addScaledVector(side, (1 - k) * fold).addScaledVector(dir, droop * t).normalize(), t])); }
    for (let i = 0; i < seg; i++) for (let k = 0; k < 2; k++) for (const [[q, n, t], j] of [[rows[i][k], k], [rows[i][k + 1], k + 1], [rows[i + 1][k + 1], k + 1], [rows[i][k], k], [rows[i + 1][k + 1], k + 1], [rows[i + 1][k], k]]) { pos.push(q); nor.push(n); cl.push(t); mid.push(j === 1 ? 1.22 : .84); }
    const v = V3(), nm = this.base && new THREE.Matrix3().getNormalMatrix(this.base); pos.forEach((q, i) => { v.copy(q); if (this.base) v.applyMatrix4(this.base); this.p.push(v.x, v.y, v.z); v.copy(nor[i]); if (nm) v.applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z); this.u.push(q.x, q.z); this.d.push(lay, .75 + .25 * cl[i], 1); const u = mid[i]; this.c.push((a.r + (b.r - a.r) * cl[i]) * u, (a.g + (b.g - a.g) * cl[i]) * u, (a.b + (b.b - a.b) * cl[i]) * u); }); return this;
  }
  // one four-sided piece with its own corners, normals, texture places and colours ([r, g, b] each)
  quad(P, N, U, C, lay = MATT, ao = 1) {
    const b = this.base, m = b && new THREE.Matrix3().getNormalMatrix(b), v = V3(), g = V3().subVectors(P[1], P[0]).cross(V3().subVectors(P[2], P[0])), h = V3().subVectors(P[2], P[0]).cross(V3().subVectors(P[3], P[0])), n = V3().add(N[0]).add(N[2]), turn = g.add(h).dot(n) < 0;
    for (const i of turn ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) { v.copy(P[i]); if (b) v.applyMatrix4(b); this.p.push(v.x, v.y, v.z); v.copy(N[i]); if (m) v.applyMatrix3(m).normalize(); this.n.push(v.x, v.y, v.z); this.u.push(...U[i]); this.d.push(lay, ao, 1); this.c.push(...C[i]); } return this;
  }
  build() { const g = new THREE.BufferGeometry(); for (const [k, a, w] of [['position', this.p, 3], ['normal', this.n, 3], ['auv', this.u, 2], ['adat', this.d, 3], ['color', this.c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, w)); g.computeBoundingSphere(); g.computeBoundingBox(); return g; }
}
// joins corners that are the same in every way, so that the phone works each of them out once
export function weld(g) {
  const A = Object.entries(g.attributes), n = g.attributes.position.count, f = A.map(([, a]) => a.array), w = A.map(([, a]) => a.itemSize), bits = f.map(a => a instanceof Float32Array ? new Int32Array(a.buffer) : a), size = 1 << Math.ceil(Math.log2(n * 2)), slot = new Int32Array(size).fill(-1), from = [], ix = new Uint32Array(n);
  for (let i = 0; i < n; i++) { let h = 17; for (let k = 0; k < bits.length; k++) for (let j = 0; j < w[k]; j++) h = Math.imul(h ^ bits[k][i * w[k] + j], 16777619) ^ h >>> 15; h = (h ^ h >>> 13) & size - 1; for (;;) { const e = slot[h]; if (e < 0) { slot[h] = from.length; ix[i] = from.length; from.push(i); break; } let same = true; for (let k = 0; same && k < bits.length; k++) for (let j = 0; j < w[k]; j++) if (bits[k][i * w[k] + j] !== bits[k][from[e] * w[k] + j]) { same = false; break; } if (same) { ix[i] = e; break; } h = h + 1 & size - 1; } }
  const q = new THREE.BufferGeometry(); A.forEach(([name, a], k) => { const o = new f[k].constructor(from.length * w[k]); from.forEach((i, e) => { for (let j = 0; j < w[k]; j++) o[e * w[k] + j] = f[k][i * w[k] + j]; }); q.setAttribute(name, new THREE.BufferAttribute(o, w[k])); }); q.setIndex(new THREE.BufferAttribute(from.length < 65535 ? new Uint16Array(ix) : ix, 1)); q.boundingSphere = g.boundingSphere; q.boundingBox = g.boundingBox; return q;
}

// a simple copy of a welded shape for far away and for shadows: it uses the same corners, but only one in every small cube
export function coarse(g, c = .030) {
  if (g.userData.coarse) return g.userData.coarse; const p = g.attributes.position, id = new Map(), to = new Uint32Array(p.count), ix = [], seen = new Set(); for (let i = 0; i < p.count; i++) { const k = (Math.round(p.getX(i) / c) + 500) + 1024 * ((Math.round(p.getY(i) / c) + 500) + 1024 * (Math.round(p.getZ(i) / c) + 500)); let v = id.get(k); if (v === undefined) id.set(k, v = i); to[i] = v; }
  const n = g.index.count, n2 = p.count; for (let i = 0; i < n; i += 3) { const a = to[g.index.getX(i)], b = to[g.index.getX(i + 1)], d = to[g.index.getX(i + 2)]; if (a === b || b === d || a === d) continue; const lo = Math.min(a, b, d), hi = Math.max(a, b, d), k = (lo * n2 + hi) * 8 + 0, m = a + b + d - lo - hi, key = k * 1 + m / n2; if (seen.has(key)) continue; seen.add(key); ix.push(a, b, d); }
  const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(ix); q.boundingSphere = g.boundingSphere; q.boundingBox = g.boundingBox; q.userData.simple = true; return g.userData.coarse = q;
}
