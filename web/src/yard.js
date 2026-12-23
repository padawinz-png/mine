// Things the player moves by hand: logs on the shoulder, the log rack, pallets of boards, and the truck that buys them.
import * as THREE from 'three';
import { L, SPOT, groundH, pathX } from './world.js';
import { Geo, M4 } from './props.js';
import { rng } from './noise.js';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI, ez = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
export const LOG = 2.6, LOG_R = .262, BOARD_PRICE = 6;          // metres, metres, money per board
export const PALLET = { size: 40, max: 100 };          // boards that make a full pallet (debug setting), and the most that fit under the stacker
export const RACK_MAX = 22;
const PARK = V3(8.6, 0, .9);
export const palletSlot = i => { const row = Math.floor(i / 4), c = i % 4; return V3(((i * 7) % 5 - 2) * .008, .165 + row * .05, (c - 1.5) * .352); };

export class Yard {
  constructor(mat, green, red, logGeos, boardGeo, colliders, ev) {
    this.ev = ev; this.mat = mat; this.logGeos = logGeos; this.boardGeo = boardGeo; this.colliders = colliders; this.group = new THREE.Group(); this.loose = []; this.rack = []; this.pallets = []; this.push = null; this.truck = { s: 'home', t: 0 };
    const R = rng(12), kit = G => ({ G, box: (x, y, z, w, h, d, lay, s = 1.4, o = {}, r = [0, 0, 0]) => G.add(new THREE.BoxGeometry(w, h, d), M4(x, y, z, ...r), lay, s, { vary: .12, R, ...o }), cyl: (x, y, z, r0, h, k, lay, s = 2, o = {}, r = [0, 0, 0]) => G.add(new THREE.CylinderGeometry(r0, r0, h, k, 1), M4(x, y, z, ...r), lay, s, { grain: 'cyl', vary: .14, R, ...o }) });
    this.part = (f, m, parent = this.group) => { const G = new Geo(); f(kit(G)); const o = new THREE.Mesh(G.build(), m); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
    // log rack beside the log deck
    const X = SPOT.rack.x, Z = -4.9, H = 2.25; this.rackAt = V3(X, 0, Z);
    this.part(k => { for (const x of [-.9, .9]) { for (const z of [-1.78, 1.78]) { k.box(X + x, H / 2, Z + z, .15, H, .15, L.TIMBER, 1.3, { grain: 'cyl' }); k.box(X + x, .5, Z + z * 1.17, .10, 1.15, .10, L.TIMBER, 1.3, { grain: 'cyl', tint: .85 }, [z > 0 ? -.5 : .5, 0, 0]); } k.box(X + x, .12, Z, .16, .16, 4.2, L.TIMBER, 1.3, { grain: 'z' }); } for (const z of [-1.78, 1.78]) k.box(X, .12, Z + z, 1.9, .12, .12, L.TIMBER, 1.3, { grain: 'x', tint: .85 }); }, mat);
    this.rackBox = { min: [X - 1.3, -.2, Z - 1.9], max: [X + 1.3, 1, Z + 1.9], kind: 'wood' }; colliders.push(this.rackBox);
    this.rackMesh = logGeos.map(g => { const m = new THREE.InstancedMesh(g, mat, RACK_MAX); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; this.group.add(m); return m; });
    // hand pallet truck, only shown while a pallet is being moved
    this.jack = this.part(k => { for (const x of [-.27, .27]) k.box(x, .07, .05, .15, .05, 1.35, L.STEEL, 2, { tint: .9 }); k.box(0, .22, .84, .62, .34, .16, L.STEEL, 2); k.box(0, .74, 1.02, .05, .95, .05, L.STEEL, 2, { tint: .9 }, [.35, 0, 0]); k.box(0, 1.20, 1.18, .42, .05, .05, L.STEEL, 2, { tint: .6 }); for (const x of [-.13, .13]) k.cyl(x, .09, .90, .09, .06, 10, L.STEEL, 3, { tint: .4 }, [0, 0, PI / 2]); }, red); this.jack.visible = false;
    // flatbed truck, facing -x
    const T = this.tr = new THREE.Group(); this.group.add(T);
    this.part(k => { k.box(-2.0, 1.28, 0, 1.15, 1.25, 1.8, L.STEEL, 1); k.box(-2.02, 1.98, 0, 1.25, .12, 1.9, L.STEEL, 1, { tint: .85 }); k.box(-3.05, .98, 0, 1.0, .72, 1.3, L.STEEL, 1); for (const s of [-1, 1]) { k.box(-3.0, .92, s * .82, 1.15, .10, .42, L.STEEL, 1, { tint: .8 }); k.box(-2.0, .62, s * .95, 1.0, .08, .3, L.STEEL, 1, { tint: .6 }); } }, green, T);
    this.part(k => { k.box(.4, .72, 0, 5.4, .16, .8, L.STEEL, 1.5, { tint: .45 }); for (let i = 0; i < 8; i++) k.box(-1.2 + i * .52, .92, 0, .50, .08, 2.1, L.PLANKS, 1, { grain: 'z', tint: 1 }); for (const s of [-1, 1]) k.box(.62, .86, s * 1.07, 4.2, .16, .06, L.TIMBER, 1.3, { grain: 'x' }); k.box(-1.36, 1.45, 0, .07, 1.0, 2.0, L.PLANKS, 1, { grain: 'z', tint: .9 }); k.box(-3.57, .98, 0, .05, .55, .9, L.STEEL, 3, { tint: .5 }); k.box(-3.66, .55, 0, .10, .14, 1.9, L.STEEL, 2, { tint: 1 }); for (const s of [-1, 1]) k.cyl(-3.55, 1.12, s * .62, .13, .12, 10, L.BLADE, 2, { tint: 1.2 }, [0, 0, PI / 2]); k.cyl(-1.5, 1.9, -.98, .05, 1.5, 7, L.STEEL, 2, { tint: .7 }); }, mat, T);
    const glass = new THREE.MeshStandardMaterial({ color: 0x1b2a33, roughness: .15, metalness: .3 }); for (const [x, y, z, w, h, d] of [[-2.59, 1.58, 0, .02, .48, 1.5], [-2.0, 1.58, .91, .75, .45, .02], [-2.0, 1.58, -.91, .75, .45, .02]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), glass); m.position.set(x, y, z); T.add(m); }
    this.wheels = []; for (const x of [-2.95, 1.55]) for (const s of [-1, 1]) { const o = this.part(k => { k.cyl(0, 0, 0, .43, .26, 14, L.LEATHER, 3, { tint: .22 }, [PI / 2, 0, 0]); k.cyl(0, 0, 0, .23, .28, 8, L.STEEL, 3, { tint: 1, vary: .5 }, [PI / 2, 0, 0]); }, mat, T); o.position.set(x, .43, s * .86); this.wheels.push(o); }
    this.truckBox = { min: [PARK.x - 3.7, -.2, PARK.z - 1.1], max: [PARK.x + 2.8, 2, PARK.z + 1.1], kind: 'stone' }; colliders.push(this.truckBox);
    this.road = new THREE.CatmullRomCurve3([[8.6, .9], [6.2, .9], [3.6, 1.6], [pathX(6) + .3, 5.5], [pathX(12), 12], [pathX(20), 20], [pathX(29), 29], [pathX(38), 38]].map(p => V3(p[0], 0, p[1]))); this.road.arcLengthDivisions = 300; this.place(0);
  }
  has(o) { return this.colliders.includes(o); }
  solid(o, on) { const i = this.colliders.indexOf(o); if (on && i < 0) this.colliders.push(o); if (!on && i >= 0) this.colliders.splice(i, 1); }

