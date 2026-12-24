// The pellet line in the second shed. Logs and bark go through the chipper and the hammer mill; sawdust is tipped in at the dryer.
// feed belt > chipper > hammer mill > dryer > pellet mill > cooler > packing machine > bags on a pallet
// Between the machines there is no list of pieces, only an amount of wood in each hopper. One unit is one bag of pellets.
import * as THREE from 'three';
import { L, PLANT, SPOT } from './world.js';
import { Geo, M4 } from './props.js';
import { rng, ss } from './noise.js';
import { unpackParts } from './truck.js';
import { makeMaterial } from './material.js';
import { BAG, BARK_SACK, BEAM } from './goods.js';
import { BAGS, bagSlot } from './yard.js';
import { bagGeo, BAG_H, BAG_L } from './bags.js';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI, lerp = (a, b, t) => a + (b - a) * t, cl = t => Math.max(0, Math.min(1, t)), ez = t => ss(0, 1, t);
const Z = PLANT.line, X = { infeed: -9.95, chipper: -7.35, belt1: -7.35, hammer: -4.0, dryer: -.29, press: 4.06, belt2: 4.06, cooler: 6.15, belt3: 6.15, packer: 7.35, lifter: 10.15 };
const GROUP = { infeed: 0, chipper: 0, belt1: 0, hammer: 1, dryer: 2, press: 3, belt2: 3, cooler: 4, belt3: 4, packer: 5, lifter: 5 };      // which purchase each part belongs to
const KNIFE = -7.72, FEED_Y = .73, SPEED = .42, RATE = .24;                      // where the chipper bites, height and speed of the feed belt, units per second
const CAP = { chips: 4, meal: 8, dry: 3, hot: 3, cool: 3 }, NEXT = { chips: 'meal', meal: 'dry', dry: 'hot', hot: 'cool' };
export const LOG_UNITS = 4, SACK_UNITS = 2;                                      // bags from one log and from one sack
const FILL = 2.2, RIDE = 3.5, TIP = 3.9, DONE = 5.6, HOME = [-1.0, 0, 1.55];      // times of one bag at the packing machine, and where the lifter waits
const EMPTY = new THREE.BufferGeometry();

