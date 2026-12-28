// The animals on the farm and the dog: where they are, how they wander, and how they move.
import * as THREE from 'three';
import { BARN, COOP, PASTURE, RUN, groundH } from './world.js';
import { ANIMALS } from './data.js';
import { grown } from './sim.js';
import { animal } from './models.js';
const rnd = (a, b) => a + (b - a) * Math.random(), norm = a => Math.atan2(Math.sin(a), Math.cos(a));
const HOME = { barn: { in: [BARN.x - 4.6, BARN.x + 4, BARN.z - 2.4, BARN.z + 2.4], door: [[BARN.x, BARN.z + 2.4], [BARN.x, BARN.z + 5.2]], out: [PASTURE.x0 + 1, PASTURE.x1 - 1, PASTURE.z0 + 1.2, PASTURE.z1 - 1] }, coop: { in: [COOP.x - 1.7, COOP.x + 2.7, COOP.z - 1.4, COOP.z + 1.6], door: [[COOP.x, COOP.z + 1.6], [COOP.x, COOP.z + 3.6]], out: [RUN.x0 + .6, RUN.x1 - .6, RUN.z0 + .8, RUN.z1 - .6] } };
const GAIT = { chicken: [.55, 15, .55], chick: [.45, 20, .5], cow: [.55, 5.5, .35], sheep: [.6, 7.5, .4], horse: [6.6, 13, .62], dog: [3.4, 15, .75] }, SIZE = { chicken: .2, chick: .12, cow: .62, sheep: .42, horse: .6, dog: .25 };

