// Shows the field: tilled and wet soil, plants and what lies in the way. Every kind of thing is one instanced mesh.
import * as THREE from 'three';
import { FIELD, BEDS, L } from './world.js';
import { Geo } from './props.js';
import { FW, FH, GW, GH, GREENHOUSE, inside, stage } from './sim.js';
import { plant, debris } from './models.js';
import { hash } from './noise.js';
const N = FW * FH + GW * GH, V3 = (x, y, z) => new THREE.Vector3(x, y, z);
// tiles from 100 on lie in the greenhouse
const BASE = .05; export const tileX = x => inside(x) ? BEDS.x + x - GREENHOUSE + .5 : FIELD.x + x + .5, tileZ = (z, x = 0) => (inside(x) ? BEDS.z : FIELD.z) + z + .5, inBeds = (x, z) => x > BEDS.x - 1 && x < BEDS.x + BEDS.w + 1 && z > BEDS.z - 1 && z < BEDS.z + BEDS.h + 1.4;
export const tileAt = (x, z) => inBeds(x, z) ? [GREENHOUSE + Math.floor(x - BEDS.x), Math.floor(z - BEDS.z)] : [Math.floor(x - FIELD.x), Math.floor(z - FIELD.z)];

function soil() {          // one bed of soft earth with four ridges, and crumbs along its border
  const G = new Geo(), n = 16, m = 7, X = i => i / n - .5, Z = k => k / m - .5, edge = (x, z) => Math.min(1, (.5 - Math.abs(x)) * 7, (.5 - Math.abs(z)) * 9), high = (x, z, i, k) => { const e = Math.max(0, edge(x, z)); return .010 + e * (.058 + .046 * Math.cos(x * 4 * 2 * Math.PI)) + e * .030 * (hash(i, k, 3) - .5); }, at = (i, k) => { const x = X(i), z = Z(k), e = edge(x, z) > .01, w = e ? .018 : 0; return V3(x * (e ? 1 : 1.0 + .05 * hash(i, k, 1)) + w * (hash(i, k, 7) - .5), high(x, z, i, k), z * (e ? 1 : 1.0 + .05 * hash(k, i, 2)) + w * (hash(k, i, 8) - .5)); };
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) for (const T of [[at(i, k), at(i, k + 1), at(i + 1, k + 1)], [at(i, k), at(i + 1, k + 1), at(i + 1, k)]]) G.tri(T, L.SOIL, T.map(v => [v.x * .8, v.z * .8]), 1, T.map(v => .62 + 5.2 * v.y));
  // clods on the ridges, and crumbs along the border
  for (let i = 0; i < 26; i++) { const x = Math.round((hash(i, 1, 9) - .5) * 4) / 4 + (hash(i, 2, 9) - .5) * .13, z = (hash(i, 3, 9) - .5) * .9, r = .014 + .026 * hash(i, 4, 9) ** 2; if (Math.abs(x) > .46) continue; G.add(new THREE.OctahedronGeometry(r, 0), new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(i, i * 2, 0)).setPosition(x, .012 + Math.max(0, edge(x, z)) * (.058 + .046 * Math.cos(x * 8 * Math.PI)) + r * .3, z), L.SOIL, 2, { tint: 1.0 + .25 * hash(i, 5, 9) }); }
  for (let i = 0; i < 16; i++) { const a = i / 16 * 4, q = a % 1 - .5 + .1 * hash(i, 1, 1), s = Math.floor(a), r = .012 + .022 * hash(i, 2, 2), o = .47 + .05 * hash(i, 3, 3), c = [[q, -o], [o, q], [-q, o], [-o, -q]][s]; G.add(new THREE.OctahedronGeometry(r, 0), new THREE.Matrix4().makeRotationY(i).setPosition(c[0], .02, c[1]), L.SOIL, 2, { tint: 1.05 }); } return G.build();
}
export class Field {
  constructor(st, mat, matC) {
    this.st = st; this.matC = matC; this.group = new THREE.Group(); this.meshes = {}; this.soil = this.make(soil(), mat); this.soil.setColorAt(0, new THREE.Color(1, 1, 1)); this.soil.receiveShadow = true;
    const m = this.mark = new THREE.InstancedMesh(new THREE.PlaneGeometry(.94, .94).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .13, depthWrite: false }), 40); m.count = 0; m.frustumCulled = false; m.renderOrder = 3; this.group.add(m);
  }
  make(geo, mat) { const m = new THREE.InstancedMesh(geo, mat, N); m.count = 0; m.frustumCulled = false; this.group.add(m); return m; }
  mesh(k) { if (!this.meshes[k]) { const [a, b] = k.split(':'), m = this.meshes[k] = this.make(b === undefined ? debris(a) : plant(a, +b), this.matC); m.castShadow = m.receiveShadow = true; } return this.meshes[k]; }
  refresh() {
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = V3(), S = V3(), Y = V3(0, 1, 0), dry = new THREE.Color(2.5, 2.1, 1.8), wet = new THREE.Color(.95, .74, .66); for (const k in this.meshes) this.meshes[k].count = 0; this.soil.count = 0;
    for (const [W, H, o, l] of [[FW, FH, 0, this.st.field], [GW, GH, GREENHOUSE, this.st.built.glass ? this.st.green : null]]) if (l) for (let z = 0; z < H; z++) for (let c = 0; c < W; c++) {
      const x = o + c, t = l[z * W + c], h = hash(x, z, 5), put = (m, y, s, turn) => { m.setMatrixAt(m.count++, M.compose(P.set(tileX(x), y + (o ? BASE : 0), tileZ(z, x)), Q.setFromAxisAngle(Y, turn), S.setScalar(s))); };
      if (t.t) { const m = this.soil; m.setColorAt(m.count, t.w ? wet : dry); put(m, 0, 1, 0); } if (t.c) put(this.mesh(t.c + ':' + stage(t)), t.t ? .05 : 0, .9 + .2 * h, h * 6.28); if (t.o) put(this.mesh(t.o), 0, t.o === 'rock' || t.o === 'stump' ? .85 + .2 * h : .9 + .35 * h, h * 6.28);
    }
    for (const m of [this.soil, ...Object.values(this.meshes)]) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; } this.soil.instanceColor.needsUpdate = true;
  }
  show(tiles, ok) { const m = this.mark, M = new THREE.Matrix4(); m.count = 0; for (const [x, z] of tiles) if ((inside(x) ? x < GREENHOUSE + GW && z < GH : x >= 0 && x < FW && z < FH) && z >= 0 && m.count < 40) m.setMatrixAt(m.count++, M.makeTranslation(tileX(x), inside(x) ? .17 : .12, tileZ(z, x))); m.visible = m.count > 0; m.material.color.set(ok ? 0xfff2c0 : 0xff8a70); m.instanceMatrix.needsUpdate = true; }
}
