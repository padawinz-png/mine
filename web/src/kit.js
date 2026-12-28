// Builds models out of simple coloured or textured pieces, all in one geometry for the shared material.
// Every piece has a colour and a surface: a texture layer from world.js, or a plain one (32 paint, 34 chrome, 36 lamp, 37 matt).
import * as THREE from 'three';
import { rng } from './noise.js';
export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), MATT = 37, PAINT = 32, CHROME = 34, GLOW = 36;
const UP = V3(0, 1, 0), C = new Map(), col = c => { if (c.isColor) return c; if (!C.has(c)) C.set(c, new THREE.Color(c)); return C.get(c); };
export const M4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V3(sx, sy, sz));
// a round shape from a list of [radius, height]
const between = (a, b) => { const d = b.clone().sub(a), l = d.length(), m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), V3(1, 1, 1)); return [m, l]; };

export class Kit {
  constructor(seed = 1) { this.p = []; this.n = []; this.u = []; this.d = []; this.c = []; this.R = rng(seed); this.base = null; }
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
  box(x, y, z, w, h, d, c, o = {}, r = [0, 0, 0]) { return this.add(new THREE.BoxGeometry(w, h, d), M4(x, y, z, ...r), c, o); }
  ball(x, y, z, rx, ry, rz, c, o = {}, r = [0, 0, 0]) { const [a, b] = o.seg || [10, 7]; return this.add(new THREE.SphereGeometry(1, a, b), M4(x, y, z, ...r, rx, ry, rz), c, o); }
  cyl(x, y, z, r0, r1, h, c, o = {}, r = [0, 0, 0]) { return this.add(new THREE.CylinderGeometry(r1, r0, h, o.seg || 8, 1, !!o.open), M4(x, y, z, ...r), c, o); }
  // a rod from a to b, with round ends if asked
  rod(a, b, r0, r1, c, o = {}) { const [m, l] = between(a, b); this.add(new THREE.CylinderGeometry(r1, r0, l, o.seg || 7, 1, !!o.round), m, c, o); if (o.round) { this.ball(a.x, a.y, a.z, r0, r0, r0, c, { ...o, color2: null, seg: [o.seg || 7, 5] }); this.ball(b.x, b.y, b.z, r1, r1, r1, o.color2 ?? c, { ...o, color2: null, seg: [o.seg || 7, 5] }); } return this; }
  lathe(prof, m, c, o = {}) { return this.add(new THREE.LatheGeometry(prof.map(q => new THREE.Vector2(...q)), o.seg || 10), m, c, o); }
  // a leaf that starts at p, goes along dir and bends down by droop
  leaf(p, dir, len, wide, c, { droop = .3, seg = 3, color2 = c, lay = MATT, fold = .25 } = {}) {
    dir = dir.clone().normalize(); const side = Math.abs(dir.y) > .98 ? V3(1, 0, 0) : V3().crossVectors(UP, dir).normalize(), up = V3().crossVectors(dir, side).normalize(), rows = [], a = col(c), b = col(color2), pos = [], nor = [], cl = [];
    for (let i = 0; i <= seg; i++) { const t = i / seg, w = wide * Math.sin(Math.PI * Math.min(.97, .12 + .88 * t)) ** .8 * .5, m = p.clone().addScaledVector(dir, len * t).addScaledVector(UP, -droop * len * t * t); rows.push([m.clone().addScaledVector(side, -w).addScaledVector(up, w * fold), m, m.clone().addScaledVector(side, w).addScaledVector(up, w * fold)].map((q, k) => [q, up.clone().addScaledVector(side, (1 - k) * fold).addScaledVector(dir, droop * t).normalize(), t])); }
    for (let i = 0; i < seg; i++) for (let k = 0; k < 2; k++) for (const [q, n, t] of [rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i][k], rows[i + 1][k + 1], rows[i + 1][k]]) { pos.push(q); nor.push(n); cl.push(t); }
    const v = V3(), nm = this.base && new THREE.Matrix3().getNormalMatrix(this.base); pos.forEach((q, i) => { v.copy(q); if (this.base) v.applyMatrix4(this.base); this.p.push(v.x, v.y, v.z); v.copy(nor[i]); if (nm) v.applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z); this.u.push(q.x, q.z); this.d.push(lay, .75 + .25 * cl[i], 1); this.c.push(a.r + (b.r - a.r) * cl[i], a.g + (b.g - a.g) * cl[i], a.b + (b.b - a.b) * cl[i]); }); return this;
  }
  // one four-sided piece with its own corners, normals, texture places and colours ([r, g, b] each)
  quad(P, N, U, C, lay = MATT, ao = 1) {
    const b = this.base, m = b && new THREE.Matrix3().getNormalMatrix(b), v = V3(), g = V3().subVectors(P[1], P[0]).cross(V3().subVectors(P[2], P[0])), h = V3().subVectors(P[2], P[0]).cross(V3().subVectors(P[3], P[0])), n = V3().add(N[0]).add(N[2]), turn = g.add(h).dot(n) < 0;
    for (const i of turn ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) { v.copy(P[i]); if (b) v.applyMatrix4(b); this.p.push(v.x, v.y, v.z); v.copy(N[i]); if (m) v.applyMatrix3(m).normalize(); this.n.push(v.x, v.y, v.z); this.u.push(...U[i]); this.d.push(lay, ao, 1); this.c.push(...C[i]); } return this;
  }
  build() { const g = new THREE.BufferGeometry(); for (const [k, a, w] of [['position', this.p, 3], ['normal', this.n, 3], ['auv', this.u, 2], ['adat', this.d, 3], ['color', this.c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, w)); g.computeBoundingSphere(); g.computeBoundingBox(); return g; }
}
