// Things the player moves by hand: goods on the shoulder, the storage rack, pallets of planks, and the selling bay beside the road.
import * as THREE from 'three';
import { L, SPOT, BAY, groundH, onRoad, inHut, inPlant } from './world.js';
import { Geo, M4 } from './props.js';
import { rng } from './noise.js';
import { Pile } from './pile.js';
import { CraneTruck, BED, STACK } from './truck.js';
import { bagGeo, BAG_H, BAG_L, BAG_W } from './bags.js';
import { BEAM, PLANK, TRIMMED, BAG, TINT, flat, loose, onPallet, fits, worth, pack, unpack } from './goods.js';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI, ez = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
export const LOG = 2.6, LOG_R = .262;          // metres
export const PALLET = { size: 40, max: 100 };          // boards that make a full pallet (debug setting), and the most that fit under the stacker
export const RACK_MAX = 22, BUNK_MAX = 14, ARMFUL = 5;
export const palletSlot = i => { const row = Math.floor(i / 4), c = i % 4; return V3(((i * 7) % 5 - 2) * .008, .165 + row * .05, (c - 1.5) * .352); };
export const BAGS = 36;          // bags on a full pallet: four layers of nine
export const bagSlot = i => { const c = i % 9, row = Math.floor(i / 9); return V3((c % 3 - 1) * (BAG_L + .02) + ((i * 7) % 5 - 2) * .006, .15 + BAG_H * (row * .94 + .5), (Math.floor(c / 3) - 1) * (BAG_W + .015)); };
const bags = l => l.length > 0 && l[0][0] === BAG, palletTop = l => bags(l) ? .15 + Math.ceil(l.length / 9) * BAG_H * .94 : .15 + Math.ceil(l.length / 4) * .05, thick = k => k === BEAM ? .17 : k === BAG ? .07 : loose(k) ? .15 : LOG_R;
// a heap between stakes, four and three in turn: where each piece lies above the lowest beam
export function heap(list) { const o = []; let y = 0; for (let i = 0, row = 0; i < list.length; row++) { const k = row % 2 ? 3 : 4, part = list.slice(i, i + k); part.forEach((q, n) => o.push({ y: y + thick(q[0]), z: (n - (k - 1) / 2) * .555, x: ((i + n) * 5 % 7 - 3) * .02 })); y += Math.max(...part.map(q => q[0] === BEAM ? .345 : .47)); i += k; } return o; }

