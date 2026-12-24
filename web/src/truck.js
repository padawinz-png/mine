// The lumber truck: drives in along the road, puts its legs down, and lifts the goods aboard with the crane behind the cab.
// The truck's own space has +x forward and y = 0 on the road. The crane swings around COL and its arm starts at SH.
import * as THREE from 'three';
import { BAY, groundH, roadZ } from './world.js';
import { makeMaterial } from './material.js';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI, cl = t => Math.max(0, Math.min(1, t)), ez = t => { t = cl(t); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
const COL = 1.55, BASE = 1.56, SH = 3.45, A = 3.3, B = 2.45, EXT = 2.7, WR = .53, HANG = .73, HOOK = .63;      // crane column, turntable, height of the shoulder, arm lengths, wheel radius, from the arm tip to the middle of a held log and to the top of a pallet's chains
export const BED = 1.24, STACK = [-3.18, -.56];           // height of the bed; where the log pile and the pallet lie on it
const FROM = -96, TO = 104;

// the parts of a model made by tools/truck/game.py or tools/mill/machines.py: {name: geometry}. dark takes away some of the light from the sky, for what stands under a roof.
export function unpackParts(data, list, dark = 1) {
  const s = atob(data), D = new Uint8Array(s.length), G = {}; for (let i = 0; i < s.length; i++) D[i] = s.charCodeAt(i); const V = new DataView(D.buffer);
  for (const [k, [at, n, ni]] of Object.entries(list)) {
    const g = G[k] = new THREE.BufferGeometry(), a = { position: [3, new Float32Array(n * 3)], normal: [3, new Float32Array(n * 3)], auv: [2, new Float32Array(n * 2)], adat: [3, new Float32Array(n * 3)], color: [3, new Float32Array(n * 3)] };
    for (let i = 0; i < n; i++) { const o = at + i * 20; for (let c = 0; c < 3; c++) { a.position[1][i * 3 + c] = V.getInt16(o + c * 2, true) / 4000; a.normal[1][i * 3 + c] = V.getInt8(o + 10 + c) / 127; a.color[1][i * 3 + c] = (D[o + 14 + c] / 255) ** 2; } a.auv[1][i * 2] = V.getInt16(o + 6, true) / 512; a.auv[1][i * 2 + 1] = V.getInt16(o + 8, true) / 512; a.adat[1].set([D[o + 13], D[o + 17] / 252 * dark, 1], i * 3); }
    for (const [name, [w, d]] of Object.entries(a)) g.setAttribute(name, new THREE.BufferAttribute(d, w)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(D.buffer.slice(at + n * 20, at + n * 20 + ni * 2)), 1));
  }
  return G;
}

