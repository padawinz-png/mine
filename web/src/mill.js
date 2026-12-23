// The working sawmill: a line of steam driven machines that turns a log into boards.
// log deck > debarker > head saw with carriage > gang saw > trim saw > planer > board stacker
import * as THREE from 'three';
import { L, SPOT } from './world.js';
import { PALLET, palletSlot } from './yard.js';
import { Geo, M4 } from './props.js';
import { rng, ss } from './noise.js';
import { SPECIES } from './trees.js';
import { ALL, PEELED, BEAM, ROUGH, TRIMMED, PLANK, pack, unpack } from './goods.js';
import { Pile } from './pile.js';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI, lerp = (a, b, t) => a + (b - a) * t, cl = t => Math.max(0, Math.min(1, t)), ez = t => ss(0, 1, t);
export const LINE = -6.7, LY = .95;                                        // where the centre of a log travels
const LEN = 2.6, R0 = .24, HALF = .17, N = 5, PITCH = .068, THICK = .056;  // log length and radius, half width of the squared log, boards
const XD = -10.6, XH = -5.6, XG = -1.4, XT = 3.3, XP = 5.9, XS = 8.4, ZS = -4.95, XIN = -14.2, BLADE_Z = LINE + HALF + .006;
const HOLD = -12.55;                                                       // a log waits here, just before the debarker, until the one ahead has been squared
// seconds each log spends at each machine
const PASS = 2.9, SLIDE = 2.7, DUR = { deck: 0, debark: 7.2, saw: 1.2 + 3 * PASS + 1.8, gang: 5.2, trim: 4.4, plane: N * SLIDE + 2.2 };
export const STAGES = Object.keys(DUR);
const OUT = 9, LEAVE = [0, 1.6, 2.8, 3.7, 2.6];                                // an item on its way off the line, and how long that takes from each machine
const XO = -8.3, ROLL_END = -3.8, XQ = 3.3, ZQ = -5.35, skidY = z => .52 + (-3.6 - z) * .075;      // the skid for logs and beams, and the plank stand

// ---- shapes of the log as it is cut
const side = k => [Math.sin(k * PI / 2), Math.cos(k * PI / 2)];                          // direction (y, z) of the k-th cut face
function clipPoly(P, n, d) { const o = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], p = d - a[0] * n[0] - a[1] * n[1], q = d - b[0] * n[0] - b[1] * n[1]; if (p >= 0) o.push(a); if (p * q < 0) { const t = p / (p - q); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return o; }
const circle = (r, k = 14) => [...Array(k)].map((_, i) => { const a = (i + .5) / k * 2 * PI; return [Math.cos(a) * r, Math.sin(a) * r]; });
const rect = (y0, z0, y1, z1) => [[y0, z0], [y1, z0], [y1, z1], [y0, z1]];
let WL = L.WOOD, WT = 1;            // the wood the shapes are being made of
function extrude(G, P, l, skin, { x = 0, sawn = null, tint = 1, tex = 1.5 } = {}) {      // P: outline in (y, z), extruded along x
  let ar = 0; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; ar += a[0] * b[1] - b[0] * a[1]; }); if (ar < 0) P = [...P].reverse();
  const h = l / 2, c = P.reduce((s, p) => [s[0] + p[0] / P.length, s[1] + p[1] / P.length], [0, 0]), K = 3; let u = 0;
  P.forEach((a, i) => {
    const b = P[(i + 1) % P.length], w = Math.hypot(a[0] - b[0], a[1] - b[1]), cut = sawn && sawn(a, b), lay = cut ? WL : skin, t = tint * (lay === WL ? WT : 1) * (cut ? .95 : 1) * (.95 + .1 * ((i * 7) % 5) / 5);
    for (let k = 0; k < K; k++) { const x0 = x - h + l * k / K, x1 = x0 + l / K, q = [V3(x0, ...a), V3(x1, ...a), V3(x1, ...b), V3(x0, ...b)], U = [[u, x0 * .7], [u, x1 * .7], [u + w * tex, x1 * .7], [u + w * tex, x0 * .7]]; G.tri([q[0], q[2], q[1]], lay, [U[0], U[2], U[1]], .85, t); G.tri([q[0], q[3], q[2]], lay, [U[0], U[3], U[2]], .85, t); } u += w * tex;
    for (const s of [-1, 1]) { const p = [V3(x + s * h, ...c), V3(x + s * h, ...a), V3(x + s * h, ...b)], q = [c, a, b].map(v => [.5 + v[0] / .56, .5 + v[1] / .56]); s > 0 ? G.tri(p, L.RINGS, q, .9, 1) : G.tri([p[0], p[2], p[1]], L.RINGS, [q[0], q[2], q[1]], .9, 1); }
  });
}
const made = f => { const G = new Geo(); f(G); return G.build(); };
function shapes(sp) {
  WL = SPECIES[sp].wood; WT = sp === 1 ? 1.1 : 1;
  const onCut = k => (a, b) => { for (let j = 0; j < k; j++) { const n = side(j); if (a[0] * n[0] + a[1] * n[1] > HALF - .002 && b[0] * n[0] + b[1] * n[1] > HALF - .002) return true; } return false; };
  const sec = [circle(R0)]; for (let k = 0; k < 4; k++) sec.push(clipPoly(sec[k], side(k), HALF));
  const slab = k => clipPoly(sec[k], side(k).map(v => -v), -HALF - .012), all = () => true, bz = i => (i - (N - 1) / 2) * PITCH;
  return {
    bark: made(G => extrude(G, circle(R0 + .022, 11), LEN, SPECIES[sp].bark, { tex: 1.3 })), sec: sec.map((p, k) => made(G => extrude(G, p, LEN, WL, { sawn: onCut(k), tint: 1.14 }))), slab: [0, 1, 2, 3].map(k => made(G => extrude(G, slab(k), LEN, WL, { sawn: (a, b) => { const n = side(k); return a[0] * n[0] + a[1] * n[1] < HALF + .014 && b[0] * n[0] + b[1] * n[1] < HALF + .014; }, tint: 1.1 }))),
    pack: made(G => { for (let i = 0; i < N; i++) extrude(G, rect(-HALF, bz(i) - THICK / 2, HALF, bz(i) + THICK / 2), LEN - .2, WL, { sawn: all, tint: .92 + .06 * (i % 3) }); }),
    ends: [-1, 1].map(s => made(G => { for (let i = 0; i < N; i++) extrude(G, rect(-HALF, bz(i) - THICK / 2, HALF, bz(i) + THICK / 2), .1, WL, { x: s * (LEN / 2 - .05), sawn: all, tint: .92 + .06 * (i % 3) }); })),
    raw: made(G => extrude(G, rect(-THICK / 2, -HALF, THICK / 2, HALF), LEN - .04, WL, { sawn: all, tint: .86 })), rough: made(G => extrude(G, rect(-THICK / 2, -HALF, THICK / 2, HALF), LEN - .2, WL, { sawn: all, tint: .95 })), smooth: made(G => extrude(G, rect(-.022, -HALF + .006, .022, HALF - .006), LEN - .2, WL, { sawn: all, tint: 1.22, tex: .9 })), bz,
  };
}
function disc(G, r, teeth, th, lay = L.BLADE, tint = .85) {        // a circular saw blade around the z axis
  const P = (a, q, s) => V3(Math.cos(a) * q, Math.sin(a) * q, s * th); for (let i = 0; i < teeth; i++) { const a = i / teeth * 2 * PI, b = (i + 1) / teeth * 2 * PI, t = tint * (i % 6 ? 1 : .55); for (const s of [-1, 1]) { const T = p => G.tri(s > 0 ? p : [p[0], p[2], p[1]], lay, p.map(v => [v.x * 1.5, v.y * 1.5]), .95, t); T([P(a, 0, s), P(a, r, s), P(b, r, s)]); T([P(a, r, s), P(a + .02, r * 1.09, s), P(b, r, s)]); } }
}