export class Yard {
  constructor(mat, green, red, mill, colliders, ev) {
    this.ev = ev; this.mat = mat; this.geoOf = (k, sp) => mill.geo(k, sp); this.colliders = colliders; this.group = new THREE.Group(); this.loose = []; this.rack = []; this.pallets = []; this.push = null; this.bunk = []; this.unpaid = null;
    const R = rng(12), kit = G => ({ G, box: (x, y, z, w, h, d, lay, s = 1.4, o = {}, r = [0, 0, 0]) => G.add(new THREE.BoxGeometry(w, h, d), M4(x, y, z, ...r), lay, s, { vary: .12, R, ...o }), cyl: (x, y, z, r0, h, k, lay, s = 2, o = {}, r = [0, 0, 0]) => G.add(new THREE.CylinderGeometry(r0, r0, h, k, 1), M4(x, y, z, ...r), lay, s, { grain: 'cyl', vary: .14, R, ...o }) });
    this.part = (f, m, parent = this.group) => { const G = new Geo(); f(kit(G)); const o = new THREE.Mesh(G.build(), m); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
    // storage rack beside the log deck
    const X = SPOT.rack.x, Z = -4.9, H = 2.25; this.rackAt = V3(X, 0, Z);
    this.part(k => { for (const x of [-.9, .9]) { for (const z of [-1.78, 1.78]) { k.box(X + x, H / 2, Z + z, .15, H, .15, L.TIMBER, 1.3, { grain: 'cyl' }); k.box(X + x, .5, Z + z * 1.17, .10, 1.15, .10, L.TIMBER, 1.3, { grain: 'cyl', tint: .85 }, [z > 0 ? -.5 : .5, 0, 0]); } k.box(X + x, .12, Z, .16, .16, 4.2, L.TIMBER, 1.3, { grain: 'z' }); } for (const z of [-1.78, 1.78]) k.box(X, .12, Z + z, 1.9, .12, .12, L.TIMBER, 1.3, { grain: 'x', tint: .85 }); }, mat);
    this.rackBox = { min: [X - 1.3, -.2, Z - 1.9], max: [X + 1.3, 1, Z + 1.9], kind: 'wood' }; colliders.push(this.rackBox); this.rackPile = new Pile(this.group, this.geoOf, mat, RACK_MAX);
    // hand pallet truck, only shown while a pallet is being moved
    this.jack = this.part(k => { for (const x of [-.27, .27]) k.box(x, .07, .05, .15, .05, 1.35, L.STEEL, 2, { tint: .9 }); k.box(0, .22, .84, .62, .34, .16, L.STEEL, 2); k.box(0, .74, 1.02, .05, .95, .05, L.STEEL, 2, { tint: .9 }, [.35, 0, 0]); k.box(0, 1.20, 1.18, .42, .05, .05, L.STEEL, 2, { tint: .6 }); for (const x of [-.13, .13]) k.cyl(x, .09, .90, .09, .06, 10, L.STEEL, 3, { tint: .4 }, [0, 0, PI / 2]); }, red); this.jack.visible = false;

    // ---- selling bay: a bunk between stakes, a marked place for one pallet, a sign, and a bell to call the truck
    const b = BAY.bunk, p = BAY.pal, c = SPOT.call, solid = (x0, y0, z0, x1, y1, z1) => { const o = { min: [x0, y0, z0], max: [x1, y1, z1], kind: 'wood' }; colliders.push(o); return o; };
    this.part(k => {
      for (const x of [-.9, .9]) { k.box(b.x + x, .13, b.z, .20, .26, 2.7, L.TIMBER, 1.3, { grain: 'z' }); for (const s of [-1, 1]) { k.box(b.x + x, 1.0, b.z + s * 1.22, .13, 2.0, .13, L.TIMBER, 1.3, { grain: 'cyl' }); k.box(b.x + x, .42, b.z + s * 1.50, .09, .95, .09, L.TIMBER, 1.3, { grain: 'cyl', tint: .85 }, [s > 0 ? -.55 : .55, 0, 0]); } }
      for (const s of [-1, 1]) k.box(b.x, .30, b.z + s * 1.22, 1.8, .11, .09, L.TIMBER, 1.3, { grain: 'x', tint: .85 });
      k.box(p.x, .015, p.z, 3.1, .07, 2.2, L.ROCK, .8, { tint: 1.1 }); for (const x of [-1, 1]) for (const z of [-1, 1]) { k.box(p.x + x * 1.22, .056, p.z + z * .92, .50, .012, .08, L.GORANGE, 1, { tint: 1.1 }); k.box(p.x + x * 1.43, .056, p.z + z * .74, .08, .012, .44, L.GORANGE, 1, { tint: 1.1 }); }
      for (const x of [-1.15, 1.15]) k.cyl(c.x + x, 1.35, c.z - .25, .075, 2.7, 8, L.TIMBER, 1.5); k.box(c.x, 2.36, c.z - .25, 2.5, .62, .07, L.PLANKS, 1, { grain: 'x', tint: .8 });
      k.cyl(c.x - 1.15, 1.42, c.z - .10, .012, .14, 6, L.STEEL, 3, {}, [PI / 2, 0, 0]);
    }, mat); this.bell = this.part(k => { k.cyl(0, -.07, 0, .10, .12, 12, L.BLADE, 2, { tint: 1 }); k.cyl(0, .02, 0, .065, .08, 12, L.BLADE, 2, { tint: 1 }); k.cyl(0, -.15, 0, .02, .10, 6, L.STEEL, 2, { tint: .5 }); k.box(0, -.32, 0, .012, .30, .012, L.HANDLE, 2); }, mat); this.bell.position.set(c.x - .55, 1.88, c.z - .15); this.ring = 0;
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const g = cv.getContext('2d'); g.fillStyle = '#e9dcc0'; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#2c4a3a'; g.lineWidth = 10; g.strokeRect(9, 9, 494, 110); g.fillStyle = '#233a2e'; g.font = '800 66px Roboto,Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SELLING BAY', 256, 68); const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
    for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.3, .56), new THREE.MeshLambertMaterial({ map: tx, color: 0xd8d2c6 })); m.position.set(c.x, 2.36, c.z - .25 + s * .04); m.rotation.y = s < 0 ? PI : 0; this.group.add(m); }
    solid(c.x - 1.24, -.2, c.z - .34, c.x - 1.06, 2.7, c.z - .16); solid(c.x + 1.06, -.2, c.z - .34, c.x + 1.24, 2.7, c.z - .16);
    this.bunkBox = solid(b.x - 1.3, -.2, b.z - 1.3, b.x + 1.3, .4, b.z + 1.3); this.bunkPile = new Pile(this.group, this.geoOf, mat, BUNK_MAX); this.bpal = this.put(this.pallet(), p.x, p.z, 0);
    this.truck = new CraneTruck({ play: ev.play, solid: (o, on) => this.solid(o, on), arrived: () => ev.arrived(), gone: () => ev.gone(), loaded: v => { this.unpaid = null; this.showing = null; this.bpal.g.visible = true; this.drawBunk(); ev.paid(v); }, lift: J => { for (const q of J.parts) if (q.i !== undefined) this.hidden.add(q.i); this.drawBunk(); } }); this.group.add(this.truck.root); this.drawBunk();
  }
  solid(o, on) { const i = this.colliders.indexOf(o); if (on && i < 0) this.colliders.push(o); if (!on && i >= 0) this.colliders.splice(i, 1); }

  // ---- goods lying around. c = { k: kind, sp: [wood of each piece] }; planks can lie in a small bundle
  drop(c, x, z, yaw) {
    const m = new THREE.Group(), f = flat(c.k), r = f ? .03 : thick(c.k), C = Math.cos(yaw), s = -Math.sin(yaw), a = groundH(x - C * 1.1, z - s * 1.1), b = groundH(x + C * 1.1, z + s * 1.1), y = Math.max((a + b) / 2, groundH(x, z)) + r * (f ? 1.3 : .92);
    c.sp.forEach((sp, i) => { const o = new THREE.Mesh(this.geoOf(c.k, sp), this.mat); o.castShadow = o.receiveShadow = true; o.position.set((i % 2) * .05, i * .05, (i % 3 - 1) * .02); m.add(o); });
    m.position.set(x, y, z); m.quaternion.setFromUnitVectors(V3(1, 0, 0), V3(C * 2.2, b - a, s * 2.2).normalize()); this.group.add(m); const o = { c, x, z, y, yaw, C, s, m, r: f ? .17 : r, top: f ? c.sp.length * .05 : r, f }; this.loose.push(o); return o;
  }
  take(o) { this.group.remove(o.m); this.loose.splice(this.loose.indexOf(o), 1); return o.c; }
  store(q) { if (this.rack.length >= RACK_MAX) return false; this.rack.push(q); this.fillRack(); return true; }
  unstore() { const s = this.rack.pop(); this.fillRack(); return s; }
  fillRack() { const P = []; let i = 0, y = .2; for (let row = 0; i < this.rack.length; row++) { const k = row % 2 ? 5 : 6; for (let q = 0; q < k && i < this.rack.length; q++, i++) P.push([y + LOG_R, (q - (k - 1) / 2) * .555]); y += .47; } this.rackPile.set(this.rack, (i, q) => M4(this.rackAt.x + ((i * 5) % 7 - 3) * .02, P[i][0] - (q[0] === BEAM ? .09 : 0), this.rackAt.z + P[i][1], q[0] === BEAM ? 0 : i * 1.7, 0, 0)); this.rackBox.max[1] = Math.max(.4, y + LOG_R); }
  floor(x, z, y) { let h = -99; for (const o of this.loose) { const dx = x - o.x, dz = z - o.z, a = dx * o.C + dz * o.s, e = Math.abs(dz * o.C - dx * o.s); if (Math.abs(a) < 1.35 && e < o.r + .12) h = Math.max(h, o.y + (o.f ? o.top - .03 : Math.sqrt(Math.max(0, o.r ** 2 - Math.max(0, e - .12) ** 2)))); } return h; }

  // ---- pallets. p.list holds the planks from the bottom up
  pallet(list = [], base = true) {
    const g = new THREE.Group(); this.palletGeo = this.palletGeo || (() => { const m = this.part(k => { for (const z of [-.62, 0, .62]) k.box(0, .055, z, 2.4, .09, .09, L.TIMBER, 1.4, { grain: 'x', tint: .9 }); for (let i = 0; i < 8; i++) k.box(-1.12 + i * .32, .12, 0, .16, .03, 1.45, L.PLANKS, 1.2, { grain: 'z', tint: 1.1 }); }, this.mat); this.group.remove(m); return m.geometry; })();
    const s = new THREE.InstancedMesh(this.geoOf(PLANK, 0), this.mat, PALLET.max); for (let i = 0; i < PALLET.max; i++) { const p = palletSlot(i); s.setMatrixAt(i, M4(p.x, p.y, p.z)); s.setColorAt(i, WHITE); } s.computeBoundingSphere(); for (const o of base ? [new THREE.Mesh(this.palletGeo, this.mat), s] : [s]) { o.castShadow = o.receiveShadow = true; g.add(o); } this.group.add(g);
    const p = { g, s, list: list.slice(0, PALLET.max), yaw: 0, box: { min: [0, 0, 0], max: [0, 0, 0], kind: 'wood' }, get n() { return this.list.length; }, get bags() { return bags(this.list); } }; this.fill(p); return p;
  }
  fill(p) {
    const B = p.bags; p.s.count = B ? 0 : p.n; if (p.b) p.b.count = B ? p.n : 0; if (B && !p.b) { const m = p.b = new THREE.InstancedMesh(bagGeo(BAG), this.mat, BAGS); for (let i = 0; i < BAGS; i++) { const q = bagSlot(i); m.setMatrixAt(i, M4(q.x, q.y, q.z, 0, i * 2.6 % 1 > .5 ? PI : 0, 0)); } m.computeBoundingSphere(); m.castShadow = m.receiveShadow = true; m.count = p.n; p.g.add(m); }
    if (!B) p.list.forEach(([k, sp], i) => { const f = k === PLANK ? 1 : k === TRIMMED ? .88 : .78; p.s.setColorAt(i, COL.setRGB(...TINT[sp].map(v => v * f))); }); p.s.instanceColor.needsUpdate = true; p.box.max[1] = p.g.position.y + palletTop(p.list); }
  // whether these goods can lie on this pallet: planks and bags are never mixed
  fitsOn(p, l) { return !p.n || !l.length || p.bags === bags(l); }
  room(p, l) { return this.fitsOn(p, l) && p.n + l.length <= (bags(l) || p.bags ? BAGS : PALLET.max); }
  add(p, ...q) { p.list.push(...q); this.fill(p); }
  setN(p, n) { if (p.bags) p.list = []; p.list.length = Math.min(p.n, n); while (p.n < Math.min(n, PALLET.max)) p.list.push([PLANK, [0, 0, 1, 2, 3][Math.floor(p.n / 8) % 5]]); this.fill(p); }
  put(p, x, z, yaw) { p.yaw = yaw; p.g.position.set(x, groundH(x, z), z); p.g.rotation.y = yaw; const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw)), hx = c * 1.2 + s * .72, hz = s * 1.2 + c * .72; p.box.min = [x - hx, -5, z - hz]; p.box.max = [x + hx, 0, z + hz]; this.fill(p); this.solid(p.box, true); return p; }
  remove(p) { this.solid(p.box, false); this.group.remove(p.g); p.s.dispose(); if (p.b) p.b.dispose(); const i = this.pallets.indexOf(p); if (i >= 0) this.pallets.splice(i, 1); }
  discard(p) { if (p.n) this.pallets.push(this.put(p, p.g.position.x + 2.6, p.g.position.z + 1.6, 0)); else this.remove(p); }
  grab(p, P) { this.solid(p.box, false); const i = this.pallets.indexOf(p); if (i >= 0) this.pallets.splice(i, 1); this.push = p; p.lag = 0; p.from = p.g.position.clone(); const d = p.g.rotation.y - P.yaw; p.half = Math.round(d / PI) * PI; p.off = d - p.half; }
  release() { const p = this.push; this.push = null; this.jack.visible = false; this.pallets.push(p); this.put(p, p.g.position.x, p.g.position.z, p.g.rotation.y); return p; }

  // ---- the selling bay
  get locked() { return !!this.unpaid; }          // the crane is working on what lies here
  drawBunk() { const l = this.showing || this.bunk, P = heap(l); this.bunkPile.set(l, (i, q) => this.showing && this.hidden.has(i) ? null : M4(BAY.bunk.x + P[i].x, .27 + P[i].y, BAY.bunk.z + P[i].z, q[0] === BEAM ? 0 : i * 1.7, 0, 0)); this.bunkBox.max[1] = l.length ? .27 + Math.max(...P.map((p, i) => this.showing && this.hidden.has(i) ? 0 : p.y)) + .2 : .4; }
  nearBay() { const p = this.push && this.push.g.position; return !!p && Math.hypot(p.x - BAY.pal.x, p.z - BAY.pal.z) < 2.6; }
  // the pushed pallet goes into the bay; planks already there are stacked on top of it
  deliver() { const p = this.push, old = this.bpal; if (!this.room(old, p.list)) return false; this.push = null; this.jack.visible = false; p.list.push(...old.list); this.remove(old); this.bpal = this.put(p, BAY.pal.x, BAY.pal.z, 0); return true; }
  goods() { return [...this.bunk.map((q, i) => ({ q, i })), ...this.bpal.list.map((q, i) => ({ q, i, pal: true }))]; }
  // pieces that belong to an order; all = those spoken for by any of the orders
  forOrder(o, not) { const r = []; for (const g of this.goods()) if (r.length < o.n && fits(o, g.q) && !(not && not.has((g.pal ? 'p' : 'b') + g.i))) r.push(g); return r; }
  spare(orders) { const used = new Set(); for (const o of orders) for (const g of this.forOrder(o, used)) used.add((g.pal ? 'p' : 'b') + g.i); return this.goods().filter(g => !used.has((g.pal ? 'p' : 'b') + g.i)); }
  roadClear() { return !this.pallets.some(p => onRoad(p.g.position.x, p.g.position.z, 1.6)); }
  // the truck comes for these pieces
  sell(pieces, order, P) {
    const pay = order ? order.pay : worth(pieces.map(g => g.q)), B = new Set(pieces.filter(g => !g.pal).map(g => g.i)), F = new Set(pieces.filter(g => g.pal).map(g => g.i)), T = this.truck, jobs = [];
    const keep = this.bunk.filter((_, i) => !B.has(i)), sold = this.bunk.filter((_, i) => B.has(i)), all = [...keep, ...sold], from = heap(all), to = heap(sold), step = sold.length > 9 ? 3 : sold.length > 4 ? 2 : 1; T.root.position.set(BAY.truck, groundH(BAY.truck, 12.6) + .045, 0);      // toLocal needs the height of the parked truck
    this.showing = all; this.hidden = new Set(); this.bunk = keep; this.unpaid = { bunk: sold, pal: this.bpal.list.filter((_, i) => F.has(i)) }; this.drawBunk();
    for (let n = 0; n < sold.length; n += step) {
      const part = []; for (let j = n; j < Math.min(sold.length, n + step); j++) { const i = all.length - 1 - j, q = all[i], m = new THREE.Mesh(this.geoOf(q[0], q[1]), this.mat); m.castShadow = m.receiveShadow = true; m.rotation.x = q[0] === BEAM ? 0 : i * 1.7; part.push({ m, i, q, a: T.toLocal(V3(BAY.bunk.x + from[i].x, .27 + from[i].y, BAY.bunk.z + from[i].z)), b: V3(STACK[0] + to[j].x, BED + to[j].y, to[j].z), h: thick(q[0]) }); }
      const c = part.length; part.sort((a, b) => a.a.z - b.a.z).forEach((p, i) => p.hold = c === 1 ? V3(0, 0, 0) : c === 2 ? V3(0, 0, (i - .5) * .53) : [V3(0, -.12, -.27), V3(0, .33, 0), V3(0, -.12, .27)][i]); const mid = k => part.reduce((s, p) => s.add(p[k]), V3(0, 0, 0)).divideScalar(c); jobs.push({ parts: part, pick: mid('a'), drop: mid('b'), wide: [0, .02, .20, .34][c] });
    }
    if (F.size) {
      const left = this.bpal.list.filter((_, i) => !F.has(i)), list = this.unpaid.pal; let g, y = 0, h; if (left.length) { this.bpal.list = left; this.fill(this.bpal); const b = this.pallet(list, false); g = b.g; y = palletTop(left) - .15; g.position.set(BAY.pal.x, groundH(BAY.pal.x, BAY.pal.z) + y, BAY.pal.z); } else { g = this.bpal.g; this.solid(this.bpal.box, false); this.bpal = this.put(this.pallet(), BAY.pal.x, BAY.pal.z, 0); this.bpal.g.visible = false; } h = palletTop(list);
      const chain = new THREE.Group(), apex = V3(0, h + .85, 0); for (const x of [-1, 1]) for (const z of [-.66, .66]) { const e = V3(x, .10, z), l = this.part(k => k.cyl(0, 0, 0, .013, 1, 5, L.STEEL, 3), this.mat, chain); l.position.copy(apex).add(e).multiplyScalar(.5); l.scale.y = apex.distanceTo(e); l.quaternion.setFromUnitVectors(V3(0, 1, 0), apex.clone().sub(e).normalize()); } chain.visible = false; g.add(chain); const a = T.toLocal(V3(BAY.pal.x, g.position.y, BAY.pal.z)), b = V3(STACK[1], BED - (left.length ? .15 : 0), 0); jobs.unshift({ parts: [{ m: g, a, b, h, hold: V3(0, 0, 0) }], pick: a.clone(), drop: b.clone(), sling: h + .85, chain });
    }
    this.ring = 1; T.come({ jobs, pay, order, n: pieces.length }, P);
  }

  update(dt, P, speed = 1) {     // returns true while something casts a moving shadow
    let moved = false; const p = this.push;
    if (p) { p.lag = Math.min(1, p.lag + dt * 2.2); const k = ez(p.lag), x = P.x - Math.sin(P.yaw) * 1.95, z = P.z - Math.cos(P.yaw) * 1.95; p.g.position.set(p.from.x + (x - p.from.x) * k, groundH(x, z) + .05 * k, p.from.z + (z - p.from.z) * k); p.g.rotation.y = P.yaw + p.half + p.off * (1 - k); this.jack.visible = true; this.jack.position.set(x, groundH(x, z), z); this.jack.rotation.y = P.yaw; moved = true; }
    if (this.ring > 0) { this.ring = Math.max(0, this.ring - dt * .6); this.bell.rotation.x = Math.sin(this.ring * 26) * .5 * this.ring; }
    return this.truck.update(dt, speed, P) || moved;
  }
  save() { const u = this.unpaid || { bunk: [], pal: [] }; return { rack: pack(this.rack), bunk: pack([...this.bunk, ...u.bunk]), bay: pack([...this.bpal.list, ...u.pal]), loose: this.loose.map(o => [pack(o.c.sp.map(s => [o.c.k, s])), +o.x.toFixed(2), +o.z.toFixed(2), +o.yaw.toFixed(2)]), pallets: [...this.pallets, ...(this.push ? [this.push] : [])].map(p => [pack(p.list), +p.g.position.x.toFixed(2), +p.g.position.z.toFixed(2), +p.g.rotation.y.toFixed(2)]) }; }
  load(q, version) {
    if (!q) return; const ok = o => o.slice(1).every(Number.isFinite); this.rack = (Array.isArray(q.rack) ? q.rack.map(s => [0, s ? 1 : 0]) : unpack(q.rack)).slice(0, RACK_MAX); this.fillRack();
    this.bunk = unpack(q.bunk).filter(g => g[0] <= BEAM).slice(0, BUNK_MAX); this.drawBunk(); this.bpal.list = unpack(q.bay).filter((g, i, l) => onPallet(g[0]) && (g[0] === BAG) === (l[0][0] === BAG)); this.fill(this.bpal);
    for (const o of q.loose || []) if (ok(o)) { const l = typeof o[0] === 'string' ? unpack(o[0]) : [[0, o[0] ? 1 : 0]]; if (l.length) this.drop({ k: l[0][0], sp: l.map(g => g[1]) }, o[1], version < 7 && inPlant(o[1], o[2], .9) ? -13.5 : version < 6 && inHut(o[1], o[2], .9) ? 3.6 : o[2], o[3]); }
    for (const o of q.pallets || []) if (ok(o)) { const p = this.pallet(unpack(o[0])); this.pallets.push(this.put(p, ...(version < 7 ? this.free(o[1], o[2], version) : [o[1], o[2]]), o[3])); }
  }
  // pallets left in an older game where the bay is now are set down beside it
  free(x, z, version) { if (inPlant(x, z, 1.4)) return [x, -13.5]; if (version > 5) return [x, z]; if (inHut(x, z, 1.4)) return [x, 3]; if (version > 4) return [x, z]; const inThe = (a, b) => Math.abs(x - a.x) < 2.9 && Math.abs(z - a.z) < b; return inThe(BAY.pal, 2.2) || inThe(BAY.bunk, 2.8) || inThe(SPOT.call, 1.6) || onRoad(x, z, 1) ? [x, 2.2] : [x, z]; }
}
const WHITE = new THREE.Color(1, 1, 1), COL = new THREE.Color();