export class Pellets {
  constructor(mat, mk, ev) {
    Object.assign(this, { mat, ev, group: new THREE.Group(), own: 0, millOwn: 0, on: false, pow: 0, ang: 0, t: 0, load: 0, feed: [], chips: 0, meal: 0, dry: 0, hot: 0, cool: 0, bark: 0, bag: null, pal: null, next: null, models: [], anim: [], run: {}, flows: [], arm: V3(...HOME) });
    const G = unpackParts(window.ASSETS.pellet, window.ASSETS.pelletParts, .84), info = window.ASSETS.pelletParts; this.metal = makeMaterial({ vertexColors: true, envMapIntensity: .6 }, { gloss: true });
    this.parts = [0, 1, 2, 3, 4, 5, 'mill', 'always'].map(key => { const g = new THREE.Group(); this.group.add(g); return { key, g, col: [] }; });
    const place = (m, x, z, part) => { const P = {}; for (const k in info) { const [n, p] = k.split('.'); if (n !== m || k.endsWith('~')) continue; const o = P[p] = new THREE.Mesh(G[k], this.metal), f = G[k + '~']; o.position.set(x + info[k][3], info[k][4], z + info[k][5]); o.castShadow = o.receiveShadow = true; part.g.add(o); this.models.push({ o, x, z, near: G[k], far: f || EMPTY, at: 0 }); } return P; };
    const P = this.P = {}; for (const m in X) P[m] = place(m, X[m], Z, this.parts[GROUP[m]]); const c = SPOT.pellets; P.cabinet = place('cabinet', c.x, c.z - .5, this.parts[7]); P.bin = place('bin', SPOT.bark.x, SPOT.bark.z, this.parts[6]);
    this.lamp = new THREE.MeshBasicMaterial({ color: 0x806a20 }); P.cabinet.light.material = this.lamp; P.cabinet.light.castShadow = P.cabinet.light.receiveShadow = false;
    // what turns while the line runs: part, axis, speed, and the machine whose work it needs
    for (const [o, ax, v] of [[P.chipper.roll, 'z', -5], [P.chipper.wheel, 'z', -17], [P.hammer.rotor, 'z', 24], [P.dryer.drum, 'x', 1.1], [P.press.feed, 'z', 4], [P.cooler.fan, 'y', 20]]) this.anim.push([o, ax, v]);
    const solid = (i, x0, x1, z0, z1, h, y = -.2) => this.parts[i].col.push({ min: [x0, y, Z + z0], max: [x1, h, Z + z1], kind: 'stone' }), A = X;
    solid(0, A.infeed - 1.6, A.infeed + 1.5, -.5, .5, .95); solid(0, A.chipper - .92, A.chipper + 1.2, -1.02, .62, 1.6); solid(0, A.chipper + 1.1, A.hammer - .4, -.28, .28, 1.5); solid(1, A.hammer - .72, A.hammer + .82, -.72, 1.32, 1.9);
    solid(2, A.dryer - 2.85, A.dryer - 1.75, -.62, 1.76, 1.02); solid(2, A.dryer - 2.55, A.dryer + 2.8, -.72, .84, 2); solid(2, A.dryer + 2.7, A.press - .5, -.22, .22, 1.6); solid(3, A.press - .58, A.press + .75, -1.45, .62, 2.1); solid(3, A.press + .6, A.cooler - .5, -.26, .26, 1.5);
    solid(4, A.cooler - .56, A.cooler + .56, -.56, .56, 2.2); solid(4, A.cooler + .5, A.packer - .3, -.24, .24, 1.7); solid(5, A.packer - .5, A.packer + 1.6, -.7, .3, 1.2); for (const x of [-1.1, 1.1]) for (const z of [-1.42, 1.42]) solid(5, A.lifter + x - .1, A.lifter + x + .1, z - .1, z + .1, 2.7);
    this.parts[7].col.push({ min: [c.x - .33, -.2, c.z - .72], max: [c.x + .33, 1.5, c.z - .28], kind: 'stone' }); this.parts[6].col.push({ min: [SPOT.bark.x - .53, -.2, SPOT.bark.z - .39], max: [SPOT.bark.x + .53, .56, SPOT.bark.z + .39], kind: 'wood' });
    // chips, pellets and bark: small heaps that ride on the belts
    const R = rng(44), heap = (n, f) => { const g = new Geo(); for (let i = 0; i < n; i++) f(g, (R() - .5), (R() - .5), R); return g.build(); };
    const chips = heap(13, (g, x, z) => g.add(new THREE.BoxGeometry(.05 + R() * .04, .012, .035 + R() * .03), M4(x * .22, .02 + R() * .04, z * .26, R() - .5, R() * 6, R() - .5), R() < .8 ? L.WOOD : L.BARK, 4, { tint: .8 + R() * .4 })), pel = heap(15, (g, x, z) => g.add(new THREE.CylinderGeometry(.011, .011, .05 + R() * .03, 5), M4(x * .22, .02 + R() * .035, z * .24, PI / 2, 0, R() * 6), L.HANDLE, 5, { tint: 1.0 + R() * .3 }));
    this.barkGeo = heap(60, (g, x, z) => g.add(new THREE.BoxGeometry(.10 + R() * .16, .014, .05 + R() * .06), M4(x * .9, .03 + R() * .20 * (1 - 4 * x * x), z * .44, (R() - .5) * .8, R() * 6, (R() - .5) * .8), L.BARK, 1.6, { tint: .9 + R() * .4 }));
    const flow = (key, geo, i, x0, y0, x1, y1) => { const len = Math.hypot(x1 - x0, y1 - y0), n = Math.floor(len / .17), m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.receiveShadow = true; this.parts[i].g.add(m); this.flows.push({ key, m, n, len, a: Math.atan2(y1 - y0, x1 - x0), x0, y0, live: new Array(n).fill(0), last: new Array(n).fill(0) }); };
    flow('chop', chips, 0, A.chipper + 1.10, .38, A.chipper + 3.0, 2.0); flow('dry', pel, 3, A.press + .62, .49, A.press + 1.90, 2.41); flow('hot', pel, 4, A.cooler - .1, .47, A.cooler + 1.04, 2.31);
    this.cut = mk({ clippingPlanes: [new THREE.Plane(V3(-1, 0, 0), KNIFE)] }); this.sack = new THREE.Mesh(bagGeo(BAG), mat); this.sack.castShadow = this.sack.receiveShadow = true; this.parts[5].g.add(this.sack); this.setOwn(0); this.levels(); this.pose();
  }
  shine(tex) { this.metal.envMap = tex; }
  detail(P) { for (const m of this.models) { const d = Math.hypot(Math.max(0, Math.abs(P.x - m.x) - 1.5), Math.max(0, Math.abs(P.z - m.z) - 2)), at = d > (m.at ? 11 : 12.5) ? 1 : 0; if (at !== m.at) { m.at = at; m.o.geometry = at ? m.far : m.near; } } }
  shade(on) { for (const m of this.models) m.o.geometry = on || m.at ? m.far : m.near; }
  has(i) { return !!(this.own >> i & 1); }
  get ready() { return (this.own & 60) === 60; }          // everything from the dryer on, enough to make pellets from sawdust
  // own: one bit for each machine that is bought. millOwn: how much of the sawmill there is, because the bark crate stands beside the debarker.
  setOwn(own, millOwn = this.millOwn) {
    this.own = own; this.millOwn = millOwn; const C = this.solids; for (const p of this.parts) { const on = p.key === 'always' || (p.key === 'mill' ? millOwn > 0 : this.has(p.key)); p.g.visible = on; if (C) for (const c of p.col) { const i = C.indexOf(c); if (on && i < 0) C.push(c); if (!on && i >= 0) C.splice(i, 1); } }
    if (!this.has(0)) { for (const f of this.feed) this.group.remove(f.m); this.feed = []; this.chips = 0; } if (!own) this.on = false;
    if (this.yard) { if (this.has(5) && !this.pal && !this.next) this.newPallet(); if (!this.has(5)) { for (const p of [this.pal, this.next && this.next.p]) if (p) this.yard.discard(p); this.pal = this.next = this.bag = null; } } this.ev.dirty();
  }
  newPallet() { const p = this.yard.pallet(); this.pal = null; this.next = { p, t: 0 }; p.g.position.set(X.lifter, 1.1, Z); p.g.rotation.y = PI / 2; }
  setPallet(p) { this.next = null; this.pal = p; this.yard.put(p, X.lifter, Z, PI / 2); }
  get full() { return !!this.pal && this.pal.n >= BAGS; }

