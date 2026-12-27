// The farmer and the villagers: round-headed dolls made of a few stiff parts, moved by code.
// A doll faces +z, stands on y = 0, and its right side is -x.
import * as THREE from 'three';
import { Kit, V3, M4, PAINT } from './kit.js';
import { L } from './world.js';
const PI = Math.PI, lerp = (a, b, t) => a + (b - a) * t, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = t => t * t * (3 - 2 * t);
export const LOOKS = {
  farmer: { skin: 0xf0b98d, hair: 0x5a351c, style: 'short', top: 0xc23a2e, bib: 0x3a5f9a, legs: 0x3a5f9a, boots: 0x6a4426, hat: 'straw', scarf: 0xf2c94c },
  bram: { skin: 0xe8ad84, hair: 0x9a9a98, style: 'sides', top: 0xe8e0cf, apron: 0x3f7d4a, legs: 0x5a4a3c, boots: 0x3a2a20, beard: 0x9a9a98, wide: 1.22, glasses: true },
  torva: { skin: 0xc98a5e, hair: 0xd8782a, style: 'bun', top: 0x5a5f66, apron: 0x5a3a24, legs: 0x3a3a40, boots: 0x2a2220, wide: 1.12, bare: true, lady: true },
  odette: { skin: 0x8a5a3a, hair: 0x2a1c16, style: 'tail', top: 0x7fae5a, bib: 0x8a6a44, legs: 0x8a6a44, boots: 0x4a3220, hat: 'straw', lady: true },
  pia: { skin: 0xf2c29a, hair: 0x3a2018, style: 'bob', top: 0xf4efe6, apron: 0xe08aa0, skirt: 0x8a3a52, legs: 0xf2c29a, boots: 0x6a3428, hat: 'cook', lady: true },
  juno: { skin: 0xb87a52, hair: 0x1f1a1a, style: 'short', top: 0xe0a030, bib: 0x6a5a48, legs: 0x6a5a48, boots: 0x3a2a20, hat: 'cap', beard: 0x1f1a1a },
  alder: { skin: 0xf0c4a4, hair: 0xe8e6e2, style: 'sides', top: 0x3f4a78, legs: 0x4a4650, boots: 0x201a18, hat: 'top', beard: 0xe8e6e2, coat: true, wide: 1.1 },
};
const HIP = .70, SH = 1.06, NECK = 1.13, THIGH = .33, SHIN = .33, ARM = .23, FORE = .22, HX = .205;
function parts(o) {
  const w = o.wide || 1, P = {}, K = n => P[n] = new Kit(n.length + 3), cloth = { lay: 22, scale: 2.5, gain: 1.35 };
  { const k = K('body'), c = o.bib || o.legs; k.ball(0, .73, 0, .165 * w, .12, .125 * w, o.skirt || c, cloth); k.lathe([[.001, .70], [.155, .71], [.165, .80], [.16, .95], [.175, 1.04], [.12, 1.12], [.06, 1.14]], M4(0, 0, 0, 0, 0, 0, w, 1, .76 * w), o.top, { ...cloth, seg: 14 }); k.cyl(0, 1.14, 0, .055, .05, .07, o.skin);
    if (o.bib) { k.box(0, .92, .105 * w, .20 * w, .22, .045, o.bib, cloth, [.05, 0, 0]); k.lathe([[.17, .69], [.175, .80], [.166, .84]], M4(0, 0, 0, 0, 0, 0, w, 1, .78 * w), o.bib, { ...cloth, seg: 14 }); for (const s of [-1, 1]) { k.rod(V3(s * .085 * w, 1.02, .115 * w), V3(s * .10 * w, 1.12, .02), .018, .018, o.bib); k.ball(s * .08 * w, 1.0, .135 * w, .013, .013, .007, 0xe0b040, { lay: PAINT, seg: [6, 4] }); } }
    if (o.apron) { k.lathe([[.185, .52], [.18, .74], [.168, .82], [.165, .98]], M4(0, 0, .004, 0, 0, 0, w, 1, .82 * w), o.apron, { ...cloth, seg: 14 }); }
    if (o.skirt) k.lathe([[.25, .42], [.20, .60], [.165, .76]], M4(0, 0, 0, 0, 0, 0, 1, 1, .9), o.skirt, { ...cloth, seg: 14 }); if (o.coat) { k.lathe([[.215, .50], [.19, .70], [.178, .84]], M4(0, 0, 0, 0, 0, 0, w, 1, .8 * w), o.top, { ...cloth, seg: 14 }); for (const y of [.78, .88, .98]) k.ball(0, y, .137 * w, .013, .013, .008, 0xe0b040, { lay: PAINT, seg: [6, 4] }); }
    if (o.scarf) k.lathe([[.085, 1.085], [.10, 1.115], [.07, 1.15]], M4(0, 0, 0), o.scarf, { seg: 12 }); }
  { const k = K('head'), y = .20, s = o.skin; k.ball(0, y, 0, .205, .215, .20, s, { seg: [18, 13] }); for (const q of [-1, 1]) { k.ball(q * .205, y - .015, -.005, .028, .042, .03, s); k.ball(q * .080, y + .005, .176, .040, .052, .022, 0xffffff, { seg: [12, 8] }); k.ball(q * .078, y + .002, .187, .029, .040, .016, o.eyes || (o.lady ? 0x3f7a5a : 0x4a3420), { seg: [12, 8] }); k.ball(q * .078, y, .196, .016, .025, .010, 0x120d0a, { seg: [8, 6] }); k.ball(q * .078 + .011, y + .018, .204, .009, .010, .004, 0xffffff, { seg: [6, 5] }); k.box(q * .082, y + .088, .180, .062, .013, .014, o.hair, {}, [-.35, q * .42, -q * .12]); k.ball(q * .122, y - .062, .155, .03, .02, .010, 0xe88a72, { seg: [8, 5] }, [0, q * .65, 0]); if (o.lady) k.box(q * .085, y + .055, .180, .082, .012, .02, 0x2a1a14, {}, [-.2, q * .42, -q * .10]); }
    k.ball(0, y - .045, .205, .022, .02, .02, s, { seg: [8, 6] }); for (let i = -3; i <= 3; i++) k.ball(i * .012, y - .098 + i * i * .0016, .186 - i * i * .0012, .009, .005, .006, 0xa8443a, { seg: [5, 4] });
    const h = o.hair; if (o.style !== 'sides') { k.add(new THREE.SphereGeometry(1, 16, 9, 0, 2 * PI, 0, PI * .56), M4(0, y + .012, -.014, -.42, 0, 0, .220, .226, .216), h); for (let i = -3; i <= 3; i++) k.ball(i * .052, y + .148 - Math.abs(i) * .008, .152 - Math.abs(i) * .016, .044, .034, .03, h, { seg: [7, 5] }, [0, 0, i * -.18]); }
    if (o.style === 'sides') for (const q of [-1, 1]) for (let i = 0; i < 4; i++) k.ball(q * (.195 - i * .03), y + .01 + (i % 2) * .03, -.03 - i * .045, .04, .06, .045, h, { seg: [7, 5] });
    if (o.style === 'bun') { k.ball(0, y + .22, -.08, .085, .075, .085, h); } if (o.style === 'tail') { k.rod(V3(0, y + .06, -.19), V3(0, y - .20, -.27), .06, .025, h, { round: true }); k.cyl(0, y + .05, -.20, .045, .045, .03, 0xc23a2e, {}, [.4, 0, 0]); } if (o.style === 'bob') for (const q of [-1, 1]) { k.ball(q * .175, y - .03, -.02, .06, .14, .10, h); k.ball(q * .09, y - .03, -.13, .10, .14, .08, h); }
    if (o.beard) { for (let i = -4; i <= 4; i++) k.ball(i * .042, y - .145 + i * i * .0068, .150 - i * i * .0062, .036, .05, .036, o.beard, { seg: [7, 5] }); for (const q of [-1, 1]) k.ball(q * .035, y - .078, .196, .036, .014, .014, o.beard, { seg: [7, 5] }, [0, 0, -q * .25]); }
    if (o.glasses) for (const q of [-1, 1]) k.add(new THREE.TorusGeometry(.052, .006, 5, 14), M4(q * .08, y + .004, .206), 0x2a2220, { lay: PAINT });
    if (o.hat === 'straw') { k.lathe([[.36, -.02], [.34, .0], [.20, .035], [.195, .13], [.15, .17], [.001, .18]], M4(0, y + .10, -.025, -.13, 0, 0), 0xffffff, { lay: L.STRAW, scale: 4, seg: 18, gain: 1.15 }); k.lathe([[.206, .035], [.203, .075]], M4(0, y + .10, -.025, -.13, 0, 0), 0xb3302a, { seg: 18 }); }
    if (o.hat === 'cap') { k.add(new THREE.SphereGeometry(1, 14, 7, 0, 2 * PI, 0, PI / 2), M4(0, y + .07, -.02, -.12, 0, 0, .225, .17, .222), 0x4a6a8a); k.ball(0, y + .085, .21, .13, .014, .10, 0x4a6a8a, {}, [.12, 0, 0]); }
    if (o.hat === 'cook') { k.cyl(0, y + .19, -.02, .15, .15, .09, 0xffffff, { seg: 14 }, [-.1, 0, 0]); for (let i = 0; i < 7; i++) k.ball(Math.cos(i * .9) * .09, y + .27, -.03 + Math.sin(i * .9) * .09, .085, .06, .085, 0xffffff, { seg: [7, 5] }); }
    if (o.hat === 'top') { k.lathe([[.26, 0], [.25, .015], [.155, .02], [.16, .22], [.15, .23], [.001, .232]], M4(0, y + .145, -.02, -.12, 0, 0), 0x2a2630, { seg: 16 }); k.lathe([[.163, .025], [.164, .065]], M4(0, y + .145, -.02, -.12, 0, 0), 0x9a2f3a, { seg: 16 }); } }
  { const k = K('thigh'); k.rod(V3(0, 0, 0), V3(0, -THIGH, 0), .082 * (w + 1) / 2, .066, o.legs, { round: true, ...cloth }); const q = K('shin'); q.rod(V3(0, 0, 0), V3(0, -SHIN + .12, 0), .066, .062, o.legs, { round: true, ...cloth }); q.cyl(0, -SHIN + .13, 0, .072, .070, .05, o.boots, { seg: 9 }); q.rod(V3(0, -SHIN + .11, 0), V3(0, -SHIN + .02, 0), .062, .058, o.boots, { round: true }); q.ball(0, -SHIN, .042, .064, .048, .112, o.boots); q.box(0, -SHIN - .033, .04, .115, .018, .20, 0x1c1410); }
  { const k = K('arm'); k.rod(V3(0, 0, 0), V3(0, -ARM, 0), .060 * (w + 1) / 2, .048, o.top, { round: true, ...cloth }); const q = K('fore'); q.rod(V3(0, 0, 0), V3(0, -FORE + .04, 0), .047, .040, o.bare ? o.skin : o.top, { round: true, ...(o.bare ? {} : cloth) }); q.ball(0, -FORE - .012, .004, .043, .052, .036, o.skin); q.ball(0, -FORE - .0, .038, .015, .032, .015, o.skin, { seg: [6, 5] }, [.4, 0, 0]); if (!o.bare) q.cyl(0, -FORE + .042, 0, .047, .047, .022, o.top, { gain: .8 }); }
  for (const k in P) P[k] = P[k].build(); return P;
}

