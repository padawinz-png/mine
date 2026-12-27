// Puts one of the designs on the farm in place of the old house, only to take pictures of it.
import * as THREE from 'three';
import '../../web/src/main.js';
import { makeMaterial } from '../../web/src/material.js';
import { HUT } from '../../web/src/world.js';
import * as designs from './houses.js';
let last = null, plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 99), mat, lights = [];
export const X = -10.4, Z = -18;
window.showHouse = (name, open) => {
  const g = window.__game, s = g.scene; if (!mat) mat = makeMaterial({ vertexColors: true, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide, envMapIntensity: .35, clippingPlanes: [plane] }, { gloss: true });
  for (const o of s.children) if (o.isGroup && o.children[0] && o.children[0].isMesh && o !== last) { const q = o.children[0].geometry; q.computeBoundingBox(); const b = q.boundingBox; if (Math.abs((b.min.x + b.max.x) / 2 - HUT.x) < 1.2 && Math.abs((b.min.z + b.max.z) / 2 - HUT.z) < .8 && b.max.x - b.min.x < 12) o.visible = false; }
  if (last && last.name !== name) { s.remove(last); last = null; } if (!last) { const h = designs[name](); last = new THREE.Mesh(h.K.build(), mat); last.name = name; last.house = h; last.position.set(X, 0, Z); last.castShadow = last.receiveShadow = true; s.add(last); }
  if (!g.cleared) { g.cleared = true; const M = new THREE.Matrix4(); s.traverse(o => { if (!o.isInstancedMesh || o.count > 3000 && 0) return; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); const x = M.elements[12] - X, z = M.elements[14] - Z; if (Math.abs(x) < 9 && z > -9 && z < 8 && o !== s) { M.makeScale(0, 0, 0); o.setMatrixAt(i, M); } } o.instanceMatrix.needsUpdate = true; }); }
  mat.envMap = s.environment || null; plane.constant = open ? last.house.cut : 99; for (const l of lights) s.remove(l); lights = []; if (open) for (const p of last.house.lamps) { const l = new THREE.PointLight(0xffc888, 7, 7, 1.4); l.position.set(X + p.x, p.y, Z + p.z); s.add(l); lights.push(l); }
  return last.geometry.attributes.position.count / 3;
};
window.cam3 = (p, t, fov) => { const g = window.__game, c = g.cam; c.fov = fov; c.updateProjectionMatrix(); c.position.set(X + p[0], p[1], Z + p[2]); c.rotation.set(0, 0, 0); c.lookAt(X + t[0], t[1], Z + t[2]); c.updateMatrixWorld(); g.view.x = X; g.view.y = 0; g.view.z = Z; };