const NONE = new THREE.Matrix4().makeScale(0, 0, 0), GAP = .5;     // closest two logs can lie on the deck
export class Mill {
  constructor(mat, matD, mk, ev) {
    this.ev = ev; this.mk = mk; this.items = []; this.on = false; this.pow = 0; this.t = 0; this.ang = 0; this.pal = null; this.next = null; this.group = new THREE.Group(); this.colliders = []; this.anim = []; this.emit = {}; this.active = false; this.cutting = 0;
    this.green = mk({ color: new THREE.Color(.62, 1.25, .78) }); this.red = mk({ color: new THREE.Color(1.75, .50, .32) }); this.mat = mat; this.SP = SPECIES.map((_, i) => shapes(i)); this.S = this.SP[0]; this.own = 0; this.make = PLANK; this.clip = {};
    for (const [k, x] of [['D', XD], ['H', XH], ['G', XG], ['P', XP]]) this.clip[k] = [-1, 1].map(s => mk({ clippingPlanes: [new THREE.Plane(V3(s, 0, 0), -s * x)] }));   // [still uncut side, cut side]
    this.build(matD);
    this.outs = [{ x: XO, z: -4.0, cap: 5, list: [], logs: true }, { x: XQ, z: ZQ + .3, cap: 30, list: [] }, { x: XS, z: ZS, cap: 30, list: [] }]; for (const o of this.outs) o.pile = new Pile(this.group, (k, sp) => this.geo(k, sp), mat, o.cap);
    this.setOwn(0); this.pose();
  }
  build(matD) {
    // every machine is its own part, so that it can be missing until it is bought. The last three parts only stand where the line ends early.
    this.parts = [0, 1, 2, 3, 4, 5, 6, 1, 3, 5].map((own, i) => { const g = new THREE.Group(); this.group.add(g); return { own, only: i > 6, g, A: new Geo(), B: new Geo(), col: [] }; }); const use = i => { this.cur = this.parts[i]; }; use(0);
    const R = rng(31), kit = G_ => ({
      box: (x, y, z, w, h, d, lay, s = 1.4, o = {}, r = [0, 0, 0]) => G_().add(new THREE.BoxGeometry(w, h, d), M4(x, y, z, ...r), lay, s, { vary: .1, R, ...o }),
      cyl: (x, y, z, r0, h, k, lay, s = 2, o = {}, r = [0, 0, 0], r1 = r0) => G_().add(new THREE.CylinderGeometry(r0, r1, h, k, 1), M4(x, y, z, ...r), lay, s, { grain: 'cyl', vary: .16, R, ...o }), get G() { return G_(); } });
    const w = kit(() => this.cur.A), g = kit(() => this.cur.B), X = [0, 0, PI / 2], Z = [PI / 2, 0, 0], solid = (x0, y0, z0, x1, y1, z1, kind = 'wood') => this.cur.col.push({ min: [x0, y0, z0], max: [x1, y1, z1], kind });
    const move = (f, m = this.mat, parent = this.cur.g) => { const G = new Geo(); f(kit(() => G)); const o = new THREE.Mesh(G.build(), m); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
    const spin = (o, ax, v) => { this.anim.push([o, ax, v]); return o; };                 // turns with the steam engine
    const rolls = [], roller = (x, y, z, r, l, v = 7) => rolls.push([x, y, z, r, l, v, this.cur]);
    const wheel = (x, y, z, r, d, v, m = this.red, spokes = 5) => { const o = move(k => { for (let i = 0; i < 16; i++) { const a = i / 16 * 2 * PI; k.box(Math.cos(a) * r * .93, Math.sin(a) * r * .93, 0, r * .16, r * .42, d, L.STEEL, 2, { tint: .9 }, [0, 0, a]); } for (let i = 0; i < spokes; i++) { const a = i / spokes * PI; k.box(0, 0, 0, r * 1.8, r * .11, d * .5, L.STEEL, 2, { tint: .8 }, [0, 0, a]); } k.cyl(0, 0, 0, r * .18, d * 1.5, 8, L.STEEL, 3, { tint: .6 }, Z); }, m); o.position.set(x, y, z); return spin(o, 'z', v); };
    const bed = (x0, x1, legs, wd = .62) => { for (const s of [-1, 1]) w.box((x0 + x1) / 2, LY - .36, LINE + s * wd / 2, x1 - x0, .14, .07, L.TIMBER, 1.4, { grain: 'x', tint: .95 }); for (let i = 0; i < legs; i++) { const x = lerp(x0 + .1, x1 - .1, i / Math.max(1, legs - 1)); for (const s of [-1, 1]) w.box(x, (LY - .4) / 2, LINE + s * wd / 2, .11, LY - .4, .11, L.TIMBER, 1.4, { grain: 'cyl', tint: .8 }); w.box(x, .2, LINE, .07, .09, wd, L.TIMBER, 1.4, { grain: 'z', tint: .75 }); } solid(x0, -.2, LINE - wd / 2 - .05, x1, LY - .28, LINE + wd / 2 + .05); };
    const floorPile = (x, z, r, h, lay, tint = 1) => { for (let i = 0; i < 11; i++) { const a = i / 11 * 2 * PI, b = (i + 1) / 11 * 2 * PI, q = t => r * (.86 + .14 * Math.sin(t * 3 + x)), p = [V3(x, h, z), V3(x + Math.sin(a) * q(a), -.02, z + Math.cos(a) * q(a)), V3(x + Math.sin(b) * q(b), -.02, z + Math.cos(b) * q(b))]; w.G.tri(p, lay, p.map(v => [v.x * 2.3 + v.z, v.z * 2.3]), .8, tint * (.9 + .2 * R())); } };

    // ---- 1. log deck: two sloping rails that feed logs sideways into a chain conveyor
    const z0 = -2.7, z1 = LINE + .42, y0 = 1.36, y1 = LY - .22, dl = Math.hypot(z0 - z1, y0 - y1), da = Math.atan2(y0 - y1, z0 - z1); this.deckY = z => lerp(y1, y0, (z - z1) / (z0 - z1));
    for (const s of [-.85, .85]) { w.box(XIN + s, (y0 + y1) / 2 - .08, (z0 + z1) / 2, .16, .16, dl, L.TIMBER, 1.3, { grain: 'z' }, [-da, 0, 0]); w.box(XIN + s, (y0 + y1) / 2 + .008, (z0 + z1) / 2, .05, .02, dl, L.STEEL, 2, { tint: .7 }, [-da, 0, 0]); for (const z of [z0 - .15, (z0 + z1) / 2, z1 + .15]) w.box(XIN + s, this.deckY(z) / 2 - .1, z, .15, this.deckY(z), .15, L.TIMBER, 1.3, { grain: 'cyl', tint: .85 }); w.box(XIN + s, y0 + .1, z0 + .02, .14, .4, .1, L.TIMBER, 1.3, { grain: 'cyl' }); }
    w.box(XIN, .35, z0 - .15, 1.7, .12, .1, L.TIMBER, 1.3, { grain: 'x', tint: .8 }); w.box(XIN, .35, z1 + .15, 1.7, .12, .1, L.TIMBER, 1.3, { grain: 'x', tint: .8 }); solid(XIN - 1.3, -.2, z1, XIN + 1.3, 1.3, z0 + .08);
    this.kick = [-.85, .85].map(s => { const o = move(k => { k.box(0, .16, 0, .09, .40, .08, L.STEEL, 2, { tint: .8 }); k.box(0, .33, -.05, .09, .07, .18, L.STEEL, 2, { tint: .7 }); k.cyl(0, 0, 0, .06, .2, 8, L.STEEL, 3, { tint: .5 }, X); }, this.red); o.position.set(XIN + s * .72, y1 - .10, z1 + .10); return o; });
    bed(XIN - 1.55, XD - .55, 5); for (const s of [-1, 1]) w.box((XIN - 1.5 + XD - .6) / 2, LY - .22, LINE + s * .30, XD - .6 - XIN + 1.5, .2, .035, L.STEEL, 1.6, { tint: .75 }, [s * .5, 0, 0]);
    this.chain = this.loop(XIN - 1.4, XD - .65, LY - .33, .06, 44, k => { k.box(0, 0, 0, .10, .025, .10, L.STEEL, 4, { tint: .6 }); }, LINE, .55); this.lugs = this.loop(XIN - 1.4, XD - .65, LY - .33, .08, 7, k => { k.box(0, .02, 0, .05, .08, .20, L.STEEL, 4, { tint: .9 }); }, LINE, .55, this.red);
    wheel(XIN - 1.4, LY - .33, LINE + .42, .19, .06, -4);

    use(1);
    // ---- 2. ring debarker: a drum of knives turning around the log
    for (const s of [-1, 1]) { g.box(XD + s * .30, .86, LINE - .60, .07, 1.62, .32, L.STEEL, 1.1); g.box(XD + s * .30, .86, LINE + .60, .07, 1.62, .32, L.STEEL, 1.1); g.box(XD + s * .30, 1.58, LINE, .07, .34, 1.52, L.STEEL, 1.1); g.box(XD + s * .30, .22, LINE, .07, .44, 1.52, L.STEEL, 1.1); }
    g.box(XD, 1.76, LINE, .72, .06, 1.58, L.STEEL, 1.1); g.box(XD, .04, LINE, .9, .10, 1.75, L.STEEL, 1.1, { tint: .7 }); g.box(XD, .86, LINE - .76, .66, 1.62, .05, L.STEEL, 1.1, { tint: .9 }); solid(XD - .4, -.2, LINE - .82, XD + .4, 1.8, LINE + .82);
    const ring = move(k => { for (let i = 0; i < 14; i++) { const a = i / 14 * 2 * PI; k.box(0, Math.cos(a) * .50, Math.sin(a) * .50, .42, .09, .25, L.STEEL, 2, { tint: i % 2 ? .95 : .6 }, [a, 0, 0]); } for (let i = 0; i < 7; i++) { const a = i / 7 * 2 * PI; k.box(0, Math.cos(a + .35) * .37, Math.sin(a + .35) * .37, .10, .26, .05, L.BLADE, 2, { tint: 1 }, [a + .9, 0, 0]); } }, this.red); ring.position.set(XD, LY, LINE); spin(ring, 'x', 5.5);
    this.press = [-1, 1].map(s => { const o = new THREE.Group(); o.position.set(XD + s * .62, LY + .72, LINE); this.cur.g.add(o); const a = move(k => { k.box(0, -.18, 0, .07, .42, .10, L.STEEL, 2, { tint: .8 }); }, this.green, o); const r = move(k => { k.cyl(0, 0, 0, .10, .34, 8, L.STEEL, 3, { tint: .8, vary: .5 }, Z); }, this.mat, o); r.position.y = -.38; spin(r, 'z', 6); g.box(XD + s * .48, LY + .76, LINE, .42, .08, .16, L.STEEL, 2); return o; });
    floorPile(XD, LINE + 1.25, .62, .30, L.BARK, 1.1); floorPile(XD - .3, LINE + 1.7, .45, .16, L.BARK, 1.2); w.box(XD, .5, LINE + 1.0, .6, .04, .52, L.STEEL, 2, { tint: .8 }, [.75, 0, 0]);

    // ---- 3. head saw: the log rides past a large circular blade on a carriage and is turned between cuts
    bed(XD + .45, -8.75, 2); for (let x = XD + .7; x < -8.8; x += .36) roller(x, LY - R0 - .085, LINE, .075, .50);
    // skid beside the line: debarked logs and beams roll off here and wait to be carried away
    { const a = LINE + .42, b = -3.55, l = b - a, t = Math.atan2(skidY(b) - skidY(a), l); for (const x of [XO - .65, XO + .65]) { w.box(x, (skidY(a) + skidY(b)) / 2 - .08, (a + b) / 2, .14, .15, l, L.TIMBER, 1.3, { grain: 'z' }, [-t, 0, 0]); w.box(x, (skidY(a) + skidY(b)) / 2 + .002, (a + b) / 2, .05, .02, l, L.STEEL, 2, { tint: .7 }, [-t, 0, 0]); for (const z of [a + .1, (a + b) / 2, b - .1]) w.box(x, skidY(z) / 2 - .1, z, .13, skidY(z), .13, L.TIMBER, 1.3, { grain: 'cyl', tint: .85 }); w.box(x, skidY(b) + .12, b + .03, .13, .42, .10, L.TIMBER, 1.3, { grain: 'cyl' }); } w.box(XO, .3, b - .1, 1.3, .11, .1, L.TIMBER, 1.3, { grain: 'x', tint: .8 }); solid(XO - 1.0, -.2, LINE + .5, XO + 1.0, .72, b + .1); }
    use(7); bed(-8.75, -7.45, 2); for (let x = -8.6; x < -7.6; x += .36) roller(x, LY - R0 - .085, LINE, .075, .50); w.box(-7.5, LY, LINE, .12, .5, .6, L.TIMBER, 1.3, { grain: 'z' }); use(2);
    for (const s of [-1, 1]) { w.box(-5.75, .30, LINE - .14 + s * .26, 6.1, .07, .06, L.STEEL, 1.4, { tint: .8 }); } for (let x = -8.6; x < -2.8; x += .72) w.box(x, .13, LINE - .14, .14, .26, .86, L.TIMBER, 1.4, { grain: 'z', tint: .8 }); solid(-8.75, -.2, LINE - .62, -2.7, .95, LINE + .5);
    this.car = new THREE.Group(); this.cur.g.add(this.car); move(k => { k.box(0, .50, -.18, 2.5, .12, .52, L.PLANKS, 1, { grain: 'x', tint: 1.05 }); for (const x of [-1.05, 1.05]) k.box(x, .50, -.18, .08, .15, .56, L.STEEL, 2, { tint: .6 }); for (const x of [-.8, .8]) { k.box(x, .65, -.10, .16, .17, .36, L.STEEL, 2, { tint: .85 }); k.box(x, .92, -.36, .13, .72, .10, L.STEEL, 2, { tint: .95 }); } }, this.mat, this.car);
    this.dogs = [-.8, .8].map(x => { const o = move(k => { k.box(0, 0, .07, .05, .05, .30, L.STEEL, 3, { tint: .9 }); k.box(0, -.06, .20, .04, .14, .03, L.BLADE, 3); }, this.red, this.car); o.position.set(x, 1.26, -.32); return o; });
    this.wheels = []; for (const x of [-.95, .95]) for (const z of [-.40, .12]) { const o = move(k => k.cyl(0, 0, 0, .11, .05, 10, L.STEEL, 3, { tint: .7, vary: .5 }, Z), this.mat, this.car); o.position.set(x, .42, z); this.wheels.push(o); } this.car.position.z = LINE;
    this.turner = move(k => { k.box(0, .22, 0, .10, .5, .07, L.STEEL, 2, { tint: .9 }); for (let i = 0; i < 4; i++) k.box(0, .08 + i * .11, .05, .08, .04, .06, L.BLADE, 3); }, this.red); this.turner.position.set(-7.35, .52, LINE + .30);
    const blade = move(k => disc(k.G, .60, 36, .009)); blade.position.set(XH, .60, BLADE_Z); spin(blade, 'z', -24); blade.castShadow = true;
    w.cyl(XH, .60, LINE + .74, .035, 1.0, 8, L.STEEL, 3, { tint: .7 }, Z); for (const z of [.48, 1.06]) { g.box(XH, .26, LINE + z, .34, .52, .16, L.STEEL, 1.5); w.box(XH, .59, LINE + z, .2, .15, .18, L.STEEL, 2, { tint: .5 }); } g.box(XH, 1.30, BLADE_Z + .10, .85, .06, .16, L.STEEL, 1.5); g.box(XH + .44, 1.06, BLADE_Z + .12, .06, .52, .14, L.STEEL, 1.5); solid(XH - .5, -.2, LINE + .15, XH + .5, 1.2, LINE + 1.2);
    // slab bin below the cut-off sides
    for (const x of [-4.6, -2.5]) for (const z of [.72, 1.45]) w.box(x, .4, LINE + z, .08, .8, .08, L.TIMBER, 1.4, { grain: 'cyl' }); for (const y of [.12, .5]) for (const z of [.72, 1.45]) w.box(-3.55, y, LINE + z, 2.2, .08, .05, L.TIMBER, 1.4, { grain: 'x', tint: .9 }); for (let i = 0; i < 9; i++) w.box(-3.55 + (R() - .5) * .2, .1 + Math.floor(i / 3) * .09, LINE + .88 + (i % 3) * .2, 2.4, .05, .19, i % 2 ? L.WOOD : L.BARK, 1.2, { grain: 'x' }, [(R() - .5) * .3, (R() - .5) * .06, 0]); solid(-4.7, -.2, LINE + .66, -2.4, .7, LINE + 1.5);
    floorPile(XH - .1, LINE - 1.05, .7, .34, L.WOOD, 1.15); 

    // ---- 4. gang saw: a frame of upright blades that goes up and down and cuts the squared log into boards
    use(3); floorPile(XG, LINE + 1.0, .6, .26, L.WOOD, 1.15);
    const stand = (x, z) => { for (const s of [-.85, .85]) { w.box(x + s, .44, z, .12, .10, .86, L.TIMBER, 1.3, { grain: 'z' }); for (const q of [-.34, .34]) w.box(x + s, .20, z + q, .11, .42, .11, L.TIMBER, 1.3, { grain: 'cyl', tint: .85 }); } w.box(x, .16, z, 1.7, .10, .08, L.TIMBER, 1.3, { grain: 'x', tint: .8 }); solid(x - 1.25, -.2, z - .42, x + 1.25, .6, z + .42); }; stand(XQ, ZQ);
    bed(-2.62, XG - .42, 2); for (let x = -2.45; x < XG - .5; x += .34) roller(x, LY - HALF - .085, LINE, .075, .46); bed(XG + .42, 2.05, 4); for (let x = XG + .6; x < 2.0; x += .40) roller(x, LY - HALF - .085, LINE, .075, .46);
    for (const s of [-1, 1]) { g.box(XG, 1.18, LINE + s * .47, .52, 2.36, .13, L.STEEL, 1.1); for (const x of [-.18, .18]) w.box(XG + x, 1.2, LINE + s * .385, .05, 1.9, .05, L.STEEL, 2, { tint: 1 }); } g.box(XG, 2.36, LINE, .62, .16, 1.18, L.STEEL, 1.1); g.box(XG, .06, LINE, .9, .14, 1.4, L.STEEL, 1.1, { tint: .75 }); solid(XG - .4, -.2, LINE - .62, XG + .4, 2.4, LINE + .62);
    this.sash = move(k => { for (const y of [-.50, .50]) k.box(0, y, 0, .30, .11, .70, L.STEEL, 2, { tint: .9 }); for (const s of [-1, 1]) k.box(0, 0, s * .33, .22, 1.0, .06, L.STEEL, 2, { tint: .85 }); }, this.red); move(k => { for (let i = 0; i <= N; i++) { const z = (i - N / 2) * PITCH; k.box(0, 0, z, .11, .92, .007, L.BLADE, 2, { tint: .9 }); for (let j = 0; j < 9; j++) k.box(-.062, -.36 + j * .09, z, .03, .035, .006, L.BLADE, 2, { tint: 1.1 }, [0, 0, .7]); } }, this.mat, this.sash);
    this.crank = [-1, 1].map(s => { const o = wheel(XG, 2.72, LINE + s * .62, .36, .08, 0, this.red, 4); w.box(XG, 2.56, LINE + s * .48, .2, .34, .14, L.STEEL, 2, { tint: .6 }); return o; }); w.cyl(XG, 2.72, LINE, .04, 1.7, 8, L.STEEL, 3, { tint: .7 }, Z); this.rods = [-1, 1].map(s => { const o = move(k => { k.box(0, 0, 0, .06, 1, .035, L.STEEL, 2, { tint: 1 }); }); o.position.z = LINE + s * .70; return o; });

    // ---- 5. trim saw: tips the boards flat, then two swinging blades square the ends
    use(8); bed(2.05, 4.62, 3, .62); for (let x = 2.3; x < 4.5; x += .4) roller(x, LY - HALF - .085, LINE, .075, .46);
    use(4); floorPile(XT - 1.2, LINE - .75, .3, .12, L.WOOD, 1.1); bed(2.05, 4.62, 3, .74); this.tip = move(k => { for (const x of [-.75, 0, .75]) { k.box(x, -HALF - .045, .02, .09, .05, .56, L.STEEL, 2, { tint: .9 }); k.box(x, 0, -HALF - .06, .09, .38, .05, L.STEEL, 2, { tint: .9 }); } }, this.red); this.tip.position.set(XT, LY, LINE);
    for (const x of [-1, 1]) { const q = XT + x * 1.62; g.box(q, 1.0, LINE - .56, .14, 2.0, .16, L.STEEL, 1.3); g.box(q, 1.98, LINE - .20, .13, .13, .86, L.STEEL, 1.3); solid(q - .1, -.2, LINE - .66, q + .1, 2, LINE - .46); } g.box(XT, 1.98, LINE - .02, 3.3, .11, .11, L.STEEL, 1.3); g.box(XT, 1.98, LINE - .5, 3.3, .11, .11, L.STEEL, 1.3);
    this.trims = [-1, 1].map(s => { const o = new THREE.Group(); o.position.set(XT + s * (LEN / 2 - .10), 1.94, LINE); this.cur.g.add(o); move(k => { k.box(s * .09, -.28, -.01, .05, .62, .09, L.STEEL, 2); k.box(s * .19, -.56, 0, .22, .16, .20, L.STEEL, 2, { tint: .75 }); }, this.green, o); const h = new THREE.Group(); h.position.y = -.56; h.rotation.y = PI / 2; o.add(h); spin(move(k => disc(k.G, .27, 24, .006), this.mat, h), 'z', 26); return o; });

    use(5);
    // ---- 6. planer: rollers pull each board under a spinning cutter head, shavings go up the hood
    bed(4.7, XP - .45, 2); for (let x = 4.85; x < XP - .5; x += .36) roller(x, LY + .055, LINE, .06, .44); g.box(XP, .42, LINE, .9, .84, .95, L.STEEL, 1.1); for (const s of [-1, 1]) g.box(XP, 1.18, LINE + s * .42, .9, .72, .11, L.STEEL, 1.1); g.box(XP, 1.52, LINE, .9, .08, .95, L.STEEL, 1.1, { tint: .85 }); solid(XP - .5, -.2, LINE - .5, XP + .5, 1.6, LINE + .5);
    for (const x of [-.32, .32]) roller(XP + x, LY + .30, LINE, .08, .62, 9); roller(XP, LY + .33, LINE, .12, .62, 30); w.box(XP - .47, 1.33, LINE, .04, .22, .7, L.STEEL, 2, { tint: .7 }); w.box(XP + .47, 1.33, LINE, .04, .22, .7, L.STEEL, 2, { tint: .7 });
    g.cyl(XP, 1.72, LINE, .20, .36, 9, L.STEEL, 1.4, {}, [0, 0, 0], .30); w.cyl(XP, 2.3, LINE, .13, .95, 9, L.STEEL, 1.4, { tint: .8 }); w.cyl(XP, 2.72, LINE - 1.9, .13, 3.9, 9, L.STEEL, 1.4, { tint: .8 }, Z); w.cyl(XP, 2.1, LINE - 3.8, .13, 1.3, 9, L.STEEL, 1.4, { tint: .8 }); floorPile(XP, LINE - 3.75, .62, 1.0, L.WOOD, 1.25);
    bed(XP + .5, 9.95, 4); for (let x = XP + .7; x < 9.9; x += .36) roller(x, LY + .06, LINE, .06, .44);

    use(9); stand(XS, ZS);
    for (const x of [-.8, .8]) w.box(XS + x, .80, (LINE + ZS) / 2 - .02, .07, .05, 1.35, L.STEEL, 2, { tint: .8 }, [.42, 0, 0]);
    use(6);
    // ---- 7. stacker: a travelling lifter that carries finished boards to the stack
    for (const x of [XS - 1.55, XS + 1.55]) { for (const z of [LINE - .55, ZS + 1.02]) { g.box(x, 1.25, z, .12, 2.5, .12, L.STEEL, 1.3); solid(x - .1, -.2, z - .1, x + .1, 2.5, z + .1); } g.box(x, 2.5, (LINE + ZS) / 2 + .23, .12, .12, ZS - LINE + 1.7, L.STEEL, 1.3); } 
    this.trolley = move(k => { k.box(0, 2.62, 0, 3.3, .10, .30, L.STEEL, 1.4, { tint: .95 }); for (const x of [-1.55, 1.55]) for (const z of [-.12, .12]) k.cyl(x, 2.57, z, .06, .16, 8, L.STEEL, 3, { tint: .5 }, X); }, this.red); this.lift = move(k => { k.box(0, .10, 0, 2.0, .07, .09, L.STEEL, 2, { tint: .9 }); for (const x of [-.8, .8]) { k.box(x, .06, 0, .08, .06, .34, L.STEEL, 2, { tint: .8 }); for (const s of [-1, 1]) k.box(x, .0, s * .19, .08, .15, .025, L.STEEL, 2, { tint: .7 }); } }, this.red); this.mast = move(k => k.box(0, .5, 0, .06, 1, .06, L.STEEL, 2, { tint: .9 }));
    g.box(XS + 1.55, 1.62, ZS + 1.13, .2, .3, .1, L.STEEL, 2, { tint: .6 }); this.light = new THREE.Mesh(new THREE.SphereGeometry(.07, 10, 8), new THREE.MeshBasicMaterial({ color: 0x33ff55 })); this.light.position.set(XS + 1.55, 1.68, ZS + 1.19); this.cur.g.add(this.light);

    use(0);
    // ---- steam engine: boiler, chimney, cylinder, flywheel and the belt to the shaft under the roof
    const ez0 = -9.75, bx = -4.4; for (const x of [bx - .8, bx + .8]) w.box(x, .22, ez0, .3, .45, .9, L.ROCK, 1); w.cyl(bx, .98, ez0, .58, 2.5, 14, L.STEEL, 1, { tint: .42 }, X); for (const x of [-1.2, -.4, .4, 1.2]) w.cyl(bx + x, .98, ez0, .60, .06, 14, L.STEEL, 2, { tint: .8 }, X); w.cyl(bx + 1.28, .80, ez0, .24, .06, 10, L.STEEL, 2, { tint: .6 }, X); w.box(bx + 1.32, .80, ez0 + .1, .03, .06, .3, L.STEEL, 2, { tint: 1 }); w.cyl(bx - .9, 3.4, ez0, .17, 4.0, 10, L.STEEL, 1.4, { tint: .38 }); w.cyl(bx - .9, 5.42, ez0, .24, .16, 10, L.STEEL, 1.4, { tint: .5 }); w.cyl(bx + .3, 1.66, ez0, .2, .3, 10, L.STEEL, 2, { tint: .9 }); solid(bx - 1.35, -.2, ez0 - .6, bx + 1.4, 1.6, ez0 + .6, 'wood');
    this.fire = new THREE.Mesh(new THREE.CircleGeometry(.17, 10), new THREE.MeshBasicMaterial({ color: 0xff8a2a })); this.fire.rotation.y = PI / 2; this.fire.position.set(bx + 1.318, .80, ez0); this.cur.g.add(this.fire); this.chimney = V3(bx - .9, 5.6, ez0);
    const ex = -1.5, fx = .9, ey = .92; this.E = { ex, fx, ey, z: ez0 }; g.box((ex + fx) / 2 - .1, .24, ez0, 3.5, .48, .52, L.STEEL, 1.1); g.cyl(ex, ey, ez0, .23, .8, 12, L.STEEL, 1.5, {}, X); for (const s of [-1, 1]) w.cyl(ex + s * .41, ey, ez0, .27, .06, 12, L.STEEL, 2, { tint: .8 }, X); w.box(ex, .56, ez0, .5, .3, .4, L.STEEL, 2, { tint: .55 }); g.box(ex, ey + .28, ez0, .5, .16, .22, L.STEEL, 2); w.cyl((bx + .3 + ex) / 2, 1.92, ez0, .045, ex - bx - .3, 7, L.STEEL, 3, { tint: .8 }, X); w.cyl(ex, 1.55, ez0, .045, .75, 7, L.STEEL, 3, { tint: .8 }); w.box(-.35, ey - .13, ez0, .9, .05, .2, L.STEEL, 2, { tint: .9 }); for (const s of [-1, 1]) w.box(fx, .66, ez0 + s * .2, .24, .6, .1, L.STEEL, 2, { tint: .6 }); w.cyl(fx, ey, ez0 + .45, .05, 1.15, 8, L.STEEL, 3, { tint: .8 }, Z);
    this.fly = wheel(fx, ey, ez0 + .62, .78, .14, 0, this.red, 6); this.disk = move(k => { k.cyl(0, 0, 0, .27, .05, 14, L.STEEL, 2, { tint: .8 }, Z); k.cyl(.2, 0, -.06, .035, .1, 7, L.STEEL, 3, { tint: 1 }, Z); k.box(-.14, 0, 0, .2, .3, .06, L.STEEL, 2, { tint: .5 }); }); this.disk.position.set(fx, ey, ez0 - .12); this.piston = move(k => { k.cyl(-.38, 0, 0, .03, .85, 8, L.STEEL, 3, { tint: 1.1 }, X); k.box(.05, 0, 0, .14, .16, .16, L.STEEL, 2, { tint: .85 }); }); this.piston.position.set(0, ey, ez0 - .10); this.con = move(k => k.box(.5, 0, 0, 1, .07, .04, L.STEEL, 2, { tint: 1 })); solid(-2.05, -.2, ez0 - .4, 1.75, 1.2, ez0 + .75);
    this.gov = move(k => { k.cyl(0, .16, 0, .02, .36, 6, L.STEEL, 3); for (const s of [-1, 1]) { k.box(s * .09, .22, 0, .20, .02, .02, L.STEEL, 3, {}, [0, 0, -s * .7]); k.G.add(new THREE.IcosahedronGeometry(.05, 1), M4(s * .16, .14, 0), L.STEEL, 3, { tint: 1.1, R }); } }, this.red); this.gov.position.set(ex + .1, ey + .36, ez0); spin(this.gov, 'y', 9);
    // line shaft under the roof with a pulley above each machine
    const sy = 3.05, sz = -8.55; this.shaft = { y: sy, z: sz }; const sh = move(k => { k.cyl(0, 0, 0, .04, 17.6, 6, L.STEEL, 3, { tint: .8, vary: .6 }, X); }); sh.position.set(-2.3, sy, sz); spin(sh, 'x', 8); for (const x of [-9, -3.4, 2.2]) { w.box(x, sy + .28, sz, .08, .5, .1, L.TIMBER, 1.4, { grain: 'cyl' }); w.box(x, sy, sz, .12, .14, .16, L.STEEL, 2, { tint: .5 }); }
    const pul = (x, y, z, r, v) => { const o = move(k => { k.cyl(0, 0, 0, r, .15, 12, L.STEEL, 2, { tint: .85, vary: .6 }, X); }, this.red); o.position.set(x, y, z); return spin(o, 'x', v); };
    this.belts = [];  const belt = (x, r, y2, z2, r2) => { pul(x, sy, sz, r, 8); pul(x, y2, z2, r2, 8 * r / r2); this.belts.push(this.belt(x, sy, sz, r, y2, z2, r2)); };
    use(1); belt(XD, .26, 1.98, LINE - .35, .18); w.box(XD, 1.86, LINE - .35, .3, .16, .1, L.STEEL, 2, { tint: .5 }); use(2); belt(XH - .1, .30, .60, LINE - 1.0, .16); w.box(XH - .1, .28, LINE - 1.0, .1, .56, .1, L.STEEL, 2, { tint: .5 }); use(3); belt(XG + .62, .22, 2.72, LINE - .85, .26); w.cyl(XG + .3, 2.72, LINE - .85, .035, .7, 7, L.STEEL, 3, {}, X); use(5); belt(XP - .22, .28, 1.25, LINE - .62, .13);
    use(0); const px = fx, o = pul(px, sy, sz, .3, 8); { const q = this.belt(px, sy, sz, .3, ey, ez0 + .62, .3, 34); this.belts.push(q); }
    { const G = new Geo(), k = kit(() => G); k.cyl(0, 0, 0, 1, 1, 8, L.STEEL, 1, { tint: .8, vary: .5 }); k.cyl(0, 0, 0, .4, 1.25, 6, L.STEEL, 1, { tint: .5 }); const i = new THREE.InstancedMesh(G.build(), this.mat, rolls.length); i.receiveShadow = true; i.frustumCulled = false; this.group.add(i); this.rolls = { i, list: rolls }; }
    // start lever
    const s = SPOT.lever; w.box(s.x, .5, s.z - .55, .16, 1.0, .16, L.TIMBER, 1.4, { grain: 'cyl' }); g.box(s.x, 1.05, s.z - .55, .26, .22, .2, L.STEEL, 2); this.lever = move(k => { k.box(0, .19, 0, .035, .42, .035, L.STEEL, 3, { tint: .9 }); k.G.add(new THREE.IcosahedronGeometry(.05, 1), M4(0, .42, 0), L.STEEL, 3, { tint: 1.1, R }); }, this.red); this.lever.position.set(s.x + .16, 1.05, s.z - .55); { const l = new THREE.Mesh(this.light.geometry, this.light.material); l.position.set(s.x, 1.22, s.z - .55); this.group.add(l); } solid(s.x - .12, -.2, s.z - .66, s.x + .12, 1.1, s.z - .44);
    for (const p of this.parts) for (const [G, m] of [[p.A, matD], [p.B, this.green]]) { if (!G.p.length) continue; for (let i = 1; i < G.d.length; i += 3) G.d[i] = Math.min(G.d[i], .78); const o = new THREE.Mesh(G.build(), m); o.castShadow = o.receiveShadow = true; p.g.add(o); }
  }
  geo(k, sp) { const S = this.SP[sp]; return [S.bark, S.sec[0], S.sec[4], S.raw, S.rough, S.smooth][k]; }
  // show the machines that are owned: the first n of them
  setOwn(n) {
    const less = n < this.own; if (less) { for (const i of this.items) this.group.remove(i.g); this.items = []; for (const o of this.outs) o.list = []; } this.own = n; this.make = Math.max(1, Math.min(n > 5 ? 5 : n || 1, less ? n : 5));
    const C = this.solids; for (const p of this.parts) { p.on = p.only ? n === p.own : n >= p.own; p.g.visible = p.on; if (C) for (const c of p.col) { const i = C.indexOf(c); if (p.on && i < 0) C.push(c); if (!p.on && i >= 0) C.splice(i, 1); } }
    if (this.yard) { if (n >= ALL && !this.pal && !this.next) { this.newPallet(this.yard.pallet(this.outs[2].list)); this.outs[2].list = []; } if (n < ALL) for (const p of [this.pal, this.next && this.next.p]) if (p) this.yard.discard(p), this.pal = this.next = null; }
    this.drawOuts(); this.pose(); this.ev.dirty();
  }
  get last() { return Math.min(this.own, this.make, 5); }        // where the line ends right now
  // where the i-th piece lies on a skid or stand
  outAt(o, i) { if (o.logs) { const q = o.list[i]; return V3(XO, skidY(q.z) + (q[0] === BEAM ? HALF : R0) + .012, q.z); } return V3(o.x + ((i * 7) % 5 - 2) * .01, .52 + Math.floor(i / 2) * .057, (o.x === XQ ? ZQ : ZS) + (i % 2 - .5) * .36); }
  drawOuts() { for (const o of this.outs) o.pile.set(o.list, (i, q) => { const p = this.outAt(o, i); return M4(p.x, p.y, p.z, o.logs && q[0] === PEELED ? (q.z - LINE) / R0 : 0, 0, 0); }); }
  take(o) { const q = o.logs ? o.list.shift() : o.list.pop(); this.drawOuts(); this.ev.dirty(); return [q[0], q[1]]; }
  rollOut(dt) { const o = this.outs[0]; let any = false, stop = ROLL_END; for (const q of o.list) { if (q.z < stop - 1e-4) { q.v = Math.min(1.3, (q.v || 0) + 1.2 * dt); q.z = Math.min(stop, q.z + q.v * dt); any = true; if (q.z >= stop - 1e-4 && q.v > .5) this.ev.play('thunk', XO); } else q.v = 0; stop = q.z - .53; } if (any) this.drawOuts(); return any; }

  // links running around two sprockets at x0 and x1
  loop(x0, x1, y, r, n, f, z, speed, m = this.mat) { const G = new Geo(), R = rng(3); f({ box: (x, y, z, w, h, d, lay, s, o = {}, q = [0, 0, 0]) => G.add(new THREE.BoxGeometry(w, h, d), M4(x, y, z, ...q), lay, s, { R, ...o }) }); const i = new THREE.InstancedMesh(G.build(), m, n); i.frustumCulled = false; i.receiveShadow = true; this.cur.g.add(i); return { i, n, x0, x1, y, r, z, speed, len: 2 * (x1 - x0) + 2 * PI * r }; }
  runLoop(c, d) { const w = c.x1 - c.x0; for (let k = 0; k < c.n; k++) { let s = (d + k * c.len / c.n) % c.len, x, y, a; if (s < w) { x = c.x0 + s; y = c.y + c.r; a = 0; } else if ((s -= w) < PI * c.r) { a = -s / c.r; x = c.x1 - Math.sin(a) * c.r; y = c.y + Math.cos(a) * c.r; } else if ((s -= PI * c.r) < w) { x = c.x1 - s; y = c.y - c.r; a = PI; } else { a = PI - (s - w) / c.r; x = c.x0 - Math.sin(a) * c.r; y = c.y + Math.cos(a) * c.r; } c.i.setMatrixAt(k, M4(x, y, c.z, 0, 0, a)); } c.i.instanceMatrix.needsUpdate = true; }
  // a leather belt around two pulleys on x axes
  belt(x, y1, z1, r1, y2, z2, r2, n = 26) {
    const dy = y2 - y1, dz = z2 - z1, D = Math.hypot(dy, dz), a = Math.atan2(dz, dy), b = Math.acos((r1 - r2) / D), P = [], arc = (cy, cz, r, f, t) => { for (let i = 0; i <= 7; i++) { const q = lerp(f, t, i / 7); P.push([cy + Math.cos(q) * r, cz + Math.sin(q) * r]); } }; arc(y1, z1, r1 + .01, a + b, a + 2 * PI - b); arc(y2, z2, r2 + .01, a - b, a + b); P.push(P[0]);
    const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const len = S[S.length - 1], G = new Geo(), g2 = new Geo(), R = rng(9);
    for (let i = 1; i < P.length; i++) { const p = P[i - 1], q = P[i], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], l = S[i] - S[i - 1]; if (l > 1e-4) G.add(new THREE.BoxGeometry(.09, l + .01, .010), M4(x, m[0], m[1], Math.atan2(q[1] - p[1], q[0] - p[0]), 0, 0), L.LEATHER, 3, { tint: .75, R }); } for (const k of 'pnud') for (const v of G[k]) this.cur.A[k].push(v);
    g2.add(new THREE.BoxGeometry(.096, .05, .018), M4(0, 0, 0), L.LEATHER, 3, { tint: 1.5, R }); const i = new THREE.InstancedMesh(g2.build(), this.mat, n); i.frustumCulled = false; this.cur.g.add(i); return { i, n, x, P, S, len, part: this.cur };
  }
  runBelt(c, d) { let j = 1; for (let k = 0; k < c.n; k++) { const s = ((d % c.len) + c.len + k * c.len / c.n) % c.len; if (s < c.S[j - 1]) j = 1; while (c.S[j] < s && j < c.S.length - 1) j++; const p = c.P[j - 1], q = c.P[j], t = (s - c.S[j - 1]) / Math.max(1e-6, c.S[j] - c.S[j - 1]); c.i.setMatrixAt(k, M4(c.x, lerp(p[0], q[0], t), lerp(p[1], q[1], t), Math.atan2(q[1] - p[1], q[0] - p[0]), 0, 0)); } c.i.instanceMatrix.needsUpdate = true; }
  slot(i) { return this.own > 5 ? palletSlot(i).add(V3(XS, 0, ZS)) : this.outAt(this.outs[2], i); }

