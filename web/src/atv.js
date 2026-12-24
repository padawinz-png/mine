// The ATV and the log wagon behind it. The models and their sizes come from tools/atv/models.py.
// Both have +x forward. (x, z, h) is the middle of the ATV's rear axle and its heading; w is the heading of the wagon, which follows from where the coupling goes.
import * as THREE from 'three';
import { L, groundH, onRoad, EDGE } from './world.js';
import { unpackParts } from './truck.js';
import { makeMaterial } from './material.js';
import { Pile } from './pile.js';
import { M4 } from './props.js';
import { BAG_H, BAG_L, BAG_W } from './bags.js';
import { BAG, BEAM, flat, pack, unpack } from './goods.js';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI, cl = (v, a, b) => Math.max(a, Math.min(b, v)), norm = a => Math.atan2(Math.sin(a), Math.cos(a));
const R = .30, WB = 1.24, BALL = -.55, HITCH = .42, EYE = 2.35, WR = .24, BED = .58, FOLD = 1.0;      // wheel radius, wheelbase, coupling, wagon wheels, bunk height, sharpest angle between the two
export const PARK = { x: -3.2, z: .4, h: 0 }, ATV_PRICE = 650;
export const HOLD = { log: 5, plank: 45, bag: 36 };          // what fits between the stakes, one kind at a time
export const sort = k => k === BAG ? 'bag' : flat(k) ? 'plank' : k <= BEAM ? 'log' : null;
const HULL = [[-.12, .56], [.50, .56], [1.12, .56]], CART = [[-.75, .60], [0, .60], [.75, .60]];      // circles that stand for the two when they bump into things
const LOGS = [[0, -.275], [0, .275], [.49, -.275], [.49, .275], [.90, 0]];
const slot = (i, [k, sp]) => {
  if (k === BAG) { const c = i % 6; return M4((c % 3 - 1) * (BAG_L + .03), BED + .01 + BAG_H * (Math.floor(i / 6) * .94 + .5), (c < 3 ? -.5 : .5) * (BAG_W + .04), 0, i * 2.6 % 1 > .5 ? PI : 0, 0); }
  if (flat(k)) return M4(((i * 7) % 5 - 2) * .008, BED + .028 + Math.floor(i / 3) * .05, (i % 3 - 1) * .356);
  const [y, z] = LOGS[i], b = k === BEAM; return M4(((i * 3) % 5 - 2) * .02 - .02, BED + (b ? .175 : .265) + y * (b ? .72 : 1), z, b ? 0 : i * 1.7, 0, 0);
};

