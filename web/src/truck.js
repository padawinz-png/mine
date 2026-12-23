// The lumber truck: drives in along the road, puts its legs down, and lifts the goods aboard with the crane behind the cab.
// The truck's own space has +x forward and y = 0 on the road. The crane swings around COL and its arm starts at SH.
import * as THREE from 'three';
import { L, BAY, groundH, roadZ } from './world.js';
import { Geo, M4 } from './props.js';
import { rng } from './noise.js';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI, cl = t => Math.max(0, Math.min(1, t)), ez = t => { t = cl(t); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
const COL = 1.62, SH = 3.42, A = 3.3, B = 2.45, EXT = 2.7, WR = .5, HANG = .98;      // crane column, height of the shoulder, arm lengths, wheel radius, from the arm tip to the middle of a held log
export const BED = 1.17, STACK = [-3.0, -.22];           // height of the bed; where the log pile and the pallet lie on it
const FROM = -96, TO = 104, STAKES = [.52, -.96, -2.26, -3.74];

export class CraneTruck {
  constructor(mat, mk, ev) {
    this.ev = ev; this.s = 'away'; this.t = 0; this.visit = null; this.root = new THREE.Group(); this.root.visible = false; this.sway = 0; this.lastTh = PI; this.driven = 0;
    const paint = (r, g, b) => mk({ color: new THREE.Color(r, g, b) }), green = paint(.022, .185, .125), red = paint(.95, .035, .035), yellow = paint(1.15, .62, .03), dark = paint(.060, .062, .066), navy = paint(.030, .038, .065), grey = paint(.42, .40, .36), skin = paint(1.05, .62, .44), lampM = new THREE.MeshBasicMaterial({ color: 0xffa21f }), tail = new THREE.MeshBasicMaterial({ color: 0xa8140c }), glass = new THREE.MeshStandardMaterial({ color: 0x3b4d58, roughness: .25, metalness: .1 }), C = L.GRUBBER;
    const R = rng(44), kit = G => ({ G, box: (x, y, z, w, h, d, lay = C, o = {}, r = [0, 0, 0]) => G.add(new THREE.BoxGeometry(w, h, d), M4(x, y, z, ...r), lay, 1.5, { vary: .06, R, ...o }), cyl: (x, y, z, r0, h, k, lay = C, o = {}, r = [0, 0, 0], r1 = r0) => G.add(new THREE.CylinderGeometry(r0, r1, h, k, 1), M4(x, y, z, ...r), lay, 2, { vary: .08, R, ...o }), ball: (x, y, z, r, lay = C, o = {}, s = [1, 1, 1]) => G.add(new THREE.IcosahedronGeometry(r, 1), M4(x, y, z, 0, 0, 0, ...s), lay, 2, { R, ...o }), tube: (P, r, lay = C) => G.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map(p => V3(...p))), P.length * 5, r, 6), M4(0, 0, 0), lay, 3, { R }) });
    const part = (f, m, parent = this.root) => { const G = new Geo(); f(kit(G)); const o = new THREE.Mesh(G.build(), m); o.castShadow = o.receiveShadow = true; parent.add(o); return o; }, X = [0, 0, PI / 2], Z = [PI / 2, 0, 0], plain = (geo, m, x, y, z, parent = this.root) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
    this.part = part;

    // ---- cab
    part(k => {
      const P = [[2.24, 1.12], [2.24, 3.02], [2.50, 3.24], [3.98, 3.26], [4.24, 3.08], [4.60, 1.98], [4.66, 1.12]], w = y => 1.17 - Math.max(0, y - 2.0) * .10;
      for (const s of [-1, 1]) for (let i = 1; i < P.length - 1; i++) { const q = [P[0], P[i], P[i + 1]].map(p => V3(p[0], p[1], s * w(p[1]))); k.G.tri(s > 0 ? [q[0], q[2], q[1]] : q, C, q.map(v => [v.x, v.y]), 1, 1); }
      P.forEach((a, i) => { const b = P[(i + 1) % P.length], q = [V3(a[0], a[1], -w(a[1])), V3(b[0], b[1], -w(b[1])), V3(b[0], b[1], w(b[1])), V3(a[0], a[1], w(a[1]))]; for (const T of [[0, 2, 1], [0, 3, 2]]) k.G.tri(T.map(n => q[n]), C, T.map(n => [q[n].z, q[n].y + q[n].x]), 1, .97); });
      k.box(4.36, .80, 0, .66, .66, 2.36); for (const s of [-1, 1]) { k.box(2.40, .84, s * 1.0, .34, .60, .34); for (let i = 0; i < 7; i++) { const a = (i + .5) / 7 * PI; k.box(3.25 + Math.cos(a) * .60, .52 + Math.sin(a) * .60, s * 1.02, .06, .30, .36, C, {}, [0, 0, a]); } for (let i = 0; i < 8; i++) k.box(2.52, 1.42 + i * .16, s * (w(1.5 + i * .16) + .008), .44, .06, .03, C, { tint: .92 }); k.box(4.52, 2.35, s * 1.36, .12, .52, .24, C, { tint: .95 }); }
      k.box(4.20, 3.22, 0, .40, .05, 2.0, C, { tint: .9 }, [0, 0, -.35]);
    }, green);
    part(k => {
      for (let i = 0; i < 4; i++) k.box(4.675, 1.30 + i * .13, 0, .05, .075, 1.55); k.box(4.71, .62, 0, .04, .22, 1.2); k.box(4.72, .42, 0, .10, .10, 2.3); for (const s of [-1, 1]) { k.box(4.5, 2.52, s * 1.27, .06, .05, .26); k.box(4.45, 2.12, s * 1.27, .05, .05, .24); k.box(3.03, 1.95, s * 1.166, .025, 1.55, .02); k.box(4.05, 1.75, s * 1.166, .02, 1.1, .02); k.box(3.2, 1.75, s * 1.18, .22, .05, .03); k.box(2.62, .55, s * 1.06, .3, .05, .2); for (const y of [.60, .92]) k.box(4.0, y, s * 1.12, .42, .06, .16); }
      k.box(-.35, .86, .40, 8.0, .22, .09); k.box(-.35, .86, -.40, 8.0, .22, .09); for (const x of [-4.2, -2.9, -1.6, 0, 1.2]) k.box(x, .86, 0, .10, .16, .8); k.box(-4.40, .62, 0, .08, .12, 2.2); for (const s of [-1, 1]) for (const x of [-2.3, -3.6]) for (let i = 0; i < 5; i++) { const a = (i + .5) / 5 * PI; k.box(x + Math.cos(a) * .60, .5 + Math.sin(a) * .57, s * .93, .04, .40, .55, C, {}, [0, 0, a]); } k.cyl(1.05, 1.7, .62, .07, 2.3, 8); k.box(.98, .72, -.75, .5, .5, .4);
    }, dark);
    part(k => {          // silver tanks, tool boxes, stakes, bumper trim, lights
      for (const s of [-1, 1]) { k.cyl(1.30, .74, s * .84, .31, 1.45, 14, L.TREAD, { tint: 1.05 }, X); for (const x of [.75, 1.30, 1.85]) k.cyl(x, .74, s * .84, .322, .06, 14, L.BLADE, { tint: .75 }, X); k.box(1.86, 1.30, s * .92, .66, .42, .46, L.TREAD); k.box(4.70, .86, s * .82, .05, .20, .40, L.BLADE, { tint: 1.25 }); k.box(4.69, 1.06, s * .82, .05, .10, .40, L.BLADE, { tint: 1.1 }); k.box(4.0, .955, s * 1.13, .44, .02, .18, L.TREAD); k.box(4.0, .635, s * 1.13, .44, .02, .18, L.TREAD); }
      k.box(4.74, 1.86, 0, .03, .05, 1.6, L.BLADE, { tint: 1.1 }); k.box(1.62, 1.02, 0, 1.0, .10, 1.7, L.TREAD, { tint: .8 });
      for (const x of STAKES) { k.box(x, 1.05, 0, .16, .20, 2.42, L.STEEL, { tint: .75 }); for (const s of [-1, 1]) { k.box(x, 1.95, s * 1.20, .11, 1.80, .09, L.STEEL, { tint: 1.05 }); k.box(x, 1.22, s * 1.20, .18, .34, .13, L.STEEL, { tint: .7 }); } }
      for (const s of [-1, 1]) k.box(1.02, 1.75, s * 1.08, .09, 1.5, .09, L.STEEL, { tint: .8 }); for (const y of [1.35, 1.85, 2.42]) k.box(1.02, y, 0, .07, .08, 2.2, L.STEEL, { tint: .8 });
    }, mat);
    const pane = (P, n = .012) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); const o = plain(g, glass, 0, 0, 0); return o; }; glass.side = THREE.DoubleSide;
    pane([[4.285, 2.98, -.96], [4.612, 1.99, -1.05], [4.612, 1.99, 1.05], [4.285, 2.98, .96]]); for (const s of [-1, 1]) { pane([[3.12, 2.88, s * 1.088], [3.12, 2.08, s * 1.168], [4.38, 2.08, s * 1.168], [4.12, 2.88, s * 1.088]]); pane([[2.78, 2.84, s * 1.092], [2.78, 2.14, s * 1.162], [2.98, 2.14, s * 1.162], [2.98, 2.84, s * 1.092]]); }
    this.lamps = [-.8, .8].map(z => plain(new THREE.CylinderGeometry(.075, .085, .13, 8), lampM, 2.75, 3.32, z)); for (const s of [-1, 1]) plain(new THREE.BoxGeometry(.03, .12, .32), tail, -4.45, .66, s * .85);
    this.wheels = []; for (const [x, w] of [[3.25, .30], [-2.3, .56], [-3.6, .56]]) for (const s of [-1, 1]) { const o = new THREE.Group(); o.position.set(x, WR, s * (1.13 - w / 2)); this.root.add(o); part(k => { k.cyl(0, 0, 0, WR, w, 18, C, { tint: .55 }, Z); k.cyl(0, 0, 0, WR * .93, w + .03, 18, C, { tint: .8 }, Z); }, dark, o); part(k => { k.cyl(0, 0, s * (w / 2 + .012), .29, .03, 12, L.BLADE, { tint: 1.05 }, Z); k.cyl(0, 0, s * (w / 2 + .03), .10, .06, 8, L.STEEL, { tint: .8 }, Z); for (let i = 0; i < 8; i++) { const a = i / 8 * 2 * PI; k.cyl(Math.cos(a) * .19, Math.sin(a) * .19, s * (w / 2 + .03), .035, .02, 6, L.STEEL, { tint: .3 }, Z); } }, mat, o); this.wheels.push(o); }

    // ---- legs that carry the truck while the crane works
    this.legs = [-1, 1].map(s => { const o = new THREE.Group(); this.root.add(o); part(k => k.box(.62, 1.12, s * .55, .16, .16, 1.0), red, o); part(k => { k.box(.62, 1.05, s * 1.10, .17, .95, .17); }, dark, o); const f = part(k => { k.box(.62, .66, s * 1.10, .11, 1.0, .11, L.STEEL, { tint: 1 }); k.box(.62, .14, s * 1.10, .34, .05, .34, L.STEEL, { tint: .7 }); }, mat, o); return { o, f, s }; });

    // ---- crane
    part(k => { k.box(COL, 1.30, 0, .80, .42, .95); k.cyl(COL, 1.55, 0, .33, .18, 14); }, red);
    this.slew = new THREE.Group(); this.slew.position.set(COL, 1.62, 0); this.root.add(this.slew); const h = SH - 1.62;
    part(k => { k.box(0, h / 2 - .1, 0, .34, h - .1, .36); k.box(.02, h - .12, .17, .42, .42, .07); k.box(.02, h - .12, -.17, .42, .42, .07); k.box(-.05, .30, 0, .46, .55, .44); }, red, this.slew);
    part(k => { for (let i = 0; i < 3; i++) k.tube([[-.20, .05, -.10 + i * .1], [-.50 - i * .04, .30, -.2 + i * .16], [-.42, .85, -.22 + i * .15], [-.22, 1.25, -.1 + i * .08], [-.10, h - .05, -.05 + i * .05]], .028); }, yellow, this.slew);
    part(k => { k.box(-.10, 1.40, .62, .46, .05, .46); k.box(-.32, 1.66, .62, .06, .52, .42); k.box(-.05, .80, .72, .05, 1.2, .05); k.box(-.05, .80, .46, .05, 1.2, .05); for (let i = 0; i < 4; i++) k.box(-.05, .34 + i * .28, .59, .04, .04, .3); k.box(.0, 1.12, .36, .06, .06, .5); k.box(.33, .90, .62, .30, .04, .40); for (const z of [.44, .80]) { k.box(.16, 1.64, z, .30, .05, .06); k.cyl(.30, 1.72, z, .018, .16, 6); } }, dark, this.slew);
    // the crane driver, sitting; and the same person walking to and from the seat
    const man = (sit, parent) => { const o = new THREE.Group(); parent.add(o); part(k => { k.box(0, .30, 0, .26, .56, .40, C, {}, [0, 0, sit ? .06 : 0]); for (const s of [-1, 1]) { if (sit) { k.box(.14, .38, s * .25, .13, .36, .13, C, {}, [0, 0, .75]); k.box(.32, .24, s * .22, .30, .11, .11); } else k.box(0, .25, s * .26, .13, .60, .13); } k.ball(0, .80, 0, .128, C, {}, [1, .72, 1]); k.cyl(0, .74, 0, .134, .07, 10); }, navy, o); part(k => { k.ball(.01, .70, 0, .118); k.cyl(0, .60, 0, .06, .12, 7); for (const s of [-1, 1]) k.ball(sit ? .48 : 0, sit ? .24 : -.08, s * (sit ? .20 : .26), .058); }, skin, o); o.legs = sit ? [part(k => { for (const s of [-1, 1]) { k.box(.20, .06, s * .11, .50, .16, .16); k.box(.42, -.20, s * .11, .15, .46, .14); } }, grey, o)] : [-1, 1].map(s => { const l = part(k => k.box(0, -.40, 0, .17, .84, .15), grey, o); part(k => k.box(.05, -.86, 0, .27, .10, .12), dark, l); l.position.set(0, .02, s * .11); return l; }); if (sit) part(k => { for (const s of [-1, 1]) k.box(.48, -.45, s * .11, .27, .10, .12); }, dark, o); return o; };
    this.sitting = man(true, this.slew); this.sitting.position.set(-.12, 1.46, .62); this.walker = man(false, this.root); this.walker.scale.setScalar(1.04);

    const bend = (k, l, h0, h1, w, y = 0) => { const n = 4; for (let i = 0; i < n; i++) k.box(l * (i + .5) / n, y, 0, l / n + .004, lerp(h0, h1, (i + .5) / n), w); };
    this.boom = new THREE.Group(); this.boom.position.y = h; this.slew.add(this.boom); part(k => { bend(k, A, .42, .30, .24); k.cyl(0, 0, 0, .17, .42, 10, C, {}, Z); k.cyl(A, 0, 0, .16, .36, 10, C, {}, Z); k.box(A * .42, -.28, 0, .5, .16, .10); }, red, this.boom); part(k => { k.box(A * .55, .02, .124, 1.2, .16, .01); k.box(A * .55, .02, -.124, 1.2, .16, .01); }, paint(1.25, 1.22, 1.15), this.boom);
    this.arm = new THREE.Group(); this.arm.position.x = A; this.boom.add(this.arm); part(k => { bend(k, B, .30, .22, .20); k.box(.05, .20, 0, .30, .16, .12); }, red, this.arm); part(k => { k.tube([[-.45, .20, .10], [-.10, .42, .12], [.30, .36, .12], [.75, .16, .12]], .024); k.tube([[-.45, .20, -.02], [-.05, .52, 0], [.40, .40, 0], [.85, .16, 0]], .024); k.cyl(1.35, .19, 0, .055, 1.9, 8, C, {}, X); }, dark, this.arm);
    this.tele = part(k => { k.box(-B / 2 + .06, 0, 0, B, .15, .13, C, { tint: .92 }); k.cyl(0, -.02, 0, .075, .20, 8, C, {}, Z); }, red, this.arm);
    const ram = (r, l) => { const a = new THREE.Group(); this.slew.add(a); part(k => k.cyl(l / 2, 0, 0, r, l, 9, C, {}, X), dark, a); const b = part(k => k.cyl(-l / 2, 0, 0, r * .55, l, 8, L.BLADE, { tint: 1.1 }, X), mat, a); return { a, b }; }; this.ram1 = ram(.075, .95); this.ram2 = ram(.055, .95);
    this.grab = new THREE.Group(); this.root.add(this.grab); part(k => { k.cyl(0, -.12, 0, .04, .26, 7); k.cyl(0, -.30, 0, .12, .18, 10); k.box(0, -.45, 0, .34, .16, .34); k.cyl(0, -.47, .02, .05, .52, 8, C, {}, Z); }, dark, this.grab);
    this.claws = [-1, 1].map(s => { const o = new THREE.Group(); o.position.set(0, -.50, s * .14); this.grab.add(o); part(k => { for (const x of s > 0 ? [-.16, .16] : [0]) for (let i = 0; i < 6; i++) { const a = .30 + i * .40, r = .46; k.box(x, -.46 + Math.cos(a) * r, s * (Math.sin(a) * r - .12), .07, .07 + (i ? .02 : .06), .21, C, {}, [s * a, 0, 0]); } }, dark, o); return o; });
    this.box = { min: [BAY.truck - 4.5, -.2, roadZ(BAY.truck) - 1.25], max: [BAY.truck + 4.8, 3.2, roadZ(BAY.truck) + 1.25], kind: 'stone' };
    this.load = new THREE.Group(); this.root.add(this.load); this.held = []; this.drive(FROM); this.top = BED; this.rest(); this.stand(0); this.driver(0);
  }
  // put the truck on the road at x
  drive(x) {
    const z = roadZ(x), q = a => groundH(a, roadZ(a)), y0 = q(x - 2.9), y1 = q(x + 3.2), d = roadZ(x + 1) - roadZ(x - 1); this.driven += Math.abs(x - this.x || 0); this.x = x; this.root.position.set(x, (y0 + y1) / 2 + .045, z); this.root.rotation.set(0, Math.atan2(-d, 2), Math.atan2(y1 - y0, 6.1), 'YZX'); const a = -this.driven / WR; for (const w of this.wheels) w.rotation.z = a % (2 * PI);
  }
  stand(k) { for (const l of this.legs) { l.o.position.z = l.s * .34 * ez(k * 2); l.f.position.y = .34 - .43 * ez(k * 2 - 1); } }       // legs out, then down
  // the crane driver walks from the door along the cab, climbs up, and sits down. k goes from 0 (in the cab) to 1 (on the seat).
  driver(k) {
    this.sitting.visible = k >= 1; this.walker.visible = k > 0 && k < 1; if (!this.walker.visible) return; const P = [[3.6, 1.45, -1.05], [3.6, .92, -1.62], [2.1, .92, -1.72], [1.75, .95, -1.55], [1.6, 2.9, -1.0], [1.5, 3.1, -.68]], T = [0, .16, .52, .62, .90, 1], i = Math.min(4, T.findIndex((t, n) => n && k <= t) - 1), u = (k - T[i]) / (T[i + 1] - T[i]), a = P[i], b = P[i + 1]; this.walker.position.set(...a.map((v, n) => lerp(v, b[n], u))); this.walker.rotation.y = i === 1 ? PI : i >= 2 ? -PI / 2 : PI / 2; const w = Math.sin(k * 42) * .55; this.walker.legs.forEach((l, n) => l.rotation.z = n ? w : -w);
  }
  // ---- crane. Points are given around the column: angle, distance, height of the arm tip.
  polar(p) { let a = Math.atan2(-p.z, p.x - COL); if (a < -PI / 2) a += 2 * PI; return [a, Math.hypot(p.x - COL, p.z), p.y]; }
  reach([a, r, y]) {
    const h = y - SH, D0 = Math.hypot(r, h), l2 = Math.max(B, Math.min(B + EXT, D0 * 1.04 - A)), D = Math.max(Math.abs(A - l2) + .05, Math.min((A + l2) * .998, D0)), ac = v => Math.acos(Math.max(-1, Math.min(1, v))), up = Math.atan2(h, r) + ac((A * A + D * D - l2 * l2) / (2 * A * D)), el = ac((A * A + l2 * l2 - D * D) / (2 * A * l2)) - PI;
    this.slew.rotation.y = a; this.boom.rotation.z = up; this.arm.rotation.z = el; this.tele.position.x = l2; this.at = [a, r, y];
    const S = SH - 1.62, ex = Math.cos(up) * A, ey = S + Math.sin(up) * A, tr = ex + Math.cos(up + el) * l2, tp = ey + Math.sin(up + el) * l2, ram = (q, x0, y0, x1, y1) => { const l = Math.hypot(x1 - x0, y1 - y0); q.a.position.set(x0, y0, 0); q.a.rotation.z = Math.atan2(y1 - y0, x1 - x0); q.b.position.x = l; };
    const c = Math.cos(up), s = Math.sin(up); ram(this.ram1, .24, .55, c * A * .42 + s * .32, S + s * A * .42 - c * .32); const c2 = Math.cos(up + el), s2 = Math.sin(up + el); ram(this.ram2, c * A * .45 + s * .20 - 0, S + s * A * .45 - c * .20, ex + c2 * .55 + s2 * .16, ey + s2 * .55 - c2 * .16);
    this.grab.position.set(COL + Math.cos(a) * tr, 1.62 + tp, -Math.sin(a) * tr);
  }
  jaw(o) { this.claws.forEach((c, i) => c.rotation.x = (i ? -1 : 1) * o); }      // 0 closed around a log, 1 wide open
  home() { return [PI, 1.85, Math.max(2.45, this.top + 1.12)]; }
  rest() { this.reach(this.home()); this.jaw(.06); }

  // ---- a visit. jobs: what to lift, each with its meshes and where every piece lies now and goes to, all in the truck's space
  come(visit, P) { this.visit = visit; this.top = BED; this.s = 'come'; this.t = 0; this.from = Math.hypot(P.x - FROM, P.z - roadZ(FROM)) < 45 ? FROM - 34 : FROM; this.driven = 0; this.x = this.from; this.drive(this.from); this.root.visible = true; this.stand(0); this.driver(0); this.rest(); this.ev.play('truck'); }
  toLocal(v) { return V3(v.x - BAY.truck, v.y - this.root.position.y, v.z - roadZ(BAY.truck)); }
  get busy() { return this.s !== 'away'; }
  update(dt, speed, P) {
    if (this.s === 'away') return false; const was = this.t; this.t += dt * speed; const next = s => { this.s = s; this.t = 0; }, on = Math.sin(performance.now() * .009) > 0; for (const l of this.lamps) l.visible = this.s === 'go' || this.s === 'come' || on;
    if (this.s === 'come') { const u = Math.min(1, this.t / 10); this.drive(lerp(this.from, BAY.truck, 1 - (1 - u) ** 2.3)); if (u >= 1) { this.ev.solid(this.box, true); this.ev.play('steam'); this.ev.arrived(); next('setup'); } }
    else if (this.s === 'setup') { this.stand(cl(this.t / 1.6)); this.driver(cl((this.t - .3) / 3.2)); if (was < .1) this.ev.play('hydro'); if (this.t > 3.7) { this.job = 0; this.start(); next('work'); } }
    else if (this.s === 'work') this.work();
    else if (this.s === 'pack') { const u = ez(this.t / 1.5), h = this.home(); this.reach(this.back.map((v, i) => lerp(v, h[i], u))); this.jaw(lerp(.9, .06, u)); this.driver(1 - cl((this.t - 1.6) / 3)); this.stand(1 - cl((this.t - 2.6) / 1.5)); if (was < 2.6 && this.t >= 2.6) this.ev.play('hydro'); if (this.t > 4.8) { this.ev.solid(this.box, false); this.ev.play('truck'); next('go'); } }
    else if (this.s === 'go') { const u = Math.min(1, this.t / 11); this.drive(lerp(BAY.truck, TO, u ** 1.9)); if (u >= 1) { this.root.visible = false; this.clear(); this.s = 'away'; this.visit = null; this.ev.gone(); } }
    if (this.s === 'go' || this.s === 'come') { const a = this.root.rotation.y, c = Math.cos(a), s = -Math.sin(a), o = this.root.position; for (let q = -3.8; q <= 4.2; q += 1.3) { const dx = P.x - o.x - c * q, dz = P.z - o.z - s * q, d = Math.hypot(dx, dz) || .01; if (d < 1.65 && P.y < o.y + 3) { P.x += dx / d * (1.65 - d); P.z += dz / d * (1.65 - d); } } }
    const f = this.at[0] - this.lastTh; this.lastTh = this.at[0]; this.sway += (Math.max(-.22, Math.min(.22, f / Math.max(dt, .001) * .12)) - this.sway) * Math.min(1, dt * 5); this.grab.rotation.set(0, 0, this.s === 'work' ? this.sway : 0); return true;
  }
  clear() { this.load.clear(); this.held = []; }
  // the way of the arm tip for one lift: over the goods, down, up, across, down, up
  start() {
    const J = this.visit.jobs[this.job]; if (!J) { this.back = [...this.at]; this.s = 'pack'; this.t = 0; this.ev.loaded(this.visit); return; }
    const hang = J.sling ? J.sling + HANG - .35 : HANG, a = J.pick.clone().setY(J.pick.y + hang), b = J.drop.clone().setY(J.drop.y + hang), A_ = this.polar(a), B_ = this.polar(b), top = Math.max(3.9 + (J.sling ? .5 : 0), A_[2] + 1.0, B_[2] + .9, this.top + hang + .5), up = (p, y) => [p[0], p[1], y]; this.path = [[0, [...this.at]], [1.15, up(A_, A_[2] + 1.0)], [1.75, A_], [2.15, A_], [2.85, up(A_, top)], [4.0, up(B_, top)], [4.7, B_], [5.0, B_], [5.4, up(B_, B_[2] + .8)]]; this.t0 = 0; this.did = {};
  }
  work() {
    const J = this.visit.jobs[this.job], t = this.t, K = this.path; let i = 1; while (i < K.length - 1 && t > K[i][0]) i++; const [t0, a] = K[i - 1], [t1, b] = K[i], u = ez((t - t0) / (t1 - t0)); this.reach(a.map((v, n) => lerp(v, b[n], u)));
    const once = (k, f) => { if (!this.did[k]) { this.did[k] = 1; f(); } }, open = J.sling ? 0 : 1, close = ez((t - 1.75) / .35), rel = ez((t - 4.7) / .3); this.jaw(open * (t < 3 ? lerp(ez(t / .9) * .85, J.wide || 0, close) : lerp(J.wide || 0, .85, rel)));
    if (t > .05) once('a', () => this.ev.play('hydro')); if (t > 1.85) once('g', () => { this.ev.play('wood'); this.ev.lift(J); for (const p of J.parts) this.load.add(p.m); if (J.chain) J.chain.visible = true; }); if (t > 2.3) once('b', () => this.ev.play('hydro'));
    if (this.did.g) { const g = this.grab.position, hang = J.sling ? J.sling + HANG - .35 : HANG, c = V3(g.x + Math.sin(this.sway) * hang, g.y - hang, g.z), k = ez((t - 1.85) / .3); for (const p of J.parts) { const h = p.hold.clone().add(c); p.m.position.lerpVectors(p.a, h, k); if (rel > 0) p.m.position.lerpVectors(h, p.b, rel); p.m.rotation.z = this.sway * .5 * k * (1 - rel); } }
    if (t > 4.95) once('d', () => { this.ev.play('thunk'); this.top = Math.max(this.top, ...J.parts.map(p => p.b.y + (p.h || .26))); if (J.chain) J.chain.visible = false; });
    if (t >= 5.4) { for (const p of J.parts) { p.m.position.copy(p.b); p.m.rotation.z = 0; } this.job++; this.t = 0; this.start(); }
  }
}