  // ---- logs on the line
  item(sp = 0) { const S = this.SP[sp], g = new THREE.Group(), m = (geo, mt = this.mat) => { const o = new THREE.Mesh(geo, mt); o.castShadow = o.receiveShadow = true; o.visible = false; g.add(o); return o; }; this.group.add(g); return { S, sp, last: 0, s: 0, t: 0, z: null, roll: 0, fx: {}, g, bark: m(S.bark), old: m(S.sec[0]), now: m(S.sec[0]), slab: m(S.slab[0]), pack: m(S.pack), ends: S.ends.map(e => m(e)), rough: [...Array(N)].map(() => m(S.rough)), smooth: [...Array(N)].map(() => m(S.smooth)) }; }
  queued() { return this.items.filter(i => i.s === 0).length; }
  // the top of the deck is free once the last log has rolled out of the way
  topClear() { return !this.items.some(i => i.s === 0 && i.z > -2.95 - GAP); }
  load(sp = 0) { if (!this.own || this.queued() >= 4 || !this.topClear()) return false; const it = this.item(sp); it.z = -2.95; it.roll = 0; this.items.push(it); this.pose(); this.ev.play('split'); this.ev.dirty(); return true; }
  setOn(v) { this.on = v; this.ev.play(v ? 'steam' : 'click'); }
  save() { return { on: this.on, items: this.items.map(i => [i.s, i.s === 5 ? i.done || 0 : 0, i.sp, i.last]), own: this.own, make: this.make, outs: this.outs.map(o => pack(o.list)) }; }
  restore(q) { if (!q) return; if (this.own && q.make >= 1 && q.make <= Math.min(5, this.own)) this.make = q.make;
    (q.outs || []).forEach((s, i) => { const o = this.outs[i]; if (o) o.list = unpack(s).slice(0, o.cap); }); this.outs[0].list.forEach((q, i) => q.z = ROLL_END - i * .53); if (this.own !== 5) this.outs[2].list = []; this.drawOuts(); if (!this.own) return;
    this.on = !!q.on; this.pow = this.on ? 1 : 0; for (const [s, d, sp, last] of (q.items || []).slice(0, 9)) if (s === OUT ? last >= 1 && last < 5 : STAGES[s] && s <= this.own) { const it = this.item(SPECIES[sp] ? sp : 0); it.last = s ? Math.max(s === OUT ? 1 : s, Math.min(last || 5, this.own, 5)) : 0; it.s = s; it.z = -2.95; if (s === 5) { it.done = d; it.t = d * SLIDE; } this.items.push(it); } this.settle(); this.pose(); }
  get full() { return this.own >= ALL && (this.make === PLANK || this.items.some(i => i.last === PLANK)) && (!this.pal || this.pal.n >= PALLET.size); }
  get boards() { return this.pal ? this.pal.n : 0; }
  // a fresh pallet is lowered into place under the stacker
  newPallet(p) { this.pal = null; this.next = { p, t: 0 }; p.g.position.set(XS, 1.1, ZS); }
  setPallet(p) { this.next = null; this.pal = p; this.yard.put(p, XS, ZS, 0); }
  settle() { let k = 0; for (const i of this.items) if (i.s === 0) i.z = this.waitZ(k++); }
  waitZ(k) { return LINE + .78 + k * .56; }
  // logs roll down the sloping deck by their own weight, with the engine on or off, and stop against the log ahead
  rollDown(dt, near) {
    let k = 0, ahead = -1e9, moved = false;
    for (const it of this.items) {
      if (it.s !== 0) continue;
      const stop = Math.max(this.waitZ(k++), ahead + GAP), left = it.z - stop;
      if (left > 0) {
        it.v = Math.min(1.5, (it.v || 0) + 1.8 * dt); const dz = Math.min(left, it.v * dt);
        it.z -= dz; it.roll -= dz / R0; moved = true;
        if (left - dz < 1e-4 && it.z <= this.waitZ(k - 1) + 1e-4) { if (near && it.v > .4) this.ev.play('thunk', XIN); it.v = 0; }
      } else it.v = 0;
      ahead = it.z;
    }
    return moved;
  }
  clear() { for (const i of this.items) this.group.remove(i.g); this.items = []; for (const o of this.outs) o.list = []; this.drawOuts(); this.pose(); this.ev.dirty(); }