export class Doll {
  constructor(look, mat) {
    const g = parts(LOOKS[look]), w = LOOKS[look].wide || 1, mesh = (k, p, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(g[k], mat); m.position.set(x, y, z); m.receiveShadow = true; p.add(m); return m; };
    this.group = new THREE.Group(); this.root = new THREE.Group(); this.group.add(this.root); this.up = new THREE.Group(); this.up.position.y = HIP; this.root.add(this.up); mesh('body', this.up, 0, -HIP, 0); this.head = mesh('head', this.up, 0, NECK - HIP, 0);
    this.legs = [-1, 1].map(s => { const t = mesh('thigh', this.root, s * .085 * w, HIP - .02, 0); return { t, s: mesh('shin', t, 0, -THIGH, 0) }; }); this.arms = [-1, 1].map(s => { const a = mesh('arm', this.up, s * HX * w, SH - HIP, 0), f = mesh('fore', a, 0, -ARM, 0); a.rotation.order = 'ZXY'; const h = new THREE.Group(); h.position.y = -FORE - .012; f.add(h); return { a, f, h, s }; });
    this.hand = this.arms[0].h; this.load = new THREE.Group(); this.load.position.set(0, .30, .33); this.up.add(this.load); this.t = Math.random() * 9; this.phase = 0; this.m = 0; this.look = [0, 0]; this.act = null; this.at = 0; this.blink = 2; this.carry = 0; this.nod = 0;
  }
  // act: 'swing' over the head, 'sweep' from the side, 'pour', 'pick', 'cast', 'faint', 'wave', 'joy'
  play(act, dur, hit, f) { this.act = act; this.at = 0; this.dur = dur; this.hitAt = hit; this.onHit = f; }
  update(dt, v, { carry = false, look = null, charge = 0, held = false, rod = false } = {}) {
    this.t += dt; this.m += (cl(v / 1.2) - this.m) * Math.min(1, dt * 9); const m = this.m, run = cl((v - 2.2) / 1.6), rate = lerp(1.65, 2.5, run); if (v > .05) this.phase += dt * rate * PI * cl(v / 1.2, .5, 1); const p = this.phase, s = Math.sin(p), c = Math.cos(p), t = this.t, amp = lerp(.55, .85, run) * m;
    this.root.position.y = Math.abs(c) * .035 * m - .012 * m; this.up.rotation.set(.05 * m + .10 * run, .10 * s * m, 0); this.up.scale.y = 1 + .008 * Math.sin(t * 1.9) * (1 - m); const L_ = this.legs;
    [s, -s].forEach((q, i) => { L_[i].t.rotation.x = -q * amp; L_[i].s.rotation.x = cl(-(i ? -c : c) * 1.0, 0, 1) * lerp(.75, 1.35, run) * m + .05; });
    const A = this.arms; this.carry += ((carry ? 1 : 0) - this.carry) * Math.min(1, dt * 10); A.forEach((a, i) => { const q = (i ? s : -s) * amp * .85; a.a.rotation.set(q, 0, a.s * (.17 + .04 * Math.sin(t * 1.6))); a.f.rotation.set(-.22 - .5 * run * m - Math.max(0, -q) * .4, 0, 0); if (this.carry > .01) { a.a.rotation.x = lerp(a.a.rotation.x, -.78, this.carry); a.a.rotation.z = lerp(a.a.rotation.z, a.s * -.10, this.carry); a.f.rotation.x = lerp(a.f.rotation.x, -.95, this.carry); } });
    if (held && !this.act) { A[0].f.rotation.x -= .45; } if (rod) { A[0].a.rotation.x = -.75; A[0].f.rotation.x = -.75; A[1].a.rotation.set(-.6, 0, -.35); A[1].f.rotation.x = -1.1; } if (charge) { A[0].a.rotation.x = -2.2 - .1 * charge; A[0].f.rotation.x = -.7; A[1].a.rotation.set(-2.0, 0, -.35); A[1].f.rotation.x = -.9; this.root.position.x = Math.sin(t * 50) * .004 * charge; } else this.root.position.x = 0;
    if (this.act) {
      this.at += dt; const q = Math.min(1, this.at / this.dur), h = this.hitAt; if (this.onHit && q >= h) { const f = this.onHit; this.onHit = null; f(); } const wind = q < h * .55 ? ease(q / (h * .55)) : 1, down = q < h * .55 ? 0 : cl((q - h * .55) / (h * .45)) ** 2, back = q > .72 ? ease((q - .72) / .28) : 0, mix = (r, a) => lerp(r, a, 1 - back);
      if (this.act === 'swing') { const a = lerp(lerp(0, -2.55, wind), -.75, down); A[0].a.rotation.x = mix(0, a); A[0].a.rotation.z = mix(-.17, -.05); A[1].a.rotation.set(mix(0, a + .1), 0, mix(.17, -.30)); A[0].f.rotation.x = A[1].f.rotation.x = mix(-.2, lerp(-.8 * wind, -.25, down)); this.up.rotation.x = mix(0, lerp(-.16 * wind, .50, down)); this.root.position.y -= mix(0, .05 * down); }
      if (this.act === 'sweep') { const a = lerp(-1.2 * wind, 1.0, down); A[0].a.rotation.set(mix(0, -1.0), 0, mix(-.17, -.75 + down * .95)); A[0].f.rotation.x = mix(-.2, -.4); this.up.rotation.set(mix(0, .38), mix(0, -a * .6), 0); this.root.position.y -= mix(0, .07); }
      if (this.act === 'pour') { A[0].a.rotation.set(mix(0, -1.15 * wind), 0, -.1); A[0].f.rotation.x = mix(-.2, -.35); this.up.rotation.x = mix(0, .22 * wind); }
      if (this.act === 'pick') { const d = Math.sin(PI * q); for (const a of A) { a.a.rotation.set(-1.5 * d, 0, a.s * .05); a.f.rotation.x = -.3; } this.up.rotation.x = .75 * d; this.root.position.y -= .16 * d; L_.forEach(l => { l.t.rotation.x = -.8 * d; l.s.rotation.x = 1.3 * d; }); }
      if (this.act === 'pet') { const d = Math.sin(PI * Math.min(1, q * 1.4)); A[0].a.rotation.set(-1.25 * d, 0, .1 + .18 * Math.sin(t * 13) * d); A[0].f.rotation.x = -.25; this.up.rotation.x = .28 * d; }
      if (this.act === 'wave') { const d = cl(Math.min(q, 1 - q) * 6); A[0].a.rotation.set(-.2, 0, lerp(-.17, -2.55 + .22 * Math.sin(t * 11), d)); A[0].f.rotation.x = -.2; }
      if (this.act === 'joy') { const d = cl(Math.min(q, 1 - q) * 6); for (const a of A) { a.a.rotation.set(-2.7 * d, 0, a.s * .25); a.f.rotation.x = -.2; } this.root.position.y += Math.abs(Math.sin(q * PI * 2)) * .10; }
      if (this.act === 'faint') { const d = ease(cl(q * 1.6)); this.root.rotation.x = -PI / 2 * d; this.root.position.y = .14 * d; } if (q >= 1) { if (this.act !== 'faint') this.act = null; if (this.onEnd) { const f = this.onEnd; this.onEnd = null; f(); } }
    } else this.root.rotation.x = 0;
    const [ly, lp] = look || [Math.sin(t * .37) * .12, Math.sin(t * .29) * .04], k = Math.min(1, dt * 6); this.look[0] += (ly - this.look[0]) * k; this.look[1] += (lp - this.look[1]) * k; this.nod = Math.max(0, this.nod - dt); this.head.rotation.set(this.look[1] - this.up.rotation.x * .6 + (this.nod ? .10 * Math.sin(t * 14) : 0), this.look[0] - this.up.rotation.y, .03 * Math.sin(t * .8));
  }
}
