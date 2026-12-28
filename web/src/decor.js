// Small things that make the valley full: bushes and ferns, stones along paths and shores, water lilies.
import * as THREE from 'three';
import { Kit } from './kit.js';
import { Geo, buildGeo, M4 } from './props.js';
import { Leafy } from './foliage.js';
import { L, LAKE, POND, WATER, PLAZA, groundH, groundLayer, open, inField, inHut, inBarn, inCoop, onRoad, shore, PASTURE, RUN, HOUSES, BOX } from './world.js';
import { squares } from './squares.js';
import { rng, fbm } from './noise.js';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), UP = V3(0, 1, 0), PI = Math.PI, polar = (a, r, y) => V3(Math.cos(a) * r, y, Math.sin(a) * r);

function bush(sp, seed) {
  const G = new Leafy(), R = rng(seed), c = V3(0, .05, 0); for (const [n, pitch, len, y] of [[8, .30, .70, .06], [7, .82, .82, .12], [4, 1.3, .85, .18]]) for (let i = 0; i < n; i++) { const a = (i + .5 * R()) / n * 2 * PI + pitch * 3, p = pitch + (R() - .5) * .2, dir = polar(a, Math.cos(p), Math.sin(p)), side = V3(-Math.sin(a), 0, Math.cos(a)).applyAxisAngle(dir, (R() - .5) * 1.4); G.card(polar(a, .05, y), dir, side, len * (.85 + .3 * R()), len * 1.1, sp, R, { c, ao: [.35, 1], droop: .10, tint: 1.35 + .4 * R(), up: .6 }); }
  return buildGeo(G.p, G.n, G.u, G.d);
}
function fern(seed) { const G = new Leafy(), R = rng(seed); for (let i = 0; i < 9; i++) { const a = (i + .6 * R()) / 9 * 2 * PI, p = .75 + .35 * R(), dir = polar(a, Math.cos(p), Math.sin(p)); G.card(polar(a, .03, 0), dir, V3(-Math.sin(a), 0, Math.cos(a)), .62 + .2 * R(), .30, 3, R, { c: V3(0, -.3, 0), ao: [.45, 1], droop: .62, seg: 3, tint: 1.15 + .4 * R(), up: .8 }); } return buildGeo(G.p, G.n, G.u, G.d); }