  update(dt, speed, P) {
    const run = this.on && this.own > 0 && !this.full, flash = this.full ? this.pal : this.on && this.blocked; if (this.next) { const q = this.next; q.t += dt; q.p.g.position.y = 1.1 * (1 - ez(q.t / .9)); if (q.t > .95) this.setPallet(q.p); this.ev.dirty(); } this.light.material.color.setHex(flash ? (this.t % .8 < .4 ? 0xff2a1a : 0x551008) : run ? 0x33ff55 : 0x806a20); this.pow += ((run ? 1 : 0) - this.pow) * Math.min(1, dt * (run ? .9 : this.on ? 2.5 : .6)); if (this.pow < .002) this.pow = 0; const d = this.on && this.full ? 0 : dt * this.pow * speed, dist = Math.hypot(Math.max(0, Math.abs(P.x + 2) - 11), P.z + 6.7), nearBy = dist < 32; this.cutting = 0; this.t += dt;
    const rolled = this.rollOut(dt), rolling = this.rollDown(dt, nearBy) || rolled;
    if (d > 0) {
      this.ang += d; if (!this.items.some(i => i.hold)) this.feed = (this.feed || 0) + d; let k = 0, blocked = false; const busy = new Set(this.items.map(i => i.s)), leaving = (a, b) => this.items.some(i => i.s === OUT && i.last >= a && i.last <= b);
      for (const it of this.items) {
        if (it.s === 0) { const first = k === 0; k++; if (first && Math.abs(this.waitZ(0) - it.z) < .01 && !busy.has(1)) { it.last = this.last; it.s = 1; it.t = 0; busy.add(1); this.ev.play('wood'); k--; } continue; }
        const end = it.s === OUT ? LEAVE[it.last] : DUR[STAGES[it.s]], was = it.t; it.t = Math.min(end, it.t + d); if (it.s === 1) { const stop = .9 + (HOLD - XIN) / (-8.95 - XIN) * 6.3; it.hold = false; if (was <= stop && it.t > stop && (busy.has(2) || leaving(1, 2))) { it.t = stop; it.hold = true; } } if (it.t !== was) this.events(it, was, nearBy);
        if (it.t >= end) {
          if (it.s === OUT) { it.end = true; busy.delete(OUT); const o = this.outs[it.last > 2 ? 1 : 0]; if (o.logs) { const q = [it.last, it.sp]; q.z = LINE + .5; o.list.push(q); } else for (let i = 0; i < N; i++) o.list.push([it.last, it.sp]); this.drawOuts(); this.ev.made(it.last, it.sp); continue; }
          if (it.s === 5) it.end = true;
          else if (it.s === it.last) { const o = this.outs[it.s > 2 ? 1 : 0], room = o.cap - o.list.length >= (it.s > 2 ? N : 1); if (!room) blocked = true; if (room && !busy.has(OUT) && !(it.s === 3 && (busy.has(4) || busy.has(5)))) { busy.delete(it.s); it.s = OUT; it.t = 0; it.fx = {}; busy.add(OUT); } }
          else if (it.s === 4 && this.own === 5 && this.outs[2].list.length > this.outs[2].cap - N) blocked = true;
          else if (!busy.has(it.s + 1) && !(it.s === 1 && leaving(2, 2)) && !(it.s === 3 && leaving(3, 4))) { busy.delete(it.s); it.s++; it.t = 0; it.fx = {}; busy.add(it.s); } }
      }
      if (blocked && !this.blocked) this.ev.blocked(); this.blocked = blocked; for (const i of this.items) if (i.end) this.group.remove(i.g); this.items = this.items.filter(i => !i.end);
    }
    const flying = this.pow > .05; if (nearBy && flying) { this.puffT = (this.puffT || 0) - dt * this.pow * speed; if (this.puffT <= 0) { this.puffT = .34; this.ev.smoke(this.chimney); } }
    if (nearBy && (d > 0 || rolling || this.active)) this.pose(); this.active = d > 0 || rolling; return nearBy && this.active;
  }
  once(it, key, f) { if (!it.fx[key]) { it.fx[key] = 1; f(); } }
  events(it, was, near) {
    const t = it.t, e = this.ev, sp = (r) => near && Math.random() < r, now = f => { this.cutting = Math.max(this.cutting, f); };
    if (it.s === 1) { const x = this.at(it).x; if (x + LEN / 2 > XD && t < DUR.debark) { now(.5); if (sp(.75)) e.chips([XD, LY - .05, LINE + .45], [0, -.1, 1], L.BARK, 2, .8); if (sp(.12)) e.dust([XD, LY - .1, LINE + .6], [0, 0, 1], 1, .9); } if (was < .55 && t >= .55) e.play('thunk', XIN); }
    if (it.s === 2) { const q = this.sawPass(t); if (q.cut > 0 && q.cut < 1 && q.x + LEN / 2 > XH - .3 && q.x - LEN / 2 < XH + .2) { now(1); if (sp(.9)) e.chips([XH - .15, LY - .28, BLADE_Z], [-.6, -.3, -.5], L.WOOD, 2, .7); if (sp(.3)) e.dust([XH, LY - .3, LINE - .2], [-.3, 0, -1], 1, 1.1); } if (q.k !== (it.k ?? -1)) { it.k = q.k; if (q.k > 0) e.play('wood'); } if (q.drop > .55) this.once(it, 'd' + q.k, () => e.play('thunk')); }
    if (it.s === 3) { const x = this.at(it).x; if (x + LEN / 2 > XG && x - LEN / 2 < XG) { now(.75); if (sp(.7)) e.chips([XG, LY - .2, LINE + (Math.random() - .5) * .3], [.1, -.6, .9], L.WOOD, 2, .6); if (sp(.2)) e.dust([XG, LY - .25, LINE + .4], [0, 0, 1], 1, 1); } }
    if (it.s === 4) { if (t > 2.3 && t < 3.0) { now(.8); if (sp(.8)) for (const s of [-1, 1]) e.chips([XT + s * 1.2, LY, LINE + .1], [s * .3, .2, 1], L.WOOD, 1, .6); } if (t > 3.3) this.once(it, 'ends', () => e.play('thunk')); if (t > 1.9) this.once(it, 'tip', () => e.play('wood')); }
    if (it.s === OUT) { if (it.last < 3) { if (t > LEAVE[it.last] - .5) this.once(it, 'off', () => e.play('wood')); } else for (let i = 0; i < N; i++) if (this.hop(it, i) >= 1) this.once(it, 'h' + i, () => e.play('plank')); }
    if (it.s === 5) { for (let i = 0; i < N; i++) { const a = t - i * SLIDE, x = lerp(XT, XS, cl(a / (SLIDE - .1))); if (a > 0 && a < SLIDE - .1 && x + 1.2 > XP && x - 1.2 < XP) { now(.6); if (sp(.5)) e.chips([XP + .1, 1.62 - 0, LINE + .3], [.2, .5, .9], L.WOOD, 1, .5); if (sp(.3)) e.chips([XP, 1.45, LINE - 3.75], [0, -1, 0], L.WOOD, 1, .6); } if (a - SLIDE > 1.55 && i >= (it.done || 0)) { it.done = i + 1; if (this.own > 5) this.yard.add(this.pal, [PLANK, it.sp]); else { this.outs[2].list.push([PLANK, it.sp]); this.drawOuts(); } e.play('plank'); e.board(); } } }
  }
  // boards on their way from the line to the stand: how far board i has come, 0 to 1
  hop(it, i) { return cl((it.t - (it.last === 3 ? 1.75 : .3) - i * .24) / .85); }
  sawPass(t) {     // which cut, how far along, and where the carriage is
    const A = -7.4, B = -3.75; if (t < 1.2) return { k: 0, x: lerp(-8.95, A, ez(t / 1.2)), cut: 0, turn: 0, drop: 0, load: 1 - t / 1.2 }; t -= 1.2; const k = Math.min(3, Math.floor(t / PASS)), u = t - k * PASS;
    return { k, x: u < 1.75 ? lerp(A, B, u / 1.75) : k === 3 ? B : lerp(B, A, ez((u - 1.75) / .65)), cut: u / 1.75, turn: k === 3 ? 0 : ez((u - 2.4) / .5), drop: cl((u - 1.7) / .8), load: 0 };
  }
  at(it) {
    const t = it.t; switch (it.s) {
      case 0: return V3(XIN, this.deckY(it.z) + R0 + .03, it.z);
      case 1: { const a = cl(t / .7), z = lerp(this.waitZ(0), LINE, a); return V3(lerp(XIN, -8.95, cl((t - .9) / 6.3)), a < 1 ? lerp(this.deckY(this.waitZ(0)) + R0 + .03, LY, a) + Math.sin(a * PI) * .10 : LY, z); }
      case 2: return V3(this.sawPass(t).x, LY, LINE);
      case 3: return V3(lerp(-3.75, .9, cl((t - .1) / 5)), LY, LINE);
      case 4: return V3(lerp(.9, XT, ez(t / 1.1)), LY, LINE);
      case OUT: {
        if (it.last > 2) return V3(it.last === 3 ? lerp(.9, XQ, ez(t / 1.2)) : XT, LY, LINE); const u = LEAVE[it.last], b = ez((t - u + .75) / .75), h = it.last === BEAM ? HALF : R0, x0 = it.last === BEAM ? lerp(-3.75, -7.4, ez(t / 1.5)) : -8.95; return V3(lerp(x0, XO, ez((t - u + 1.35) / .6)), lerp(LY, skidY(LINE + .5) + h + .012, b) + Math.sin(b * PI) * .05, lerp(LINE, LINE + .5, b)); }
      default: return V3(XT, LY, LINE);
    }
  }
  pose() {
    const a = this.ang, S = this.S, C = this.clip; for (const [o, ax, v] of this.anim) o.rotation[ax] = (a * v) % (2 * PI);
    this.runLoop(this.chain, (this.feed || 0) * .8); this.runLoop(this.lugs, (this.feed || 0) * .8); for (const b of this.belts) if (b.part.on) this.runBelt(b, a * 2.3); this.rolls.list.forEach(([x, y, z, r, l, v, part], i) => this.rolls.i.setMatrixAt(i, !part.on ? NONE : M4(x, y, z, PI / 2, 0, 0, r, l, r).multiply(M4(0, 0, 0, 0, -(a * v) % (2 * PI), 0)))); this.rolls.i.instanceMatrix.needsUpdate = true;
    // engine: crank, rod and piston
    const w = -a * 6.2, E = this.E, py = Math.sin(w) * .2, pxx = Math.cos(w) * .2, rod = .95, cross = E.fx + pxx - Math.sqrt(rod * rod - py * py); this.fly.rotation.z = this.disk.rotation.z = w; this.piston.position.x = cross; this.con.position.set(cross, E.ey, E.z - .20); this.con.rotation.z = Math.atan2(py, E.fx + pxx - cross); this.con.scale.x = rod; this.lever.rotation.x = lerp(.7, -.7, this.pow); this.fire.material.color.setRGB(1, .38 + .10 * Math.sin(this.t * 13), .08 + .05 * Math.sin(this.t * 21)).multiplyScalar(.35 + .65 * this.pow);
    // gang saw frame on its crank
    const g = a * 13, cy = 2.72 + Math.cos(g) * .17, cx = Math.sin(g) * .17, sy = LY + .10 + Math.cos(g) * .17; this.sash.position.set(XG, sy, LINE); this.crank.forEach(o => o.rotation.z = -g); for (const r of this.rods) { const y0 = sy + .5, l = Math.hypot(cy - y0, cx); r.position.x = XG + cx / 2; r.position.y = (cy + y0) / 2; r.scale.y = l; r.rotation.z = -Math.atan2(cx, cy - y0); }
    let car = -7.4, dog = 1, turn = 0, kick = 0, tip = 0, trim = 0, press = 1, lz = LINE, ly = LY + .23, held = false, ride = false;
    for (const it of this.items) {
      const S = it.S, p = this.at(it), show = (o, m, x = p.x, y = p.y, z = p.z, rx = 0) => { o.visible = true; o.material = m; o.position.set(x, y, z); o.rotation.x = rx; }; for (const o of it.g.children) o.visible = false; const M = this.mat, t = it.t;
      if (it.s < 2) { const cut = it.s === 1 && p.x + LEN / 2 > XD; const r = it.s === 0 ? -it.roll : -it.roll - (t < .7 ? t / .7 * 2 : 2); it.old.geometry = S.sec[0]; if (it.s === 1) { kick = Math.max(kick, Math.sin(cl(t / .8) * PI)); if (cut) press = 0; } if (!cut || p.x - LEN / 2 < XD) show(it.bark, cut ? C.D[0] : M, p.x, p.y, p.z, r); if (cut) show(it.old, p.x - LEN / 2 < XD ? C.D[1] : M); }
      else if (it.s === 2) {
        const q = this.sawPass(t), th = (q.k + q.turn) * PI / 2, cutting = q.cut > 0 && q.cut < 1, L1 = q.x - LEN / 2 < XH && cutting; car = Math.max(-7.4, q.x); ride = !q.load; if (q.load > 0) { car = -7.4; dog = q.load; } if (q.turn > 0) { dog = Math.sin(q.turn * PI); turn = Math.sin(q.turn * PI); }
        it.old.geometry = S.sec[q.k]; it.now.geometry = S.sec[q.k + 1]; if (!cutting || L1) if (q.cut < 1) show(it.old, cutting ? C.H[0] : M, p.x, p.y, p.z, th); if (q.cut > 0) show(it.now, L1 ? C.H[1] : M, p.x, p.y, p.z, th);
        if (q.cut > 0 && q.drop < 1) { it.slab.geometry = S.slab[q.k]; const f = q.drop; show(it.slab, L1 ? C.H[1] : M, cutting ? p.x : -3.75, p.y - .72 * f * f, p.z + .012 + .85 * f * (1.4 - .4 * f), q.k * PI / 2 + f * 1.4); }
      } else if (it.s === OUT) {
        if (it.last < 3) { it.old.geometry = S.sec[it.last === BEAM ? 4 : 0]; if (it.last === BEAM && t < 1.5) { car = Math.max(-7.4, p.x); ride = true; } show(it.old, M, p.x, p.y, p.z, it.last === BEAM ? 0 : (p.z - LINE) / R0); }
        else { const f = it.last === 3 ? ez((t - 1.2) / .5) : 1; if (f < 1) for (const q of [it.pack, ...it.ends]) show(q, M, p.x, p.y, p.z, -f * PI / 2); else for (let i = 0; i < N; i++) { const h = this.hop(it, i), u = ez(h), o = this.outs[1], q = V3(XQ, .52 + Math.floor((o.list.length + i) / 2) * .057, ZQ + ((o.list.length + i) % 2 - .5) * .36); it.rough[i].geometry = it.last === 3 ? S.raw : S.rough; show(it.rough[i], M, lerp(p.x, q.x, u), lerp(LY + S.bz(N - 1 - i), q.y, h * h) + Math.sin(h * PI) * .22, lerp(LINE, q.z, u)); } tip = Math.max(tip, 1); }
      } else if (it.s === 3) { const th = 3 * PI / 2, i = p.x + LEN / 2 > XG, o = p.x - LEN / 2 < XG; it.old.geometry = S.sec[4]; if (o) show(it.old, i ? C.G[0] : M, p.x, p.y, p.z, th); if (i) for (const q of [it.pack, ...it.ends]) show(q, o ? C.G[1] : M); }
      else if (it.s === 4) { const f = ez((t - 1.2) / .7), r = -f * PI / 2, k = cl((t - 3.05) / .6); tip = Math.max(tip, t < 1.2 ? 0 : f); trim = Math.max(trim, Math.sin(cl((t - 2.0) / 1.5) * PI)); show(it.pack, M, p.x, p.y, p.z, r); if (k < 1) it.ends.forEach((o, i) => show(o, M, p.x + (i ? 1 : -1) * k * .18, p.y - .85 * k * k, p.z + .1 * k, r + k)); }
      else {
        tip = 1; for (let i = 0; i < N; i++) {
          const b = t - i * SLIDE, gone = Math.min(N - 1, Math.floor(t / SLIDE)), left = cl((t - gone * SLIDE - 1.9) / .7) + gone, y = LY + .21, order = i;          // top board leaves first, the rest rise to the same height
          if (b <= 0) { show(it.rough[i], M, XT, LY + S.bz(N - 1) + (Math.max(0, left) - order) * PITCH + (y - LY - S.bz(N - 1)) * 1, LINE); continue; }
          const x = lerp(XT, XS, cl(b / (SLIDE - .1))), inn = x + 1.2 > XP, out = x - 1.2 < XP; if (out) show(it.rough[i], inn ? C.P[0] : M, x, y, LINE); if (inn && b < SLIDE) show(it.smooth[i], out ? C.P[1] : M, x, y, LINE);
          const c = b - SLIDE; if (this.own < 6 && c >= 0) { if (c < 1.6 && i >= (it.done || 0)) { const q = this.slot(this.outs[2].list.length), u = ez((c - .15) / 1.2); show(it.smooth[i], M, XS, lerp(y, q.y, u * u), lerp(LINE, q.z, u), -Math.sin(u * PI) * .35); } }
          else if (c >= 0 && c < 1.6) { const q = this.slot(Math.min(PALLET.max - 1, Math.max(0, this.boards - (i < (it.done || 0) ? 1 : 0)))), u = ez(cl((c - .35) / .75)), up = 1.72, yy = c < .45 ? lerp(y, up, ez(cl((c - .1) / .35))) : lerp(up, q.y, ez(cl((c - 1.0) / .55))); lz = lerp(LINE, q.z, u); ly = yy; held = true; if (i >= (it.done || 0)) show(it.smooth[i], M, XS, yy, lz); }
          else if (c >= 1.6 && c < SLIDE) { const q = this.slot(Math.min(PALLET.max - 1, Math.max(0, this.boards - 1))), u = ez((c - 1.9) / .65); lz = lerp(q.z, LINE, u); ly = lerp(lerp(q.y, 1.75, ez((c - 1.6) / .4)), y + .02, ez((c - 2.3) / .35)); }
        }
      }
    }
    // the carriage and the lifter travel back at a limited speed when nothing rides on them
    const st = Math.max(0, a - (this.lastA ?? a)) * 5, go = (k, v, free) => this[k] = free && this[k] !== undefined ? this[k] + Math.max(-st, Math.min(st, v - this[k])) : v; this.lastA = a; car = go('carX', car, !ride); lz = go('lz', lz, !held); ly = go('ly', ly, !held);
    this.car.position.x = car; for (const o of this.wheels) o.rotation.z = -car / .11; for (const o of this.dogs) o.position.y = 1.26 + .16 * dog - .015; this.turner.position.y = .30 + .28 * turn; this.kick.forEach(o => o.rotation.x = -.9 * kick + .5); this.tip.rotation.x = -tip * PI / 2; this.trims.forEach(o => { o.rotation.x = lerp(.95, 0, trim); }); this.press.forEach((o, i) => o.position.y = LY + .72 + .10 * press);
    this.trolley.position.set(XS, 0, lz); this.lift.position.set(XS, ly, lz); this.mast.position.set(XS, ly + .12, lz); this.mast.scale.y = Math.max(.05, 2.6 - ly - .12);
  }
}
