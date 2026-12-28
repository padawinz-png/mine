// Weathered lumps of rock: a ball with dents and broad worn faces, in six shapes
import * as THREE from 'three';
import { V3 } from './kit.js';
import { rng, n3 } from './noise.js';
const lumps = {};
export const lump = (i, fine = 1) => lumps[i + '-' + fine] || (lumps[i + '-' + fine] = (() => {
  const g = new THREE.IcosahedronGeometry(1, fine), p = g.attributes.position, R = rng(i * 7 + 3), cut = [...Array(7)].map(() => [V3(R() - .5, (R() - .3) * .9, R() - .5).normalize(), .66 + R() * .20]), v = V3(), sum = new Map(), key = q => q.toArray().map(e => Math.round(e * 500)).join();
  for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k); v.multiplyScalar(1 + .20 * n3(v.x * 1.6 + i * 5, v.y * 1.6, v.z * 1.6) + .08 * n3(v.x * 4 + i, v.y * 4, v.z * 4)); for (const [n, d] of cut) { const e = v.dot(n) - d; if (e > 0) v.addScaledVector(n, -e * .85); } p.setXYZ(k, v.x, v.y, v.z); }
  const at = k => V3().fromBufferAttribute(p, k); for (let k = 0; k < p.count; k += 3) { const a = at(k), b = at(k + 1), c = at(k + 2), n = b.clone().sub(a).cross(c.clone().sub(a)); for (const q of [a, b, c]) { const e = key(q); sum.set(e, (sum.get(e) || V3()).add(n)); } } const N = g.attributes.normal; for (let k = 0; k < p.count; k += 3) { const a = at(k), f = at(k + 1).sub(a).cross(at(k + 2).sub(a)).normalize(); for (let q = 0; q < 3; q++) { const n = sum.get(key(at(k + q))).clone().normalize().multiplyScalar(.7).addScaledVector(f, .5).normalize(); N.setXYZ(k + q, n.x, n.y, n.z); } } return g; })());