export function buildDecor(mat, matLeaf, matC) {
  const g = new THREE.Group(), R = rng(515), P = V3(), Q = new THREE.Quaternion(), S = V3(), M = new THREE.Matrix4(), small = [];
  const put = (geo, m_, list, cast) => { for (const l of squares(list, 30)) { const m = new THREE.InstancedMesh(geo, m_, l.length); l.forEach((q, i) => { P.set(q.x, (q.y === undefined ? groundH(q.x, q.z) : q.y) - (q.d || 0), q.z); Q.setFromAxisAngle(UP, R() * 6.283); const k = q.s * (.85 + R() * .3); S.set(k, q.s * (q.flat || 1), k); m.setMatrixAt(i, M.compose(P, Q, S)); }); m.castShadow = !!cast; m.receiveShadow = true; m.computeBoundingSphere(); g.add(m); } };
  const grass = (x, z, m) => [[0, 0], [m, 0], [-m, 0], [0, m], [0, -m]].every(([a, b]) => { const l = groundLayer(x + a, z + b); return l === L.GRASS || l === L.FOREST; }), used = (x, z) => inField(x, z, 1.4) || inHut(x, z, 1.6) || inBarn(x, z, .9) || inCoop(x, z, .9) || onRoad(x, z, 1.3) || shore(x, z) < 1.2 || Math.hypot(x - BOX.x, z - BOX.z) < 2 || Math.hypot(x - PLAZA.x, z - PLAZA.z) < PLAZA.r + 1 || [PASTURE, RUN].some(q => x > q.x0 - .5 && x < q.x1 + .5 && z > q.z0 - .5 && z < q.z1 + .5) || Object.values(HOUSES).some(h => Math.abs(x - h.x) < 6 && z > h.z - 4.5 && z < h.z + 7);
  const find = (n, size, gap, ok) => { const l = []; for (let t = 0; t < n * 60 && l.length < n; t++) { const x = (R() - .5) * 170, z = (R() - .5) * 150; if (Math.hypot(x, z) > 88 || used(x, z) || !ok(x, z) || !grass(x, z, .7) || l.some(q => Math.hypot(q.x - x, q.z - z) < gap)) continue; l.push({ x, z, s: size * (.7 + R() * .7), d: .05 }); } return l; };
  const thick = (x, z) => fbm(x / 9 + 30, 2, z / 9, 2), brink = (x, z) => open(x, z, 0) ? thick(x, z) > .22 && z > 6 : thick(x, z) > -.05;
  put(bush(2, 5), matLeaf, find(150, 1.25, 1.3, brink), true); put(bush(1, 8), matLeaf, find(70, 1.1, 1.3, brink), true); put(fern(4), matLeaf, find(260, .95, .7, (x, z) => !open(x, z, 0) && thick(x + 40, z) > -.02));
  // stones where a path or the shore meets the grass
  const stone = new Geo(); stone.add(new THREE.IcosahedronGeometry(1, 1), M4(0, 0, 0, 0, 0, 0, 1, .62, .8), L.ROCK, .45, { R, jit: .28, tint: 1.25, vary: .15 }); const st = [];
  for (let t = 0; t < 26000 && st.length < 620; t++) { const x = -44 + R() * 116, z = -20 + R() * 40, l = groundLayer(x, z); if (l !== L.ROAD && l !== L.GRAVEL || shore(x, z) < 1 || inHut(x, z, .9) || inBarn(x, z, 1) || inCoop(x, z, 1) || inField(x, z, .3)) continue; const a = R() * 6.283, e = groundLayer(x + Math.cos(a) * .3, z + Math.sin(a) * .3); if (e !== L.GRASS) continue; st.push({ x: x + Math.cos(a) * .14, z: z + Math.sin(a) * .14, s: .05 + R() ** 2 * .11, d: .01 }); }
  for (const [w, n] of [[POND, 46], [LAKE, 90]]) for (let i = 0, t = 0; i < n && t < 6000; t++) { const a = R() * 6.283, r = (w.r || w.rx) * (.85 + .35 * R()), x = w.x + Math.cos(a) * r, z = w.z + Math.sin(a) * (w.r ? r : r * w.rz / w.rx), d = shore(x, z); if (d < -.35 || d > .45 || Math.abs(x - w.x) < 1.8 && z < w.z && !w.r) continue; st.push({ x, z, s: .12 + R() ** 2 * .30, d: .04 }); i++; }
  put(stone.build(), mat, st, false);
  // lilies: round leaves with a notch, and here and there a flower
  const K = new Kit(4); for (const [w, y, n] of [[POND, WATER.pond, 9], [LAKE, WATER.lake, 34]]) { const at = []; for (let t = 0; at.length < n && t < 4000; t++) { const a = R() * 6.283, x = w.x + Math.cos(a) * (w.r || w.rx) * R(), z = w.z + Math.sin(a) * (w.r || w.rz) * R(), d = shore(x, z); if (d > -.55 || (w.rx && (d < -3.4 || Math.abs(x - w.x) < 3 || fbm(x / 5, 3, z / 5, 1) < .02)) || (w.r && Math.abs(x - w.x) < .3) || at.some(q => Math.hypot(q[0] - x, q[1] - z) < .42)) continue; at.push([x, z]); const r = .17 + .12 * R(), h = y + .018, b = R() * 6.283; K.add(new THREE.CircleGeometry(r, 14, .25, 5.8), M4(x, h, z, -PI / 2, 0, b), R() < .5 ? 0x4f9a44 : 0x6db04a, { lay: 37 }); K.add(new THREE.CircleGeometry(r * .8, 14, .25, 5.8), M4(x, h + .004, z, -PI / 2, 0, b), 0x86c45c, { lay: 37 }); if (R() < .4) { const c = R() < .5 ? 0xffd9e6 : 0xfff6ee; for (const [n2, l, up] of [[7, .11, .35], [5, .08, .9]]) for (let i = 0; i < n2; i++) { const q = i / n2 * 6.283 + up; K.leaf(V3(x + .05, h + .02, z), V3(Math.cos(q), up, Math.sin(q)), l, .028, c, { seg: 2 }); } K.ball(x + .05, h + .05, z, .02, .02, .02, 0xf2b52a, { lay: 37, seg: [6, 5] }); } } }
  const lil = new THREE.Mesh(K.build(), matC); lil.receiveShadow = true; g.add(lil); return { group: g, season: s => { lil.visible = s < 3; } };
}
