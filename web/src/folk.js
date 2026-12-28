// The villagers: where each of them is at what hour, and how they get there.
import * as THREE from 'three';
import { SHOPS } from './data.js';
import { festival, cartDay } from './sim.js';
import { marked } from './quest.js';
import { Doll } from './people.js';
import { PLAZA, GREEN, WAGON, HUT, groundH } from './world.js';
import { COUNTER } from './buildings.js';
const norm = a => Math.atan2(Math.sin(a), Math.cos(a)), { x: PX, z: PZ } = PLAZA, GX = GREEN.x, GZ = GREEN.z;
// the way from the shop to the place where someone spends the evening
const EVENING = {
  bram: [[PX - 5.4, PZ - 2.0]], torva: [[PX + 3.2, PZ + 3.4]], odette: [[PX + 5.4, PZ - 2.0]], juno: [[PX + 1.2, PZ + 4.6]], pia: [[PX - 1.4, PZ + 4.2]], wren: [[25, 33], [36, 33], [36, 40], [GX - 3.2, GZ - 1.6]], ivo: [[50.6, 31.4]], nell: [[58, 33], [37, 33], [37, 40], [GX + 3.2, GZ - 1.4]], maud: [[99.6, -2.6]], fenn: [[17, 80], [26, 80], [27.4, 86.6]], silas: [[13.2, -62.4]], zuri: [[34, 41], [GX - 1.8, GZ + 2.8]],
};
const ROUND = { alder: [[PX - 3, PZ + 2.6], [PX - 4.2, PZ - 3.4], [PX + 2.5, PZ - 3.8], [PX + 4, PZ + 1.6]], pip: [[35, 30.6], [40.5, 33], [36.6, 40.6], [GX + 3.5, GZ + 1], [GX, GZ + 3.4], [GX - 3.6, GZ + .6], [35.4, 40.6], [31.5, 33.4]] }, HOUSE = { alder: [PX, PZ - 9], pip: [47, 27] }, RUNS = { pip: 2.7 };
export const AT_HOME = [HUT.x + 3.1, HUT.z + 5.9];      // where someone who lives on the farm stands in the morning
let markTex; const markOf = () => { if (!markTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#e8941c'; x.strokeStyle = '#fff8e4'; x.lineWidth = 5; x.beginPath(); x.arc(32, 32, 26, 0, 7); x.fill(); x.stroke(); x.fillStyle = '#fff8e4'; x.fillRect(27.5, 15, 9, 21); x.beginPath(); x.arc(32, 45, 5, 0, 7); x.fill(); markTex = new THREE.CanvasTexture(c); markTex.colorSpace = THREE.SRGBColorSpace; } const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: markTex, depthWrite: false, transparent: true, toneMapped: false })); m.scale.setScalar(.42); m.renderOrder = 1005; m.visible = false; return m; };
export { markOf };

export class Folk {
  constructor(mat) {
    this.group = new THREE.Group(); this.marks = new THREE.Group(); this.list = []; const shop = Object.fromEntries(Object.entries(SHOPS).map(([k, s]) => [s.keeper, k]));
    for (const id of ['bram', 'torva', 'odette', 'pia', 'juno', 'alder', 'wren', 'ivo', 'nell', 'maud', 'fenn', 'silas', 'pip', 'zuri']) { const d = new Doll(id, mat), f = { id, d, shop: shop[id], x: 0, z: 0, h: 0, v: 0, path: [], at: null, wait: 0, i: 0, mark: markOf(), tall: id === 'pip' ? .74 : 1 }; d.root.scale.setScalar(f.tall); this.marks.add(f.mark); this.group.add(d.group); this.list.push(f); }
  }
  counter(f) { return f.shop === 'cart' ? { x: WAGON.x, z: WAGON.z + .15, cz: WAGON.z + 1.9 } : COUNTER[f.shop]; }
  // where someone should be: 'work', 'square', 'green', 'farm' or 'home'
  place(f, s) {
    const h = s.min / 60, wet = s.weather === 'storm'; if (this.gather === s.day || festival(s) && h >= 9.5 && h < 20) return 'green'; if (s.spouse && s.spouse.who === f.id && (h < 8.6 || h >= 20)) return h < 22 && !wet ? 'farm' : 'home'; if (!f.shop) return h >= 8 && h < 20 && !wet ? 'square' : 'home'; const q = SHOPS[f.shop]; if (f.shop === 'cart') return !cartDay(s) ? 'home' : h >= q.open[0] - .3 && h < q.open[1] ? 'work' : 'home';
    const open = !festival(s) && s.day % 7 !== q.closed; if (open && h >= q.open[0] - .3 && h < q.open[1]) return 'work'; return !wet && h >= (open ? q.open[1] : 10) && h < (f.id === 'ivo' ? 23 : 21) ? 'square' : 'home';
  }
  sync(s, jump) {
    const P = this.P; this.list.forEach((f, n) => {
      f.wants = marked(s, f.id); const want = this.place(f, s); if (want === f.at && !jump) return; const was = f.at; f.at = want; const c = f.shop && this.counter(f), door = c ? [c.x, c.z - .3] : HOUSE[f.id], side = c && [c.x - 1.95, c.z], front = c && [c.x - 1.95, c.cz + .6], way = f.shop ? EVENING[f.id] : [ROUND[f.id][0]], a = Math.PI * (.02 + .96 * n / 13), spot = [GX + Math.cos(a) * 4.6, GZ - .8 + Math.sin(a) * 4.4];
      const end = want === 'work' ? [c.x, c.z] : want === 'square' ? way[way.length - 1] : want === 'green' ? spot : want === 'farm' ? AT_HOME : door, mid = want === 'green' ? [GX, GZ] : want === 'farm' ? [end[0], end[1] + 5] : [PX, PZ]; const far = !P || Math.hypot(P.x - f.x, P.z - f.z) > 26 && Math.hypot(P.x - end[0], P.z - end[1]) > 26 || want === 'farm' || want === 'green' || was === 'farm' || was === 'green';
      f.i = 0; const look = want === 'work' ? 0 : f.id === 'fenn' && want === 'square' ? .4 : Math.hypot(end[0] - mid[0], end[1] - mid[1]) > 24 ? .3 : Math.atan2(mid[0] - end[0], mid[1] - end[1]); if (jump || was === null || far) { f.x = end[0]; f.z = end[1]; f.path = []; f.h = look; f.rest = want === 'square' && !f.shop ? undefined : look; f.shown = want !== 'home'; return; }
      if (was === 'home') { f.x = door[0]; f.z = door[1]; } f.shown = true; const back = [...way].reverse(); f.path = !c ? [end] : want === 'work' ? (was === 'home' ? [end] : [...back.slice(1), front, side, end]) : want === 'square' ? [side, front, ...way] : was === 'square' ? [...back.slice(1), front, side, end] : [end]; f.last = want === 'home' ? Math.PI : look;
    });
  }
  update(dt, P, talking, t = 0) {
    this.P = P; for (const f of this.list) {
      const d = Math.hypot(P.x - f.x, P.z - f.z); f.d.group.visible = f.shown && d < 55; f.mark.visible = f.shown && f.wants && d < 45 && !talking; if (!f.shown) continue; const g = f.path[0], round = ROUND[f.id]; let want = 0, face = null;
      if (g && talking !== f) { const dx = g[0] - f.x, dz = g[1] - f.z, e = Math.hypot(dx, dz); face = Math.atan2(dx, dz); want = d < .8 ? 0 : RUNS[f.id] || 1.3; if (e < .15 + f.v * .05) { f.path.shift(); if (!f.path.length) { if (f.last !== undefined) f.rest = f.last; if (f.at === 'home') f.shown = false; } } } else if (d < 3.2 || talking === f) face = Math.atan2(P.x - f.x, P.z - f.z); else if (f.rest !== undefined) face = f.rest;
      if (!g && round && f.at === 'square' && d > 3 && (f.wait -= dt) < 0) { f.wait = f.id === 'pip' ? 2 + Math.random() * 5 : 12 + Math.random() * 14; f.i = (f.i + 1) % round.length; f.path = [round[f.i]]; f.last = f.id === 'pip' ? undefined : Math.atan2(PX - round[f.i][0], PZ - round[f.i][1]); }
      const a = face === null ? 0 : norm(face - f.h), slow = !g && f.at === 'work'; if (slow && Math.abs(a) < 1.2) { /* a keeper only turns the head */ } else f.h += Math.max(-5 * dt, Math.min(5 * dt, a)); f.v += (want * (Math.abs(a) > 1 ? .2 : 1) - f.v) * Math.min(1, dt * 7); f.x += Math.sin(f.h) * f.v * dt; f.z += Math.cos(f.h) * f.v * dt;
      if (d < 5 && !f.greet && f.at !== 'home' && !g) { f.greet = true; f.d.play('wave', 1.7); } if (d > 16) f.greet = false; const la = norm(Math.atan2(P.x - f.x, P.z - f.z) - f.h); f.d.far(d > (this.light ? 9 : 17)); if (d < 40) f.d.update(dt, f.v / f.tall, { look: d < 6 && Math.abs(la) < 1.7 ? [Math.max(-1, Math.min(1, la)), .05] : null }); const y = this.floor ? this.floor(f.x, f.z) : groundH(f.x, f.z); f.d.group.position.set(f.x, y, f.z); f.d.group.rotation.y = f.h; f.mark.position.set(f.x, y + 1.95 * f.tall + .06 * Math.sin(t * 3), f.z);
    }
  }
  near(P, r) { let b = null, m = r; for (const f of this.list) if (f.shown && !(f.path.length && f.at === 'home')) { const d = Math.hypot(f.x - P.x, f.z - P.z); if (d < m) { m = d; b = f; } } return b && { f: b, d: m }; }
  push(P, rad) { for (const f of this.list) if (f.shown) { const dx = P.x - f.x, dz = P.z - f.z, d = Math.hypot(dx, dz) || .01, r = rad + .26; if (d < r) { P.x += dx / d * (r - d); P.z += dz / d * (r - d); } } }
}
