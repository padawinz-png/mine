// Locks of hair, feathers and the eyes of animals.
import * as THREE from 'three';
import { V3, M4 } from './kit.js';
import { L } from './world.js';
import { mixed } from './blob.js';
const PI = Math.PI;
export const HAIR = { lay: L.FUR, scale: 5, gain: 1.2 };
// a lock of hair or a pleat: a flat tapering tube along points. wide and thick are its half sizes at the thickest place
export function lock(K, pts, wide, thick, c0, c1, out, o = HAIR, n = 6, m = 6) {
  const C = new THREE.CatmullRomCurve3(pts), P = [], N = [], U = [], a = mixed(0, [c0, c0]), b = mixed(0, [c1, c1]), col = [], g = o.gain || 1; for (let i = 0; i <= n; i++) { const t = i / n, p = C.getPoint(t), d = C.getTangent(t), f = out(p).normalize(), s = V3().crossVectors(d, f).normalize(), u = V3().crossVectors(s, d).normalize(), q = Math.sin(PI * Math.min(1, .16 + .84 * t)) ** .62 * (1 - .15 * t) + .02; for (let k = 0; k <= m; k++) { const e = k / m * 2 * PI, x = Math.cos(e), y = Math.sin(e); P.push(p.clone().addScaledVector(s, x * wide * q).addScaledVector(u, y * thick * q)); N.push(V3().addScaledVector(s, x / wide).addScaledVector(u, y / thick).normalize()); U.push([x * wide * (o.scale || 1), t * C.getLength() * (o.scale || 1)]); const h = (.62 + .30 * Math.max(0, y) + .10 * Math.abs(x)) * g; col.push(a.map((v, z) => (v + (b[z] - v) * t) * h)); } }
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const f = [i * (m + 1) + k, i * (m + 1) + k + 1, (i + 1) * (m + 1) + k + 1, (i + 1) * (m + 1) + k]; K.quad(f.map(e => P[e]), f.map(e => N[e]), f.map(e => U[e]), f.map(e => col[e]), o.lay || 37); }
}
// an eye on a head: at is where it sits, turn how far it looks to the side, size its half height. It has a coloured ring, a glint, a lid and a dark rim
export function eye(K, at, turn, size, iris, lid, { white = null, tilt = -.05, roll = 0 } = {}) {
  const a = size * .84, b = size, d = size * .52, m = M4(at.x, at.y, at.z, tilt, turn, roll), base = K.base, M = base ? base.clone().multiply(m) : m, up = (x, y, l) => d * Math.sqrt(Math.max(0, 1 - (x / a) ** 2 - (y / b) ** 2)) + l;
  K.add(new THREE.SphereGeometry(1, 18, 12), m.clone().multiply(M4(0, 0, -.001, 0, 0, 0, a * 1.13, b * 1.12, d * .74)), 0x1a100c, { lay: 37 }); K.add(new THREE.SphereGeometry(1, 18, 12), m.clone().multiply(M4(0, 0, 0, 0, 0, 0, a, b, d)), white ?? new THREE.Color(iris).multiplyScalar(.25), { lay: 32 });
  K.at(M); const disc = (x, y, r, s, l, c0, c1, lay) => { const n = 16, c = [c0, c1].map(q => mixed(0, [q, q])), P = (t, f) => { const u = x + Math.cos(t) * r * f, v = y + Math.sin(t) * s * f; return V3(u, v, up(u, v, l)); }, H = p => c[0].map((v, i) => v + (c[1][i] - v) * Math.min(1, Math.max(0, (p.y - y) / s * .5 + .5))); for (let i = 0; i < n; i++) for (const [g, h] of [[0, .55], [.55, 1]]) { const Q = [P(i / n * 2 * PI, g), P((i + 1) / n * 2 * PI, g), P((i + 1) / n * 2 * PI, h), P(i / n * 2 * PI, h)]; K.quad(Q, Q.map(p => V3(p.x / a * .4, p.y / b * .4, 1).normalize()), Q.map(() => [0, 0]), Q.map(H), lay); } };
  const ic = new THREE.Color(iris), k = white === null ? .90 : .76; disc(0, -.03 * size, a * k, b * k, size * .03, ic.clone().multiplyScalar(2.1), ic.clone().multiplyScalar(.45), 32); disc(0, 0, a * .50, b * .54, size * .05, 0x060404, 0x060404, 32); disc(a * .24, b * .34, a * .23, b * .23, size * .08, 0xffffff, 0xffffff, 36); disc(-a * .28, -b * .38, a * .11, b * .11, size * .08, 0xf4f8ff, 0xf4f8ff, 36); K.at(base);
  if (lid !== null) K.add(new THREE.SphereGeometry(1, 18, 7, 0, 2 * PI, 0, .62), m.clone().multiply(M4(0, size * .04, -size * .02, .22, 0, 0, a * 1.16, b * 1.16, d * 1.30)), lid, { lay: 37 });
}