  // ---- logs lying around
  drop(sp, x, z, yaw) {
    const m = new THREE.Mesh(this.logGeos[sp], this.mat); m.castShadow = m.receiveShadow = true; const c = Math.cos(yaw), s = -Math.sin(yaw), a = groundH(x - c * 1.1, z - s * 1.1), b = groundH(x + c * 1.1, z + s * 1.1), y = Math.max((a + b) / 2, groundH(x, z)) + LOG_R * .92;
    m.position.set(x, y, z); m.quaternion.setFromUnitVectors(V3(1, 0, 0), V3(c * 2.2, b - a, s * 2.2).normalize()); this.group.add(m); const o = { sp, x, z, y, yaw, c, s, m }; this.loose.push(o); return o;
  }
  take(o) { this.group.remove(o.m); this.loose.splice(this.loose.indexOf(o), 1); return o.sp; }
  store(sp) { if (this.rack.length >= RACK_MAX) return false; this.rack.push(sp); this.fillRack(); return true; }
  unstore() { const s = this.rack.pop(); this.fillRack(); return s; }
  fillRack() { const n = [0, 0]; let i = 0, y = .2 + LOG_R; for (let row = 0; i < this.rack.length; row++) { const k = row % 2 ? 5 : 6; for (let q = 0; q < k && i < this.rack.length; q++, i++) { const sp = this.rack[i]; this.rackMesh[sp].setMatrixAt(n[sp]++, M4(this.rackAt.x + ((i * 5) % 7 - 3) * .02, y, this.rackAt.z + (q - (k - 1) / 2) * .555, i * 1.7, 0, 0)); } y += .47; } this.rackMesh.forEach((m, s) => { m.count = n[s]; m.instanceMatrix.needsUpdate = true; }); this.rackBox.max[1] = Math.max(.4, y); }
  floor(x, z, y) { let h = -99; for (const o of this.loose) { const dx = x - o.x, dz = z - o.z, a = dx * o.c + dz * o.s, e = Math.abs(dz * o.c - dx * o.s); if (Math.abs(a) < 1.35 && e < LOG_R + .12) h = Math.max(h, o.y + Math.sqrt(Math.max(0, LOG_R ** 2 - Math.max(0, e - .12) ** 2))); } return h; }

