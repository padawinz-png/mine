// Shows the field: tilled and wet soil, plants and what lies in the way. Every kind of thing is one instanced mesh.
import * as THREE from 'three';
import { FIELD, L } from './world.js';
import { Geo } from './props.js';
import { FW, FH, stage } from './sim.js';
import { plant, debris } from './models.js';
import { hash } from './noise.js';
const N = FW * FH, V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const tileX = x => FIELD.x + x + .5, tileZ = z => FIELD.z + z + .5, tileAt = (x, z) => [Math.floor(x - FIELD.x), Math.floor(z - FIELD.z)];

function soil() {          // one tile with four ridges
  const G = new Geo(), n = 12, at = (i, k) => { const x = i / n - .5, z = k / 4 - .5, e = Math.min(1, (.5 - Math.abs(x)) * 9, (.5 - Math.abs(z)) * 12); return V3(x, .012 + e * (.045 + .035 * Math.cos(x * 4 * 2 * Math.PI)) + e * .012 * (hash(i, k, 3) - .5), z); };
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) for (const T of [[at(i, k), at(i, k + 1), at(i + 1, k + 1)], [at(i, k), at(i + 1, k + 1), at(i + 1, k)]]) G.tri(T, L.SOIL, T.map(v => [v.x * .8, v.z * .8]), 1, .9 + .2 * hash(i, k, 7)); return G.build();
}
export class Field {
  constructor(st, mat, matC) {
    this.st = st; this.matC = matC; this.group = new THREE.Group(); this.meshes = {}; this.soil = this.make(soil(), mat); this.soil.setColorAt(0, new THREE.Color(1, 1, 1)); this.soil.receiveShadow = true;
    const m = this.mark = new THREE.InstancedMesh(new THREE.PlaneGeometry(.94, .94).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .26, depthWrite: false }), 40); m.count = 0; m.frustumCulled = false; m.renderOrder = 3; this.group.add(m);
  }
  make(geo, mat) { const m = new THREE.InstancedMesh(geo, mat, N); m.count = 0; m.frustumCulled = false; this.group.add(m); return m; }
  mesh(k) { if (!this.meshes[k]) { const [a, b] = k.split(':'), m = this.meshes[k] = this.make(b === undefined ? debris(a) : plant(a, +b), this.matC); m.castShadow = m.receiveShadow = true; } return this.meshes[k]; }
  refresh() {
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = V3(), S = V3(), Y = V3(0, 1, 0), dry = new THREE.Color(1.0, .92, .84), wet = new THREE.Color(.42, .36, .34); for (const k in this.meshes) this.meshes[k].count = 0; this.soil.count = 0;
    for (let z = 0; z < FH; z++) for (let x = 0; x < FW; x++) {
      const t = this.st.field[z * FW + x], h = hash(x, z, 5), put = (m, y, s, turn) => { m.setMatrixAt(m.count++, M.compose(P.set(tileX(x), y, tileZ(z)), Q.setFromAxisAngle(Y, turn), S.setScalar(s))); };
      if (t.t) { const m = this.soil; m.setColorAt(m.count, t.w ? wet : dry); put(m, 0, 1, 0); } if (t.c) put(this.mesh(t.c + ':' + stage(t)), t.t ? .05 : 0, .9 + .2 * h, h * 6.28); if (t.o) put(this.mesh(t.o), 0, t.o === 'rock' || t.o === 'stump' ? .85 + .2 * h : .9 + .35 * h, h * 6.28);
    }
    for (const m of [this.soil, ...Object.values(this.meshes)]) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; } this.soil.instanceColor.needsUpdate = true;
  }
  show(tiles, ok) { const m = this.mark, M = new THREE.Matrix4(); m.count = 0; for (const [x, z] of tiles) if (x >= 0 && z >= 0 && x < FW && z < FH && m.count < 40) m.setMatrixAt(m.count++, M.makeTranslation(tileX(x), .12, tileZ(z))); m.visible = m.count > 0; m.material.color.set(ok ? 0xfff2c0 : 0xff8a70); m.instanceMatrix.needsUpdate = true; }
}
