// The gloved hands. Each model is stored in its own frame: the handle runs along z, thumb side up (see tools/glove).
import * as THREE from 'three';
import { buildGeo } from './props.js';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), Z = V3(0, 0, 1), ARM = V3(.34, -.66, 0).normalize();      // ARM: where the forearm goes, seen along the handle
function unpack(b64) {
  const s = atob(b64), n = s.length / 16, D = new DataView(new ArrayBuffer(s.length)), p = new Float32Array(n * 3), no = new Float32Array(n * 3), u = new Float32Array(n * 2), d = new Float32Array(n * 3);
  for (let i = 0; i < s.length; i++) D.setUint8(i, s.charCodeAt(i));
  for (let i = 0; i < n; i++) { const o = i * 16; for (let k = 0; k < 3; k++) { p[i * 3 + k] = D.getInt16(o + k * 2, true) / 25000; no[i * 3 + k] = D.getInt8(o + 10 + k) / 127; } u[i * 2] = D.getInt16(o + 6, true) / 2048; u[i * 2 + 1] = D.getInt16(o + 8, true) / 2048; d.set([D.getUint8(o + 13), 1, D.getUint16(o + 14, true) / 8192], i * 3); }
  return buildGeo(p, no, u, d);
}
export function makeHands(mat) {
  const G = { grip: unpack(window.ASSETS.grip), open: unpack(window.ASSETS.open) }; G.left = G.grip.clone();      // the left hand is the right one mirrored
  for (const k of ['position', 'normal']) { const a = G.left.attributes[k]; for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i)); } for (const a of Object.values(G.left.attributes)) { const w = a.itemSize, q = a.array; for (let i = 0; i < a.count; i += 3) for (let k = 0; k < w; k++) { const t = q[(i + 1) * w + k]; q[(i + 1) * w + k] = q[(i + 2) * w + k]; q[(i + 2) * w + k] = t; } }
  const mesh = (k, x, y, z, pos) => { const m = new THREE.Mesh(G[k], mat); m.frustumCulled = false; m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); m.position.copy(pos); return m; };
  return {
    mesh,
    // a fist round a handle: where, which way the thumb side of the handle points, and roughly where the elbow is
    fist(pos, axis, elbow, left) {
      const z = axis.clone().normalize(), e = elbow.clone().addScaledVector(z, -elbow.dot(z)).normalize(), f = V3().crossVectors(z, e), a = ARM.clone(); if (left) a.x *= -1;
      return mesh(left ? 'left' : 'grip', e.clone().multiplyScalar(a.x).addScaledVector(f, -a.y), e.clone().multiplyScalar(a.y).addScaledVector(f, a.x), z, pos);
    },
  };
}