  // ---- pallets
  pallet(n = 0) {
    const g = new THREE.Group(); this.palletGeo = this.palletGeo || (() => { const m = this.part(k => { for (const z of [-.62, 0, .62]) k.box(0, .055, z, 2.4, .09, .09, L.TIMBER, 1.4, { grain: 'x', tint: .9 }); for (let i = 0; i < 8; i++) k.box(-1.12 + i * .32, .12, 0, .16, .03, 1.45, L.PLANKS, 1.2, { grain: 'z', tint: 1.1 }); }, this.mat); this.group.remove(m); return m.geometry; })();
    const b = new THREE.Mesh(this.palletGeo, this.mat), s = new THREE.InstancedMesh(this.boardGeo, this.mat, PALLET.max); for (let i = 0; i < PALLET.max; i++) { const p = palletSlot(i); s.setMatrixAt(i, M4(p.x, p.y, p.z)); } s.computeBoundingSphere(); for (const o of [b, s]) { o.castShadow = o.receiveShadow = true; g.add(o); } this.group.add(g);
    const p = { g, s, n: 0, yaw: 0, box: { min: [0, 0, 0], max: [0, 0, 0], kind: 'wood' } }; this.setN(p, n); return p;
  }
  setN(p, n) { p.n = p.s.count = Math.max(0, Math.min(PALLET.max, n)); p.box.max[1] = p.g.position.y + .15 + Math.ceil(p.n / 4) * .05; }
  put(p, x, z, yaw) { p.yaw = yaw; p.g.position.set(x, groundH(x, z), z); p.g.rotation.y = yaw; const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw)), hx = c * 1.2 + s * .72, hz = s * 1.2 + c * .72; p.box.min = [x - hx, -5, z - hz]; p.box.max = [x + hx, 0, z + hz]; this.setN(p, p.n); this.solid(p.box, true); return p; }
  grab(p, P) { this.solid(p.box, false); const i = this.pallets.indexOf(p); if (i >= 0) this.pallets.splice(i, 1); this.push = p; p.lag = 0; p.from = p.g.position.clone(); const d = p.g.rotation.y - P.yaw; p.half = Math.round(d / PI) * PI; p.off = d - p.half; }
  release() { const p = this.push; this.push = null; this.jack.visible = false; this.pallets.push(p); this.put(p, p.g.position.x, p.g.position.z, p.g.rotation.y); return p; }
  sell() { const p = this.push; this.push = null; this.jack.visible = false; this.truck = { s: 'load', t: 0, p, from: p.g.position.clone(), yaw: p.g.rotation.y }; return p.n * BOARD_PRICE; }
  nearTruck() { const p = this.push && this.push.g.position; return !!p && this.truck.s === 'home' && Math.hypot(Math.max(0, Math.abs(p.x - PARK.x) - 2.6), Math.max(0, Math.abs(p.z - PARK.z) - 1.1)) < 1.5; }

  place(u) { const p = this.road.getPointAt(u), d = this.road.getTangentAt(u); this.tr.position.set(p.x, groundH(p.x, p.z), p.z); this.tr.rotation.y = Math.atan2(d.z, -d.x); const a = u * this.road.getLength() / .43; for (const w of this.wheels) w.rotation.z = a; }
  update(dt, P) {     // returns true while something casts a moving shadow
    let moved = false; const p = this.push;
    if (p) { p.lag = Math.min(1, p.lag + dt * 2.2); const k = ez(p.lag), x = P.x - Math.sin(P.yaw) * 1.95, z = P.z - Math.cos(P.yaw) * 1.95; p.g.position.set(p.from.x + (x - p.from.x) * k, groundH(x, z) + .05 * k, p.from.z + (z - p.from.z) * k); p.g.rotation.y = P.yaw + p.half + p.off * (1 - k); this.jack.visible = true; this.jack.position.set(x, groundH(x, z), z); this.jack.rotation.y = P.yaw; moved = true; }
    const T = this.truck; if (T.s !== 'home') {
      T.t += dt; moved = true; const next = s => { T.s = s; T.t = 0; };
      if (T.s === 'load') { const k = ez(T.t / 1.3), to = V3(PARK.x + .6, .96, PARK.z), g = T.p.g; g.position.lerpVectors(T.from, to, k); g.position.y += Math.sin(k * PI) * .75; let dy = -T.yaw; dy = Math.atan2(Math.sin(dy * 2), Math.cos(dy * 2)) / 2; g.rotation.y = T.yaw + dy * k; if (T.t > 1.7) { this.tr.worldToLocal(g.position); g.rotation.y = 0; this.tr.add(g); this.solid(this.truckBox, false); this.ev.play('truck'); next('go'); } }
      else if (T.s === 'go') { const u = Math.min(1, T.t / 8); this.place(u * u * (1.6 - .6 * u)); if (u >= 1) { this.tr.visible = false; if (T.p) this.tr.remove(T.p.g); T.p = null; next('away'); } }
      else if (T.s === 'away') { if (T.t > 4) { this.tr.visible = true; next('back'); this.ev.play('truck'); } }
      else { const u = 1 - Math.min(1, T.t / 8); this.place(u * u * (1.6 - .6 * u)); if (u <= 0) { this.solid(this.truckBox, true); this.ev.home(); next('home'); } }
      if (T.s === 'go' || T.s === 'back') { const c = Math.cos(this.tr.rotation.y), s = -Math.sin(this.tr.rotation.y); for (const a of [-2.6, -.6, 1.4]) { const dx = P.x - this.tr.position.x - c * a, dz = P.z - this.tr.position.z - s * a, d = Math.hypot(dx, dz) || .01; if (d < 1.45) { P.x += dx / d * (1.45 - d); P.z += dz / d * (1.45 - d); } } }
    }
    return moved;
  }
  save() { return { rack: this.rack, loose: this.loose.map(o => [o.sp, +o.x.toFixed(2), +o.z.toFixed(2), +o.yaw.toFixed(2)]), pallets: [...this.pallets, ...(this.push ? [this.push] : [])].map(p => [p.n, +p.g.position.x.toFixed(2), +p.g.position.z.toFixed(2), +p.g.rotation.y.toFixed(2)]) }; }
  load(q) { if (!q) return; this.rack = (q.rack || []).slice(0, RACK_MAX).map(s => s ? 1 : 0); this.fillRack(); for (const o of q.loose || []) if (o.every(Number.isFinite)) this.drop(o[0] ? 1 : 0, o[1], o[2], o[3]); for (const o of q.pallets || []) if (o.every(Number.isFinite)) this.pallets.push(this.put(this.pallet(o[0]), o[1], o[2], o[3])); }
}