  // ---- what the player puts in
  room() { const l = this.feed[this.feed.length - 1]; return !l || l.x - l.half > X.infeed + 1.5 - 2 * l.half + .1 || l.x > X.infeed + 2.7; }
  put(k, sp) {        // a log, beam or sack of bark on the feed belt
    if (!this.has(0) || !this.room()) return false; const bark = k === BARK_SACK, m = new THREE.Mesh(bark ? this.barkGeo : this.geoOf(k, sp), this.cut); m.castShadow = m.receiveShadow = true; this.group.add(m); this.feed.push({ k, sp, m, x: X.infeed, half: bark ? .48 : 1.3, units: bark ? SACK_UNITS : LOG_UNITS }); this.pose(); this.ev.dirty(); return true;
  }
  tip() { if (!this.has(2) || this.meal > CAP.meal - SACK_UNITS) return false; this.meal += SACK_UNITS; this.levels(); return true; }
  addBark(v) { this.bark = cl(this.bark + v); this.levels(); }
  levels() {
    const b = this.P.bin.bark, d = this.P.dryer.dust, c = this.P.cooler.level, h = cl(this.meal / CAP.meal) ** .6; b.visible = this.bark > .02; b.position.y = .08 + .40 * this.bark; d.visible = h > .01; d.position.y = .55 + .34 * h; d.scale.set(.32 + .52 * h, .5 + .5 * h, .28 + .46 * h); const k = cl(this.hot / CAP.hot); c.visible = k > .02; c.scale.y = .56 * k;
  }

