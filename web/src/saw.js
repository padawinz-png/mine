// The chainsaw held in the player's hands (camera space).
import * as THREE from 'three';
import { L } from './world.js';
import { Geo, M4 } from './props.js';
import { rng } from './noise.js';
export function buildSaw(mat, mk, handGeo) {
  const R = rng(4), group = new THREE.Group(), orange = mk({ color: new THREE.Color(2.3, .72, .12) }), part = (f, m) => { const G = new Geo(); f((x, y, z, w, h, d, lay, s = 3, o = {}, r = [0, 0, 0]) => G.add(new THREE.BoxGeometry(w, h, d), M4(x, y, z, ...r), lay, s, { vary: .1, R, ...o }), (x, y, z, r0, h, k, lay, s = 3, o = {}, r = [0, 0, 0]) => G.add(new THREE.CylinderGeometry(r0, r0, h, k, 1), M4(x, y, z, ...r), lay, s, { vary: .1, R, ...o }), G); const q = new THREE.Mesh(G.build(), m); q.frustumCulled = false; group.add(q); return q; };
  part((box, cyl) => { box(0, 0, 0, .115, .12, .20, L.STEEL, 5); box(0, .068, .01, .09, .03, .15, L.STEEL, 5, { tint: .9 }); box(-.062, .0, -.03, .02, .09, .12, L.STEEL, 5, { tint: .95 }); }, orange);
  part((box, cyl) => { box(.068, .0, .02, .03, .10, .13, L.STEEL, 5, { tint: .32 }); for (let i = 0; i < 4; i++) box(.085, -.03 + i * .02, .02, .008, .007, .10, L.STEEL, 5, { tint: .8 }); box(0, -.045, .19, .035, .035, .19, L.LEATHER, 5, { tint: .35 }); box(0, .055, .20, .035, .03, .17, L.LEATHER, 5, { tint: .35 }); box(0, .005, .285, .035, .13, .03, L.LEATHER, 5, { tint: .35 }); box(-.075, .065, -.055, .02, .16, .022, L.LEATHER, 5, { tint: .35 }); box(.075, .065, -.055, .02, .16, .022, L.LEATHER, 5, { tint: .35 }); box(0, .145, -.055, .17, .022, .022, L.LEATHER, 5, { tint: .35 }); box(0, .125, -.105, .15, .07, .012, L.STEEL, 5, { tint: .3 }, [.25, 0, 0]); cyl(.05, -.03, -.115, .018, .05, 8, L.STEEL, 5, { tint: .6 }, [Math.PI / 2, 0, 0]); box(-.030, 0, -.105, .014, .11, .03, L.STEEL, 5, { tint: .6 }); }, mat);
  const BL = .42, BH = .036; part((box, cyl, G) => { box(-.03, 0, -.10 - BL / 2, .009, BH * 2 - .012, BL, L.BLADE, 4, { tint: 1 }); G.add(new THREE.CylinderGeometry(BH - .006, BH - .006, .009, 12), M4(-.03, 0, -.10 - BL, 0, 0, Math.PI / 2), L.BLADE, 4, { R }); }, mat);
  const T = new Geo(); T.add(new THREE.BoxGeometry(.013, .010, .015), M4(0, 0, 0), L.STEEL, 5, { tint: .45, R }); T.add(new THREE.BoxGeometry(.016, .010, .006), M4(0, .007, .003), L.BLADE, 5, { tint: 1.1, R }); const n = 52, chain = new THREE.InstancedMesh(T.build(), mat, n); chain.frustumCulled = false; group.add(chain);
  const hand = (x, y, z, rx, ry, rz, mir) => { const h = new THREE.Mesh(handGeo, mat); h.frustumCulled = false; h.position.set(x, y, z); h.rotation.set(rx, ry, rz); h.scale.set(mir ? -.92 : .92, .92, .92); group.add(h); return h; };
  hand(.0, .03, .22, .25, .1, .05, false); hand(-.02, .15, -.055, .2, 1.0, 1.35, true); const len = 2 * BL + 2 * Math.PI * BH; let phase = 0;
  const pose = (time, dt, rev, push, bob) => {
    phase = (phase + dt * (.12 + 3.4 * rev)) % len; for (let i = 0; i < n; i++) { let s = (phase + i * len / n) % len, y, z, a; if (s < BL) { z = -.10 - s; y = BH; a = 0; } else if ((s -= BL) < Math.PI * BH) { a = s / BH; z = -.10 - BL - Math.sin(a) * BH; y = Math.cos(a) * BH; } else if ((s -= Math.PI * BH) < BL) { z = -.10 - BL + s; y = -BH; a = Math.PI; } else { a = Math.PI + (s - BL) / BH; z = -.10 - Math.sin(a) * BH; y = Math.cos(a) * BH; } chain.setMatrixAt(i, M4(-.03, y, z, a, 0, 0)); } chain.instanceMatrix.needsUpdate = true;
    const j = .0016 + .0022 * rev + .003 * push; group.position.set(.20 - .07 * push + Math.sin(time * 97) * j + Math.sin(bob * .5) * .008, -.215 + .03 * push + Math.sin(time * 121) * j - Math.abs(Math.cos(bob * .5)) * .010, -.64 - .13 * push + Math.sin(time * .9) * .003); group.rotation.set(.10 - .06 * push + Math.sin(time * 1.4) * .008, .22 + .10 * push, -.10 - 1.15 * push * .9);
  };
  return { group, pose };
}