class Beast {
  constructor(kind, mat, x, z) { Object.assign(this, { kind, x, z, h: rnd(0, 6), v: 0, phase: 0, t: rnd(0, 9), path: [], wait: rnd(0, 4), eat: 0, hop: 0, size: SIZE[kind] }, animal(kind, mat)); }
  walk(dt, fast = 1) {
    this.t += dt; const [speed, rate, amp] = GAIT[this.kind], g = this.path[0]; let want = 0; if (g) { const dx = g[0] - this.x, dz = g[1] - this.z, d = Math.hypot(dx, dz), a = norm(Math.atan2(dx, dz) - this.h); this.h += Math.max(-4 * dt, Math.min(4 * dt, a)); want = Math.abs(a) > 1 ? .12 * speed : speed * fast; if (d < .25 + this.v * .1) this.path.shift(); } this.v += (want - this.v) * Math.min(1, dt * 6); this.x += Math.sin(this.h) * this.v * dt; this.z += Math.cos(this.h) * this.v * dt;
    this.phase += dt * rate * Math.min(1.4, this.v / speed + .0); const m = Math.min(1, this.v / speed * 1.4), s = Math.sin(this.phase) * amp * m; this.legs.forEach((l, i) => l.rotation.x = (this.legs.length === 2 ? i : i === 0 || i === 3) ? s : -s); this.hop = Math.max(0, this.hop - dt); const up = this.hop ? Math.abs(Math.sin(this.hop * 9)) * .12 * (this.size + .4) : 0;
    this.group.position.set(this.x, groundH(this.x, this.z) + (this.floor || 0) + up, this.z); this.group.rotation.y = this.h; this.body.position.y = Math.abs(Math.cos(this.phase)) * .02 * m; const e = this.eat > 0 ? 1 : 0; this.eat -= dt; this.dip = (this.dip || 0) + (e - (this.dip || 0)) * Math.min(1, dt * 4); const chick = this.kind === 'chicken' || this.kind === 'chick'; this.head.rotation.x = this.dip * (chick ? 1.6 + .5 * Math.sin(this.t * 14) : .95 + .08 * Math.sin(this.t * 7)) + Math.sin(this.t * .7) * .05; this.head.rotation.y = Math.sin(this.t * .43) * .35 * (1 - this.dip); if (this.kind === 'cow' || this.kind === 'sheep' || this.kind === 'horse') { const { ear, tail } = this.extra; ear.forEach((e, i) => { const f = Math.sin(this.t * .8 + i * 2.3) > .93 ? Math.sin(this.t * 26) * .3 : 0; e.rotation.z = (i ? 1 : -1) * (f - .12 - .25 * this.dip); }); if (tail) tail[0].rotation.z = Math.sin(this.t * 1.7) * (.12 + .28 * Math.max(0, Math.sin(this.t * .37))); } if (chick) this.head.position.z = this.zz + Math.sin(this.phase * 2) * .02 * m;
  }
}
// the farmer's horse: it waits where it was left, comes when it is called, and carries the farmer
export class Horse extends Beast {
  constructor(mat, x, z) { super('horse', mat, x, z); this.zz = this.head.position.z; this.h = .2; this.wait = 1e9; }
  update(dt, P, riding, v, h) { if (riding) { this.x = P.x; this.z = P.z; this.path = []; this.h = h; this.v = v; const e = this.v; this.walk(0); this.phase += dt * 13 * Math.min(1.3, e / 6.2); this.t += dt; this.v = e; const m = Math.min(1, e / 3), s = Math.sin(this.phase) * .62 * m; this.legs.forEach((l, i) => l.rotation.x = i === 0 || i === 3 ? s : -s); this.lift = Math.abs(Math.cos(this.phase)) * .07 * m; this.body.position.y = this.lift; this.head.rotation.x = .10 * Math.sin(this.phase * 2) * m; this.group.position.y = P.y; } else { if (this.come && !this.path.length) this.path = [[P.x, P.z]]; if (this.come) this.path[0] = [P.x - Math.sin(P.h + 1.5) * .9, P.z - Math.cos(P.h + 1.5) * .9]; this.walk(dt, this.come ? 1 : .2); if (!this.come && !this.path.length && Math.random() < dt * .15) this.eat = 3; } }
}
export class Herd {
  constructor(st, mat) { this.st = st; this.mat = mat; this.group = new THREE.Group(); this.map = new Map(); this.dog = this.add(new Beast('dog', mat, -9.5, -8.5)); this.dog.head.rotation.order = 'YXZ'; }
  add(b) { b.zz = b.head.position.z; this.group.add(b.group); return b; }
  // makes the models match the animals in the game. jump: put everyone where they belong at once
  sync(jump) {
    const live = new Set(); for (const a of this.st.animals) { live.add(a.id); const kind = a.kind === 'chicken' && !grown(a) ? 'chick' : a.kind, home = ANIMALS[a.kind].home, out = this.st.out[home]; let b = this.map.get(a.id); if (b && b.kind !== kind) { this.group.remove(b.group); this.map.delete(a.id); b = null; } if (!b) { const r = HOME[home].in; b = this.add(new Beast(kind, this.mat, rnd(r[0], r[1]), rnd(r[2], r[3]))); b.a = a; b.home = home; b.out = false; this.map.set(a.id, b); } b.a = a; b.group.scale.setScalar(a.kind === 'chicken' || grown(a) ? 1 : .55 + .3 * a.age / ANIMALS[a.kind].baby); b.shorn(a.kind === 'sheep' && a.wool < 4);
      if (b.out !== out) { b.out = out; const d = HOME[home].door; if (jump) { const r = HOME[home][out ? 'out' : 'in']; b.x = rnd(r[0], r[1]); b.z = rnd(r[2], r[3]); b.path = []; } else b.path = [...(out ? d : [...d].reverse()).map(q => [q[0] + rnd(-.3, .3), q[1]]), this.spot(b)]; } }
    for (const [id, b] of this.map) if (!live.has(id)) { this.group.remove(b.group); this.map.delete(id); }
  }
  spot(b) { const r = HOME[b.home][b.out ? 'out' : 'in']; return [rnd(r[0], r[1]), rnd(r[2], r[3])]; }
  update(dt, P, onFarm) {
    for (const b of this.map.values()) { b.group.visible = Math.hypot(b.x - P.x, b.z - P.z) < 45; if (!b.path.length && (b.wait -= dt) < 0) { b.wait = rnd(3, 9); if (Math.random() < .45) b.eat = rnd(2, 4); else b.path = [this.spot(b)]; } if (b.stay > 0) { b.stay -= dt; const p = b.path; b.path = []; b.walk(dt); b.path = p; } else b.walk(dt, b.path.length > 1 ? 1.9 : 1); }
    const d = this.dog, far = Math.hypot(P.x - d.x, P.z - d.z); if (onFarm && far > 2.6) d.path = [[P.x - Math.sin(P.h) * 1.3 + .6, P.z - Math.cos(P.h) * 1.3]]; else if (!onFarm && !d.path.length && (d.wait -= dt) < 0) { d.wait = rnd(4, 9); d.path = [[rnd(-13, -7), rnd(-9, -4)]]; } else if (onFarm && far < 1.5) d.path = []; d.walk(dt, onFarm && far > 5 ? 1.25 : .45); this.pose(d, dt, onFarm && far < 4 ? P : null);
  }
  // the dog sits down when it has nothing to do, looks at the farmer, wags its tail and pants after a run
  pose(d, dt, P) {
    const { ear, tail, tongue } = d.extra, run = Math.min(1, d.v / 3); d.idle = d.v < .15 && !d.hop ? (d.idle || 0) + dt : 0; d.sit = (d.sit || 0) + ((d.idle > 2.2 ? 1 : 0) - (d.sit || 0)) * Math.min(1, dt * 5); d.puff = Math.max(0, Math.min(1, (d.puff || 0) + dt * (d.v > 1.6 ? .5 : -.12))); d.glad = Math.max(0, (d.glad || 0) - dt * .3); if (P || d.hop) d.glad = 1;
    const q = d.sit, a = -.62 * q; d.body.rotation.x = a; d.body.position.y += .30 - .30 * Math.cos(a) + .155 * Math.sin(a); d.body.position.z = .155 - .30 * Math.sin(a) - .155 * Math.cos(a); for (const i of [2, 3]) { const l = d.legs[i]; l.rotation.x = l.rotation.x * (1 - q) - 1.28 * q; l.position.y = .30 - .195 * q; l.position.z = -.175 + .075 * q; l.position.x = (i === 2 ? -1 : 1) * (.075 + .035 * q); } for (const i of [0, 1]) d.legs[i].position.y = .30;
    let turn = 0; if (P) { turn = Math.atan2(P.x - d.x, P.z - d.z) - d.h; turn = Math.max(-1, Math.min(1, Math.atan2(Math.sin(turn), Math.cos(turn)))); } d.look = (d.look || 0) + (turn - (d.look || 0)) * Math.min(1, dt * 4); d.head.rotation.y = d.look * .8 + (P ? 0 : Math.sin(d.t * .43) * .35); d.head.rotation.x = -a - (P ? .28 : 0) + run * .12 + Math.sin(d.t * .7) * .04; d.head.rotation.z = P && q > .5 ? .16 * Math.sin(d.t * .55) ** 3 : 0;
    const w = .25 + .75 * d.glad; tail[0].rotation.set(-a * .3 - .25 * run, Math.sin(d.t * (6 + 9 * d.glad)) * .55 * w, 0); d.body.rotation.y = d.v < .1 ? Math.sin(d.t * 15) * .03 * d.glad * (1 - q) : 0; ear.forEach((e, i) => { const s = i ? 1 : -1; e.rotation.z = s * (.10 * Math.abs(Math.sin(d.phase)) * run * 3 + (Math.sin(d.t * .9 + i * 2) > .985 ? .25 : 0)); e.rotation.x = -.35 * run; }); tongue[0].visible = d.puff > .15 || d.glad > .5; tongue[0].scale.set(1, 1, .8 + .25 * Math.sin(d.t * 13) * Math.min(1, d.puff + .3));
  }
  near(P, r) { let best = null, m = r; for (const b of this.map.values()) { const d = Math.hypot(b.x - P.x, b.z - P.z) - b.size; if (d < m) { m = d; best = b; } } return best && { b: best, d: m }; }
  push(P, rad) { for (const b of this.map.values()) { const dx = P.x - b.x, dz = P.z - b.z, d = Math.hypot(dx, dz) || .01, r = rad + b.size * .8; if (d < r) { P.x += dx / d * (r - d) * .5; P.z += dz / d * (r - d) * .5; } } }
}