export class CraneTruck {
  constructor(ev) {
    this.ev = ev; this.s = 'away'; this.t = 0; this.visit = null; this.root = new THREE.Group(); this.root.visible = false; this.sway = 0; this.lastTh = PI; this.driven = 0;
    const G = unpackParts(window.ASSETS.truck, window.ASSETS.truckParts), mat = this.mat = makeMaterial({ vertexColors: true, envMapIntensity: .75 }, { gloss: true }), group = (parent, x = 0, y = 0, z = 0) => { const o = new THREE.Group(); o.position.set(x, y, z); parent.add(o); return o; }, part = (k, parent = this.root) => { const o = new THREE.Mesh(G[k], mat); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
    part('body'); this.lamps = [part('beacon')];
    this.wheels = [[5.12, 'steer', 1.04], [-2.15, 'drive', .865], [-3.58, 'drive', .865]].flatMap(([x, k, z]) => [-1, 1].map(s => { const hub = group(this.root, x, WR, s * z), o = group(hub), w = part('wheel_' + k, o); if (s < 0) w.rotation.y = PI; if (k === 'steer') o.hub = hub; return o; }));
    this.legs = [-1, 1].map(s => { const o = group(this.root), n = s < 0 ? 'L' : 'R'; part('leg' + n, o); return { o, f: part('foot' + n, o), s }; });      // they carry the truck while the crane works
    this.slew = group(this.root, COL, BASE); part('column', this.slew); this.boom = group(this.slew, 0, SH - BASE); part('boom', this.boom); this.arm = group(this.boom, A); part('arm', this.arm); this.tele = [part('tele1', this.arm), part('tele2', this.arm)];
    this.rams = ['ram1', 'ram2'].map(k => { const o = group(this.slew); part(k, o); return { o, rod: part(k + 'rod', o) }; });
    this.grab = group(this.root); part('grab', this.grab); this.claws = [-1, 1].map(s => { const o = group(this.grab, 0, -.42, s * .16); part('claw' + (s < 0 ? 'L' : 'R'), o); return o; });
    this.box = { min: [BAY.truck - 4.55, -.2, roadZ(BAY.truck) - 1.25], max: [BAY.truck + 6.3, 3.2, roadZ(BAY.truck) + 1.25], kind: 'stone' };
    this.load = new THREE.Group(); this.root.add(this.load); this.held = []; this.drive(FROM); this.top = BED; this.rest(); this.stand(0);
  }
  // put the truck on the road at x
  drive(x) {
    const z = roadZ(x), q = a => groundH(a, roadZ(a)), y0 = q(x - 2.86), y1 = q(x + 5.12), d = roadZ(x + 1) - roadZ(x - 1); this.driven += Math.abs(x - this.x || 0); this.x = x; this.root.position.set(x, lerp(y0, y1, 2.86 / 7.98) + .045, z); this.root.rotation.set(0, Math.atan2(-d, 2), Math.atan2(y1 - y0, 7.98), 'YZX');
    const a = -this.driven / WR, turn = Math.max(-.35, Math.min(.35, -8 * (roadZ(x + 7) - 2 * roadZ(x + 5) + roadZ(x + 3)) / 4)); for (const w of this.wheels) { w.rotation.z = a % (2 * PI); if (w.hub) w.hub.rotation.y = turn; }
  }
  stand(k) { for (const l of this.legs) { l.o.position.z = l.s * .32 * ez(k * 2); l.f.position.y = .40 - .455 * ez(k * 2 - 1); } }       // legs out, then down
  // ---- crane. Points are given around the column: angle, distance, height of the arm tip.
  polar(p) { let a = Math.atan2(-p.z, p.x - COL); if (a < -PI / 2) a += 2 * PI; return [a, Math.hypot(p.x - COL, p.z), p.y]; }
  reach([a, r, y]) {
    const h = y - SH, D0 = Math.hypot(r, h), l2 = Math.max(B, Math.min(B + EXT, D0 * 1.04 - A)), D = Math.max(Math.abs(A - l2) + .05, Math.min((A + l2) * .998, D0)), ac = v => Math.acos(Math.max(-1, Math.min(1, v))), up = Math.atan2(h, r) + ac((A * A + D * D - l2 * l2) / (2 * A * D)), el = ac((A * A + l2 * l2 - D * D) / (2 * A * l2)) - PI;
    this.slew.rotation.y = a; this.boom.rotation.z = up; this.arm.rotation.z = el; this.tele[0].position.x = (l2 - B) / 2; this.tele[1].position.x = l2 - B; this.at = [a, r, y];
    const S = SH - BASE, ex = Math.cos(up) * A, ey = S + Math.sin(up) * A, tr = ex + Math.cos(up + el) * l2, tp = ey + Math.sin(up + el) * l2, ram = (q, x0, y0, x1, y1) => { const l = Math.hypot(x1 - x0, y1 - y0); q.o.position.set(x0, y0, 0); q.o.rotation.z = Math.atan2(y1 - y0, x1 - x0); q.rod.scale.x = l; };
    const c = Math.cos(up), s = Math.sin(up); ram(this.rams[0], .24, .52, c * A * .42 + s * .32, S + s * A * .42 - c * .32); const c2 = Math.cos(up + el), s2 = Math.sin(up + el); ram(this.rams[1], c * A * .45 + s * .20, S + s * A * .45 - c * .20, ex + c2 * .55 + s2 * .16, ey + s2 * .55 - c2 * .16);
    this.grab.position.set(COL + Math.cos(a) * tr, BASE + tp, -Math.sin(a) * tr);
  }
  shine(tex) { this.mat.envMap = tex; }
  jaw(o) { this.claws.forEach((c, i) => c.rotation.x = (i ? -1 : 1) * o); }      // 0 closed around a log, 1 wide open
  home() { return [PI, 1.85, Math.max(2.45, this.top + 1.12)]; }
  rest() { this.reach(this.home()); this.jaw(.06); }

  // ---- a visit. jobs: what to lift, each with its meshes and where every piece lies now and goes to, all in the truck's space
  come(visit, P) { this.visit = visit; this.top = BED; this.s = 'come'; this.t = 0; this.from = Math.hypot(P.x - FROM, P.z - roadZ(FROM)) < 45 ? FROM - 34 : FROM; this.driven = 0; this.x = this.from; this.drive(this.from); this.root.visible = true; this.stand(0); this.rest(); this.ev.play('truck'); }
  toLocal(v) { return V3(v.x - BAY.truck, v.y - this.root.position.y, v.z - roadZ(BAY.truck)); }
  get busy() { return this.s !== 'away'; }
  update(dt, speed, P) {
    if (this.s === 'away') return false; const was = this.t; this.t += dt * speed; const next = s => { this.s = s; this.t = 0; }, on = Math.sin(performance.now() * .009) > 0; for (const l of this.lamps) l.visible = this.s === 'go' || this.s === 'come' || on;
    if (this.s === 'come') { const u = Math.min(1, this.t / 10); this.drive(lerp(this.from, BAY.truck, 1 - (1 - u) ** 2.3)); if (u >= 1) { this.ev.solid(this.box, true); this.ev.play('steam'); this.ev.arrived(); next('setup'); } }
    else if (this.s === 'setup') { this.stand(cl(this.t / 1.6)); if (was < .1) this.ev.play('hydro'); if (this.t > 1.8) { this.job = 0; this.start(); next('work'); } }
    else if (this.s === 'work') this.work();
    else if (this.s === 'pack') { const u = ez(this.t / 1.5), h = this.home(); this.reach(this.back.map((v, i) => lerp(v, h[i], u))); this.jaw(lerp(.9, .06, u)); this.stand(1 - cl((this.t - 1.6) / 1.5)); if (was < 1.6 && this.t >= 1.6) this.ev.play('hydro'); if (this.t > 3.3) { this.ev.solid(this.box, false); this.ev.play('truck'); next('go'); } }
    else if (this.s === 'go') { const u = Math.min(1, this.t / 11); this.drive(lerp(BAY.truck, TO, u ** 1.9)); if (u >= 1) { this.root.visible = false; this.clear(); this.s = 'away'; this.visit = null; this.ev.gone(); } }
    if (this.s === 'go' || this.s === 'come') { const a = this.root.rotation.y, c = Math.cos(a), s = -Math.sin(a), o = this.root.position; for (let q = -3.8; q <= 5.5; q += 1.3) { const dx = P.x - o.x - c * q, dz = P.z - o.z - s * q, d = Math.hypot(dx, dz) || .01; if (d < 1.65 && P.y < o.y + 3) { P.x += dx / d * (1.65 - d); P.z += dz / d * (1.65 - d); } } }
    const f = this.at[0] - this.lastTh; this.lastTh = this.at[0]; this.sway += (Math.max(-.22, Math.min(.22, f / Math.max(dt, .001) * .12)) - this.sway) * Math.min(1, dt * 5); this.grab.rotation.set(0, 0, this.s === 'work' ? this.sway : 0); return true;
  }
  clear() { this.load.clear(); this.held = []; }
  // the way of the arm tip for one lift: over the goods, down, up, across, down, up
  start() {
    const J = this.visit.jobs[this.job]; if (!J) { this.back = [...this.at]; this.s = 'pack'; this.t = 0; this.ev.loaded(this.visit); return; }
    const hang = J.sling ? J.sling + HOOK : HANG, a = J.pick.clone().setY(J.pick.y + hang), b = J.drop.clone().setY(J.drop.y + hang), A_ = this.polar(a), B_ = this.polar(b), top = Math.max(3.9 + (J.sling ? .5 : 0), A_[2] + 1.0, B_[2] + .9, this.top + hang + .5), up = (p, y) => [p[0], p[1], y]; this.path = [[0, [...this.at]], [1.15, up(A_, A_[2] + 1.0)], [1.75, A_], [2.15, A_], [2.85, up(A_, top)], [4.0, up(B_, top)], [4.7, B_], [5.0, B_], [5.4, up(B_, B_[2] + .8)]]; this.t0 = 0; this.did = {};
  }
  work() {
    const J = this.visit.jobs[this.job], t = this.t, K = this.path; let i = 1; while (i < K.length - 1 && t > K[i][0]) i++; const [t0, a] = K[i - 1], [t1, b] = K[i], u = ez((t - t0) / (t1 - t0)); this.reach(a.map((v, n) => lerp(v, b[n], u)));
    const once = (k, f) => { if (!this.did[k]) { this.did[k] = 1; f(); } }, open = J.sling ? 0 : 1, close = ez((t - 1.75) / .35), rel = ez((t - 4.7) / .3); this.jaw(open * (t < 3 ? lerp(ez(t / .9) * .85, J.wide || 0, close) : lerp(J.wide || 0, .85, rel)));
    if (t > .05) once('a', () => this.ev.play('hydro')); if (t > 1.85) once('g', () => { this.ev.play('wood'); this.ev.lift(J); for (const p of J.parts) this.load.add(p.m); if (J.chain) J.chain.visible = true; }); if (t > 2.3) once('b', () => this.ev.play('hydro'));
    if (this.did.g) { const g = this.grab.position, hang = J.sling ? J.sling + HOOK : HANG, c = V3(g.x + Math.sin(this.sway) * hang, g.y - hang, g.z), k = ez((t - 1.85) / .3); for (const p of J.parts) { const h = p.hold.clone().add(c); p.m.position.lerpVectors(p.a, h, k); if (rel > 0) p.m.position.lerpVectors(h, p.b, rel); p.m.rotation.z = this.sway * .5 * k * (1 - rel); } }
    if (t > 4.95) once('d', () => { this.ev.play('thunk'); this.top = Math.max(this.top, ...J.parts.map(p => p.b.y + (p.h || .26))); if (J.chain) J.chain.visible = false; });
    if (t >= 5.4) { for (const p of J.parts) { p.m.position.copy(p.b); p.m.rotation.z = 0; } this.job++; this.t = 0; this.start(); }
  }
}
