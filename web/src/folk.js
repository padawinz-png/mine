// The villagers: where each of them is at what hour, and how they get there.
import * as THREE from 'three';
import { SHOPS } from './data.js';
import { Doll } from './people.js';
import { PLAZA, groundH } from './world.js';
import { COUNTER } from './buildings.js';
const norm = a => Math.atan2(Math.sin(a), Math.cos(a)), { x: PX, z: PZ } = PLAZA;
const EVENING = { bram: [PX - 5.4, PZ - 2.0], torva: [PX + 3.2, PZ + 3.4], odette: [PX + 5.4, PZ - 2.0], juno: [PX + 1.2, PZ + 4.6], pia: [PX - 1.4, PZ + 4.2] }, ROUND = [[PX - 3, PZ + 2.6], [PX - 4.2, PZ - 3.4], [PX + 2.5, PZ - 3.8], [PX + 4, PZ + 1.6]];
export class Folk {
  constructor(mat) { this.group = new THREE.Group(); this.list = []; const shop = Object.fromEntries(Object.entries(SHOPS).map(([k, s]) => [s.keeper, k])); for (const id of ['bram', 'torva', 'odette', 'pia', 'juno', 'alder']) { const d = new Doll(id, mat), f = { id, d, shop: shop[id], x: 0, z: 0, h: 0, v: 0, path: [], at: null, wait: 0, i: 0 }; this.group.add(d.group); this.list.push(f); } }
  // where someone should be: 'work', 'square' or 'home'
  place(f, s) { const h = s.min / 60, wet = s.weather === 'storm'; if (!f.shop) return h >= 8 && h < 20 && !wet ? 'square' : 'home'; const q = SHOPS[f.shop], open = s.day % 7 !== q.closed; if (open && h >= q.open[0] - .3 && h < q.open[1]) return 'work'; return !wet && h >= (open ? q.open[1] : 10) && h < 21 ? 'square' : 'home'; }
  sync(s, jump) {
    for (const f of this.list) {
      const want = this.place(f, s); if (want === f.at && !jump) continue; const was = f.at; f.at = want; const c = f.shop && COUNTER[f.shop], door = c ? [c.x, c.z - .3] : [PX, PZ - 9], side = c && [c.x - 1.95, c.z], front = c && [c.x - 1.95, c.cz + .6], sq = f.shop ? EVENING[f.id] : ROUND[0];
      const end = want === 'work' ? [c.x, c.z] : want === 'square' ? sq : door; if (jump || was === null) { f.x = end[0]; f.z = end[1]; f.path = []; f.h = want === 'work' ? 0 : Math.atan2(PX - f.x, PZ - f.z); f.shown = want !== 'home'; continue; }
      if (was === 'home') { f.x = door[0]; f.z = door[1]; } f.shown = true; f.path = !c ? [end] : want === 'work' ? (was === 'home' ? [end] : [front, side, end]) : want === 'square' ? [side, front, end] : was === 'square' ? [front, side, end] : [end]; f.last = want === 'work' ? 0 : want === 'square' ? Math.atan2(PX - end[0], PZ - end[1]) : Math.PI;
    }
  }
  update(dt, P, talking) {
    for (const f of this.list) {
      const d = Math.hypot(P.x - f.x, P.z - f.z); f.d.group.visible = f.shown && d < 55; if (!f.shown) continue; const g = f.path[0]; let want = 0, face = null;
      if (g && talking !== f) { const dx = g[0] - f.x, dz = g[1] - f.z, e = Math.hypot(dx, dz); face = Math.atan2(dx, dz); want = d < .8 ? 0 : 1.3; if (e < .15) { f.path.shift(); if (!f.path.length) { if (f.last !== undefined) f.rest = f.last; if (f.at === 'home') f.shown = false; } } } else if (d < 3.2 || talking === f) face = Math.atan2(P.x - f.x, P.z - f.z); else if (f.rest !== undefined) face = f.rest;
      if (!g && !f.shop && d > 3 && (f.wait -= dt) < 0) { f.wait = 12 + Math.random() * 14; f.i = (f.i + 1) % ROUND.length; f.path = [ROUND[f.i]]; f.last = Math.atan2(PX - ROUND[f.i][0], PZ - ROUND[f.i][1]); }
      const a = face === null ? 0 : norm(face - f.h), slow = !g && f.at === 'work'; if (slow && Math.abs(a) < 1.2) { /* a keeper only turns the head */ } else f.h += Math.max(-5 * dt, Math.min(5 * dt, a)); f.v += (want * (Math.abs(a) > 1 ? .2 : 1) - f.v) * Math.min(1, dt * 7); f.x += Math.sin(f.h) * f.v * dt; f.z += Math.cos(f.h) * f.v * dt;
      if (d < 5 && !f.greet && f.at !== 'home' && !g) { f.greet = true; f.d.play('wave', 1.7); } if (d > 16) f.greet = false; const la = norm(Math.atan2(P.x - f.x, P.z - f.z) - f.h); if (d < 40) f.d.update(dt, f.v, { look: d < 6 && Math.abs(la) < 1.7 ? [Math.max(-1, Math.min(1, la)), .05] : null }); f.d.group.position.set(f.x, groundH(f.x, f.z), f.z); f.d.group.rotation.y = f.h;
    }
  }
  near(P, r) { let b = null, m = r; for (const f of this.list) if (f.shown && !(f.path.length && f.at === 'home')) { const d = Math.hypot(f.x - P.x, f.z - P.z); if (d < m) { m = d; b = f; } } return b && { f: b, d: m }; }
  push(P, rad) { for (const f of this.list) if (f.shown) { const dx = P.x - f.x, dz = P.z - f.z, d = Math.hypot(dx, dz) || .01, r = rad + .26; if (d < r) { P.x += dx / d * (r - d); P.z += dz / d * (r - d); } } }
}