export class Atv {
  // ev: play, dust, dirty(), changed()
  constructor(mat, geoOf, solids, forest, yard, hands, ev) {
    Object.assign(this, { solids, forest, yard, ev, own: false, riding: false, x: PARK.x, z: PARK.z, h: PARK.h, w: PARK.h, v: 0, st: 0, load: [], job: null, rev: 0, thr: 0, stall: 0, slim: 0, spin: 0, puff: 0, lv: [0, 0, 0, 0, 0, 0], group: new THREE.Group(), models: [] });
    const info = window.ASSETS.atvParts, G = unpackParts(window.ASSETS.atv, info); this.metal = makeMaterial({ vertexColors: true, envMapIntensity: .7 }, { gloss: true });
    const mesh = (k, parent) => { const o = new THREE.Mesh(G[k], this.metal); o.castShadow = o.receiveShadow = true; parent.add(o); this.models.push({ o, near: G[k], far: G[k + '~'] }); return o; }, at = (parent, x, y, z) => { const o = new THREE.Group(); o.position.set(x, y, z); parent.add(o); return o; };
    this.car = new THREE.Group(); this.cart = new THREE.Group(); this.car.rotation.order = this.cart.rotation.order = 'YZX'; this.group.add(this.car, this.cart); mesh('atv.body', this.car); mesh('wagon.body', this.cart);
    const b = info['atv.bars']; this.bars = at(this.car, b[3], b[4], b[5]); mesh('atv.bars', this.bars); this.front = []; this.wheels = [];
    const wheel = (k, parent, x, y, z, s, steer) => { const hub = at(parent, x, y, z * s), o = at(hub, 0, 0, 0); if (s < 0) mesh(k, o).rotation.y = PI; else mesh(k, o); if (steer) this.front.push(hub); this.wheels.push({ o, r: y }); };
    for (const s of [-1, 1]) { const f = info['atv.wheelF'], r = info['atv.wheelR'], q = info['wagon.wheel']; wheel('atv.wheelF', this.car, f[3], f[4], f[5], s, true); wheel('atv.wheelR', this.car, r[3], r[4], r[5], s); for (const e of [-1, 1]) wheel('wagon.wheel', this.cart, q[3] * e, q[4], q[5], s); }
    this.fists = [-1, 1].map(s => { const o = hands.fist(V3(-.085, .203, s * .355), V3(.10, 0, -s), V3(-.8, -.42, s * .22), s < 0); o.visible = false; this.bars.add(o); return o; });
    this.pile = new Pile(this.cart, geoOf, mat, HOLD.plank);
    // a soft dark patch under both while driving, instead of a real shadow that would have to be drawn again all the time
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 6, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,.62)'); r.addColorStop(.55, 'rgba(0,0,0,.40)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const m = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    this.blobs = [[this.car, .5, 3.0, 1.9], [this.cart, 0, 3.5, 1.9]].map(([p, x, l, w]) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(l, w).rotateX(-PI / 2), m); o.position.set(x, .035, 0); o.visible = false; p.add(o); return o; }); this.group.visible = false;
  }
  shine(tex) { this.metal.envMap = tex; }
  detail(P) { const d = Math.min(Math.hypot(P.x - this.x, P.z - this.z), Math.hypot(P.x - this.cx, P.z - this.cz)), far = d > (this.isFar ? 13 : 14.5); if (far !== this.isFar) { this.isFar = far; this.shade(false); } }
  shade(on) { for (const m of this.models) m.o.geometry = on || this.isFar ? m.far : m.near; }
  setOwn(v) { if (!v && this.riding) this.ride(false); this.own = v; this.group.visible = v; this.job = null; if (v) this.settle(); this.ev.dirty(); }
  place(x, z, h) { Object.assign(this, { x, z, h, w: h, v: 0, st: 0, job: null }); this.settle(); this.ev.dirty(); }
  settle() { this.gather(); for (let i = 0; i < 30 && this.resolve() > .01; i++); this.pose(1); }
  // drop the real shadow while driving
  ride(on) { this.riding = on; this.v = 0; for (const o of [...this.fists, ...this.blobs]) o.visible = on; this.casts(); this.ev.dirty(); }
  casts() { for (const m of this.models) m.o.castShadow = !this.riding; for (const o of this.pile.m.values()) o.castShadow = !this.riding; }
  get seat() { const c = Math.cos(this.h), s = Math.sin(this.h); return { x: this.x + c * .12, z: this.z - s * .12 }; }
  get cart_() { return { x: this.cx, z: this.cz }; }
  beside(s) { const f = this.seat; return { x: f.x + Math.sin(this.h) * s, z: f.z + Math.cos(this.h) * s }; }      // s > 0 is the right side
  get onRoad() { return this.own && (onRoad(this.x, this.z, 1.2) || onRoad(this.cx, this.cz, 1.2)); }

  // ---- the load
  get n() { return this.load.length; }
  get sort() { return this.n ? sort(this.load[0][0]) : null; }
  space(k) { const s = sort(k); return !s || this.n && s !== this.sort ? 0 : HOLD[s] - this.n; }
  add(q) { if (this.space(q[0]) < 1) return false; this.load.push(q); this.draw(); return true; }
  pop() { const q = this.load.pop(); this.draw(); return q; }
  draw() { this.pile.set(this.load, slot); this.casts(); this.ev.dirty(); }
  // move goods one by one; step() returns false when there is nothing left to do
  start(step) { this.job = { step, t: 0, x: this.cx, z: this.cz }; }

  // ---- bumping into things
  gather() {
    const x = (this.x + this.cx) / 2 || this.x, z = (this.z + this.cz) / 2 || this.z, y = this.car.position.y, near = this.near = []; const T = this.yard.truck;
    for (const t of this.forest.trees) { if (t.gone || Math.abs(t.x - x) > 7 || Math.abs(t.z - z) > 7) continue; let tall = !t.bodies; if (t.bodies) for (const b of t.bodies) if (b.state === 'stand' && this.forest.top(b) > .3) tall = true; if (tall) near.push({ x: t.x, z: t.z, r: t.R }); }
    for (const b of this.solids) if (b.max[1] > y + .34 && b.min[1] < y + 1.4 && b.min[0] < x + 8 && b.max[0] > x - 8 && b.min[2] < z + 8 && b.max[2] > z - 8) near.push(b);
    if (this.npc && this.npc.shown) near.push({ x: this.npc.x, z: this.npc.z, r: .22 });
    if (T.s === 'go' || T.s === 'come') { const a = T.root.rotation.y, o = T.root.position; for (let q = -3.8; q <= 5.6; q += 1.3) near.push({ x: o.x + Math.cos(a) * q, z: o.z - Math.sin(a) * q, r: 1.25 }); }
  }
  // pushes the two out of what they stand in; returns how deep the deepest contact was
  resolve() {
    let deep = 0; const touch = (px, pz, r, slim, f) => { for (const o of this.near) { let dx, dz, d, k; if (o.min) { dx = px - cl(px, o.min[0], o.max[0]); dz = pz - cl(pz, o.min[2], o.max[2]); d = Math.hypot(dx, dz); k = r - d; if (d < 1e-4) { const e = [px - o.min[0], o.max[0] - px, pz - o.min[2], o.max[2] - pz], i = e.indexOf(Math.min(...e)); dx = [-1, 1, 0, 0][i]; dz = [0, 0, -1, 1][i]; d = 1; k = r + e[i]; } } else { dx = px - o.x; dz = pz - o.z; d = Math.hypot(dx, dz) || .001; k = r - slim + o.r - d; } if (k > .001) { deep = Math.max(deep, k); f(dx / d, dz / d, k); return; } } };
    for (const [q, r] of HULL) { const c = Math.cos(this.h), s = -Math.sin(this.h); touch(this.x + c * q, this.z + s * q, r, 0, (nx, nz, d) => { const rx = c * (q - .5), rz = s * (q - .5), into = c * nx + s * nz; this.x += nx * d; this.z += nz * d; this.h += (nx * rz - nz * rx) * d * .9; if (into * this.v < 0) this.v *= 1 - into * into; this.follow(); }); }
    for (const [q, r] of CART) { const c = Math.cos(this.w), s = -Math.sin(this.w); touch(this.cx + c * q, this.cz + s * q, r, this.slim, (nx, nz, d) => { const rx = c * (q - EYE), rz = s * (q - EYE), a = c * nx + s * nz; this.w += (nx * rz - nz * rx) * d / (rx * rx + rz * rz); this.x += c * a * d; this.z += s * a * d; if (a * this.v < 0) this.v *= 1 - a * a; this.fold(); this.follow(); }); }
    return deep;
  }
  get hitch() { return [this.x + Math.cos(this.h) * BALL, this.z - Math.sin(this.h) * BALL]; }
  follow() { const [x, z] = this.hitch; this.cx = x - Math.cos(this.w) * EYE; this.cz = z + Math.sin(this.w) * EYE; }
  fold() { const f = norm(this.h - this.w); if (Math.abs(f) > FOLD) this.w = this.h - Math.sign(f) * FOLD; }
  // mx, my: the stick. speed: a setting for testing
  drive(dt, mx, my, speed) {
    const k = this.n ? this.n / HOLD[this.sort] : 0, top = 8.5 * speed * (1 - .3 * k) * (this.bump > .12 ? .4 : 1), t = Math.abs(my) < .1 ? 0 : cl(my * 1.5, -1, 1), want = t > 0 ? top * t : 2.6 * t, faster = Math.abs(want) > Math.abs(this.v) && want * this.v >= 0, a = (faster ? 4.2 - 1.4 * k : t ? 8 : 3.2) * dt; this.v += cl(want - this.v, -a, a); this.thr = Math.abs(t);
    let s; if (this.v < -.01 || t < 0 && this.v < .15) { const f = norm(this.h - this.w), go = -mx * .55; s = cl(Math.atan(WB * (Math.sin(f) / EYE + 1.5 * (f - go))), -.62, .62); }      // backwards the stick steers the wagon, and the front wheels are turned to match
    else s = -mx * (.60 - .40 * Math.min(1, this.v / 8)); this.st += cl(s - this.st, -2.8 * dt, 2.8 * dt);
    this.gather(); const n = Math.max(1, Math.ceil(Math.abs(this.v) * dt / .1)), h0 = this.h;
    for (let i = 0; i < n; i++) {
      const was = [this.x, this.z, this.h, this.w], q = this.v * dt / n, [ox, oz] = this.hitch; this.x += Math.cos(this.h) * q; this.z -= Math.sin(this.h) * q; this.h += q * Math.tan(this.st) / WB; const r = Math.hypot(this.x, this.z); if (r > EDGE - 3) { this.x *= (EDGE - 3) / r; this.z *= (EDGE - 3) / r; this.v *= .9; }
      const [x, z] = this.hitch; this.w += (-(x - ox) * Math.sin(this.w) - (z - oz) * Math.cos(this.w)) / EYE; this.fold(); this.follow(); let deep = 0; for (let j = 0; j < 5; j++) if ((deep = this.resolve()) < .004) break;
      if (deep > .06 && deep > (this.stuck || 0) + .004) { [this.x, this.z, this.h, this.w] = was; this.follow(); this.v = 0; break; } this.stuck = deep;
    }
    // a wagon wedged between trees is let through after a moment, or it could stay there for good
    this.stall = this.thr > .3 && Math.abs(this.v) < .25 ? Math.min(2.2, this.stall + dt) : Math.max(0, this.stall - dt * .5); this.slim = .32 * cl(this.stall - 1, 0, 1); this.spin += this.v * dt; return this.h - h0;
  }
  surface(x, z) { const g = groundH(x, z), t = Math.max(this.forest.floor(x, z, g), this.yard.floor(x, z, g)); return t > g ? Math.min(t, g + .7) : g; }
  // stand on the ground with every wheel; k: how quickly the springs follow
  pose(k) {
    this.follow(); const c = Math.cos(this.h), s = Math.sin(this.h), d = Math.cos(this.w), e = Math.sin(this.w), H = this.lv, hs = [[WB, -.5], [WB, .5], [0, -.47], [0, .47]].map(([x, z]) => [this.x + c * x + s * z, this.z - s * x + c * z]); hs.push([this.cx - e * .53, this.cz - d * .53], [this.cx + e * .53, this.cz + d * .53]); this.bump = 0;
    hs.forEach(([x, z], i) => { const y = this.surface(x, z); if (i < 4) this.bump = Math.max(this.bump, y - groundH(x, z)); H[i] += (y - H[i]) * k; });
    const f = (H[0] + H[1]) / 2, r = (H[2] + H[3]) / 2; this.car.position.set(this.x, r, this.z); this.car.rotation.set(-Math.atan2(H[1] + H[3] - H[0] - H[2], 1.94), this.h, Math.atan2(f - r, WB)); this.car.updateMatrixWorld();
    const y = (H[4] + H[5]) / 2, eye = V3(BALL, HITCH, 0).applyMatrix4(this.car.matrixWorld); this.cart.position.set(this.cx, y, this.cz); this.cart.rotation.set(-Math.atan2(H[5] - H[4], 1.06), this.w, Math.atan2(eye.y - y - HITCH, EYE)); for (const o of this.front) o.rotation.y = this.st; this.bars.rotation.y = this.st * .9; for (const w of this.wheels) w.o.rotation.z = -(this.spin / w.r) % (2 * PI);
  }
  update(dt, P) {
    if (!this.own) return; const T = this.yard.truck, hit = !this.riding && (T.s === 'go' || T.s === 'come') && Math.hypot(T.root.position.x - this.x, T.root.position.z - this.z) < 16;
    if (hit) { this.gather(); for (let i = 0; i < 5 && this.resolve() > .004; i++); this.pose(1); }
    if (this.riding) { this.pose(Math.min(1, dt * 13)); if (Math.abs(this.v) > 2.6 && (this.puff -= dt * Math.abs(this.v)) < 0) { this.puff = 1.1; const s = Math.random() < .5 ? -1 : 1, a = this.h; this.ev.dust([this.x + Math.sin(a) * s * .5, this.car.position.y + .1, this.z + Math.cos(a) * s * .5], [-Math.cos(a) * .4, .3, Math.sin(a) * .4], 1, 1.3); } }
    this.rev += ((this.riding ? .22 + .30 * this.thr + .48 * Math.min(1, Math.abs(this.v) / 8.5) : 0) - this.rev) * Math.min(1, dt * 4);
    const j = this.job; if (j) { if (Math.hypot(j.x - this.cx, j.z - this.cz) > .5) this.job = null; else if ((j.t -= dt) <= 0) { j.t = .07; if (!j.step()) { this.job = null; this.ev.changed(); } } }
  }
  // the player on foot walks round them
  push(P, rad) {
    if (!this.own || this.riding || P.y > this.car.position.y + 1.2) return;
    for (const [x, z, a, x0, x1, w] of [[this.x, this.z, this.h, -.6, 1.62, .60], [this.cx, this.cz, this.w, -1.2, 1.3, .64]]) {
      const c = Math.cos(a), s = Math.sin(a), dx = P.x - x, dz = P.z - z, lx = dx * c - dz * s, lz = dx * s + dz * c, qx = cl(lx, x0, x1), qz = cl(lz, -w, w); let ex = lx - qx, ez = lz - qz; const d = Math.hypot(ex, ez); if (d >= rad) continue; let nx = lx, nz = lz;
      if (d > 1e-4) { nx = qx + ex / d * rad; nz = qz + ez / d * rad; } else { const e = [lx - x0, x1 - lx, lz + w, w - lz], i = e.indexOf(Math.min(...e)); if (i < 2) nx = i ? x1 + rad : x0 - rad; else nz = i > 2 ? w + rad : -w - rad; }
      P.x = x + nx * c + nz * s; P.z = z - nx * s + nz * c;
    }
  }
  // where the rider's eyes are, and how much the view leans with the ATV
  eye(tall, yaw) { const p = V3(.02, .80 + .37 * tall, 0).applyMatrix4(this.car.matrixWorld), r = this.car.rotation, d = yaw - (this.h - PI / 2); return { p, pitch: (r.z * Math.cos(d) + r.x * Math.sin(d)) * .6, roll: (r.z * Math.sin(d) - r.x * Math.cos(d)) * -.5 }; }
  save() { const f = v => +v.toFixed(3); return { x: f(this.x), z: f(this.z), h: f(norm(this.h)), w: f(norm(this.w)), load: pack(this.load) }; }
  restore(q) {
    if (q && [q.x, q.z, q.h, q.w].every(Number.isFinite) && Math.hypot(q.x, q.z) < EDGE) { Object.assign(this, { x: q.x, z: q.z, h: q.h, w: q.w }); this.fold(); }
    if (q) for (const g of unpack(q.load)) if (this.space(g[0]) > 0) this.load.push(g); this.follow(); this.draw();
  }
}