  update(dt, speed, P) {
    this.t += dt; if (this.next) { const q = this.next; q.t += dt; q.p.g.position.y = 1.1 * (1 - ez(q.t / .9)); if (q.t > .95) this.setPallet(q.p); this.ev.dirty(); }
    const full = this.full && !this.bag, run = this.on && this.own > 0 && !(full && this.cool >= CAP.cool - .01); this.pow += ((run ? 1 : 0) - this.pow) * Math.min(1, dt * (run ? 1.2 : 1)); if (this.pow < .003) this.pow = 0;
    this.lamp.color.setHex(this.on && full ? (this.t % .8 < .4 ? 0xff2a1a : 0x551008) : run ? 0x33ff55 : 0x806a20); const d = dt * this.pow * speed, near = Math.hypot(Math.max(0, Math.abs(P.x) - 11), P.z - Z) < 32, e = this.ev, sp = r => near && Math.random() < r, R = this.run; this.load = 0; if (!d) { this.moving = false; return false; }
    this.ang += d;
    // the feed belt stops while the hopper of the hammer mill is full
    R.chop = false; R.belt = this.has(0) && this.chips < CAP.chips - .05;
    if (R.belt) for (const f of this.feed) {
      const was = f.x; f.x += SPEED * d; const a = v => cl((v + f.half - KNIFE) / (2 * f.half)), bite = a(f.x) - a(was); if (bite > 0) { this.chips = Math.min(CAP.chips, this.chips + bite * f.units); R.chop = true; this.load = 1; if (sp(.5)) e.chips([KNIFE - .35, 1.25, Z + (Math.random() - .5) * .4], [-1, .4, 0], f.k === BARK_SACK ? L.BARK : L.WOOD, 1, .5); if (sp(.12)) e.dust([X.chipper + 1.1, .7, Z], [.4, .3, .4], 1, .8); }
      if (f.x - f.half > KNIFE + .02) { this.group.remove(f.m); f.end = true; }
    }
    this.feed = this.feed.filter(f => !f.end);
    // every machine takes from its own hopper and fills the next one
    ['chips', 'meal', 'dry', 'hot'].forEach((k, i) => { const n = NEXT[k], ok = this.has(i + 1), q = ok ? Math.min(RATE * d, this[k], CAP[n] - this[n]) : 0; R[k] = q > 1e-6; if (R[k]) { this[k] -= q; this[n] += q; if (this[k] < 1e-4) this[k] = 0; this.load = Math.max(this.load, [.8, .25, .7, .15][i]); } });
    if (R.chips && sp(.05)) e.dust([X.hammer, 2.0, Z], [0, 1, 0], 1, .7);
    if (this.has(2) && near && (this.puff = (this.puff || 0) - d) < 0) { this.puff = R.meal ? .5 : 1.4; e.smoke({ x: X.dryer + 2.42, y: 6.5, z: Z - .18 }); }
    // packing machine: fill a bag, sew it shut while it rides along, lay it down and lift it onto the pallet
    if (!this.bag && this.has(5) && this.cool > .999 && this.pal && !this.full) { this.cool = Math.max(0, this.cool - 1); this.bag = { t: 0 }; }
    if (this.bag) { const b = this.bag, w = b.t; b.t += d; if (b.t < FILL) this.load = Math.max(this.load, .2); if (w < FILL && b.t >= FILL) e.play('pick'); if (w < TIP && b.t >= TIP) e.play('thunk'); if (b.t >= DONE) { if (this.pal && !this.full) { this.yard.add(this.pal, [BAG, 0]); this.bag = null; e.play('thunk'); e.bag(); } else b.t = DONE; } }
    this.levels(); this.moving = near; if (near) this.pose(d); return near;
  }
  pose(d = 0) {
    const P = this.P, a = this.ang, R = this.run, slide = v => (v % .25 + .25) % .25; for (const [o, ax, v] of this.anim) o.rotation[ax] = (a * v) % (2 * PI);
    if (R.belt) this.fed = (this.fed || 0) + SPEED * d; P.infeed.slats.position.x = X.infeed + slide(this.fed || 0); for (const k of ['belt1', 'belt2', 'belt3']) { const [x, y] = { belt1: [1.97, 1.68], belt2: [1.32, 1.98], belt3: [1.18, 1.90] }[k], l = Math.hypot(x, y), s = slide(a * .8); P[k].slats.position.set(X[k] + x / l * s, y / l * s, Z); }
    for (const f of this.feed) { const bark = f.k === BARK_SACK; f.m.position.set(f.x, FEED_Y + (bark ? 0 : f.k === BEAM ? .18 : f.k ? .245 : .265), Z); }
    // a heap on a belt is only there if the machine below was working when it set off
    for (const f of this.flows) { for (let i = 0; i < f.n; i++) { const s = (a * .8 + i * f.len / f.n) % f.len; if (s < f.last[i]) f.live[i] = R[f.key] ? 1 : 0; f.last[i] = s; f.m.setMatrixAt(i, f.live[i] ? M4(f.x0 + Math.cos(f.a) * s, f.y0 + Math.sin(f.a) * s, Z, 0, 0, f.a) : ZERO); } f.m.instanceMatrix.needsUpdate = true; }
    const b = this.bag, B = this.sack, y0 = .435; B.visible = !!b; let want = V3(...HOME), held = false;
    if (b) {
      const t = b.t, up = y0 + BAG_L / 2, flat = y0 + BAG_H / 2, xe = X.packer + 1.02, x = lerp(X.packer, xe, ez((t - FILL) / (RIDE - FILL))), k = ez((t - RIDE) / (TIP - RIDE)); if (this.pal) { const s = bagSlot(this.pal.n), to = V3(X.lifter + s.z, this.pal.g.position.y + s.y, Z - s.x), u = ez((t - TIP - .3) / 1.0), high = 1.25;
        if (t < TIP) { B.position.set(x, lerp(up, flat, k), Z); B.rotation.set(0, 0, (1 - k) * PI / 2); const g = cl(t / FILL); B.scale.set(1, .25 + .75 * g, 1); }
        else { const yy = t < TIP + .4 ? lerp(flat, high, ez((t - TIP) / .4)) : lerp(high, to.y, ez((t - TIP - 1.1) / .55)); B.position.set(lerp(xe, to.x, u), yy, lerp(Z, to.z, u)); B.rotation.set(0, u * PI / 2, 0); B.scale.set(1, 1, 1); held = true; }
        if (held) want.set(B.position.x - X.lifter, B.position.y + BAG_H / 2, B.position.z - Z); else if (t > FILL) want.set(xe - X.lifter, lerp(1.4, flat + BAG_H / 2, ez((t - RIDE) / (TIP - RIDE))), 0);
        P.packer.needle.position.y = 1.20 + (t > FILL && t < RIDE ? .03 * Math.sin(t * 60) : 0); }
      P.packer.slats.position.x = X.packer + slide(t > FILL && t < RIDE ? x - X.packer : 1.02);
    }
    const c = this.arm, st = held ? 1 : Math.min(1, d * 6); c.lerp(want, st); P.lifter.bridge.position.z = Z + c.z; P.lifter.trolley.position.set(X.lifter + c.x, P.lifter.trolley.position.y, Z + c.z); P.lifter.cup.position.set(X.lifter + c.x, c.y, Z + c.z); P.lifter.rope.position.set(X.lifter + c.x, c.y + .16, Z + c.z); P.lifter.rope.scale.y = Math.max(.05, 2.68 - c.y - .16); P.cabinet.knob.rotation.z = this.on ? -PI / 2 : 0;
  }
  setOn(v) { this.on = v; this.ev.play('click'); }
  save() { const r = v => +v.toFixed(3); return { on: this.on, bark: r(this.bark), amt: [this.chips, this.meal, this.dry, this.hot, this.cool].map(r), feed: this.feed.map(f => [f.k, f.sp, r(f.x)]), bag: this.bag ? 1 : 0 }; }
  restore(q) {
    if (!q) return; const n = (v, hi) => Number.isFinite(v) ? Math.max(0, Math.min(hi, v)) : 0; this.bark = n(q.bark, 1); ['chips', 'meal', 'dry', 'hot', 'cool'].forEach((k, i) => this[k] = n((q.amt || [])[i], CAP[k])); if (q.bag && this.has(5)) this.cool = Math.min(CAP.cool + 1, this.cool + 1);
    for (const [k, sp, x] of q.feed || []) if ((k === BARK_SACK || k >= 0 && k <= BEAM) && sp >= 0 && sp < 4 && Number.isFinite(x) && this.has(0)) { const f = this.feed; this.feed = []; this.put(k, sp); if (this.feed[0]) this.feed[0].x = x; this.feed = [...f, ...this.feed]; }
    this.on = !!q.on && this.own > 0; this.pow = this.on ? 1 : 0; this.levels(); this.pose();
  }
}
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
