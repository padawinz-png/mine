// The shapes of a packed bag of pellets and of the sacks that carry bark and sawdust. They lie flat, long side along x.
import * as THREE from 'three';
import { L } from './world.js';
import { Geo } from './props.js';
import { BAG } from './goods.js';
export const BAG_L = .76, BAG_W = .45, BAG_H = .14;
const made = {};
export function bagGeo(k) {
  if (made[k]) return made[k]; const G = new Geo(), bag = k === BAG, [l, w, h] = bag ? [BAG_L, BAG_W, BAG_H] : [.74, .42, .32], N = 10, M = 6;
  const fat = u => Math.max(0, 1 - Math.abs(u) ** 4) ** .5, at = (i, j, s) => { const u = i / N * 2 - 1, v = j / M * 2 - 1, neck = !bag && u > .55 ? 1 - (u - .55) * 1.5 : 1, b = 1 + .03 * Math.sin(i * 2.7 + j * 1.9); return new THREE.Vector3(u * l / 2, s * h / 2 * fat(u) * fat(v) * b * neck, v * w / 2 * (.94 + .06 * fat(u)) * neck); };
  for (const s of [1, -1]) for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
    const q = [at(i, j, s), at(i, j + 1, s), at(i + 1, j + 1, s), at(i + 1, j, s)], band = bag && i > 2 && i < 7, lay = bag ? band ? L.GORANGE : L.SNOW : L.STRAW, t = bag ? band ? 1.1 : .92 : k === BAG + 1 ? .72 : 1.05;
    for (const T of s > 0 ? [[0, 1, 2], [0, 2, 3]] : [[0, 2, 1], [0, 3, 2]]) G.tri(T.map(e => q[e]), lay, T.map(e => [q[e].x * 2.2, q[e].z * 2.2]), 1, t);
  }
  if (bag) for (const s of [-1, 1]) G.add(new THREE.BoxGeometry(.03, .012, w * .9), new THREE.Matrix4().makeTranslation(s * l / 2, 0, 0), L.STRAW, 3); else G.add(new THREE.CylinderGeometry(.075, .075, .03, 8), new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(l * .40, 0, 0), L.HANDLE, 3, { tint: .6 });
  return made[k] = G.build();
}
