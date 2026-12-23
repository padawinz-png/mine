// Draws a changing heap of logs, beams and planks with one instanced mesh per kind and wood.
import * as THREE from 'three';
export class Pile {
  constructor(group, geoOf, mat, cap) { Object.assign(this, { group, geoOf, mat, cap, m: new Map() }); }
  set(list, place) {        // place(i, piece) gives the matrix of a piece, or nothing to leave it out
    for (const o of this.m.values()) o.count = 0;
    list.forEach((q, i) => {
      const at = place(i, q); if (!at) return; const id = q[0] * 4 + q[1]; let o = this.m.get(id);
      if (!o) { o = new THREE.InstancedMesh(this.geoOf(q[0], q[1]), this.mat, this.cap); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.count = 0; this.group.add(o); this.m.set(id, o); }
      if (o.count < this.cap) o.setMatrixAt(o.count++, at);
    });
    for (const o of this.m.values()) { o.visible = o.count > 0; o.instanceMatrix.needsUpdate = true; }
  }
}
