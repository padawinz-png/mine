// The shapes of the trees: a round trunk with roots, real branches, and flat pieces painted with twigs and leaves (tools/foliage.py).
// Every model is 10 m tall. detail 0 is the fullest, 1 is the usual one for close by, 2 and 3 are simpler ones for further away.
import * as THREE from 'three';
import { rng } from './noise.js';
export const LEAF = 40;                                          // layers from here up are painted branches: two each of pine, birch, oak and larch
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), UP = V3(0, 1, 0), PI = Math.PI, mix = (a, b, t) => a + (b - a) * t, polar = (a, r, y) => V3(Math.cos(a) * r, y, Math.sin(a) * r);
const CROP = [[.17, .87], [.10, .88], [.0, .96], [.13, .89]];          // the part of each picture that has something on it
const BARE = [.13, .02, .06, .07];                               // the lowest part of each picture is a bare twig

export class Leafy {
  constructor() { this.p = []; this.n = []; this.u = []; this.d = []; }
  v(p, n, u, v, lay, ao, t) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(u, v); this.d.push(lay, ao, t); }
  take(o) { for (const k of 'pnud') for (const x of o[k]) this[k].push(x); return this; }
  // a tube that gets thinner through the points P; rad gives its radius, ao how much light it gets
  tube(P, rad, k, lay, { ao = () => 1, tint = 1, rep = 2, lift = .55, wob = () => 1 } = {}) {
    const rows = P.map((p, j) => { const d = P[Math.min(j + 1, P.length - 1)].clone().sub(P[Math.max(j - 1, 0)]).normalize(), s = Math.abs(d.y) > .97 ? V3(1, 0, 0) : V3(0, 1, 0).cross(d).normalize(), w = Math.abs(d.y) > .97 ? V3(0, 0, 1) : d.clone().cross(s); return [...Array(k + 1)].map((_, i) => { const a = i / k * 2 * PI, n = s.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a)); return { p: p.clone().addScaledVector(n, rad(j) * wob(a, p.y)), n, u: i / k * rep, v: (P[0].distanceTo(p) + P[0].y) * lift, ao: ao(j) }; }); });
    for (let j = 0; j < P.length - 1; j++) for (let i = 0; i < k; i++) { const a = rows[j][i], b = rows[j][i + 1], c = rows[j + 1][i + 1], d = rows[j + 1][i]; for (const q of [a, d, c, a, c, b]) this.v(q.p, q.n, q.u, q.v, lay, q.ao, tint); }
  }
  // a painted branch from p along dir. side is the way its width goes. It sags by droop and is lit as part of a round crown around c.
  card(p, dir, side, len, wide, sp, R, { droop = 0, seg = 1, c, ao = [.5, 1], tint = 1, up = .35 }) {
    const [u0, u1] = CROP[sp], lay = LEAF + sp * 2 + (R() < .5 ? 0 : 1), flip = R() < .5, rows = []; for (let j = 0; j <= seg; j++) { const t = j / seg, m = p.clone().addScaledVector(dir, len * t).addScaledVector(UP, -droop * len * t * t), l = mix(ao[0], ao[1], t); rows.push([u0, u1].map(u => { const q = m.clone().addScaledVector(side, (u - .5) * wide); return { p: q, n: q.clone().sub(c).normalize().addScaledVector(UP, up).normalize(), u: flip ? u0 + u1 - u : u, v: mix(BARE[sp], .993, t), ao: l }; })); }
    for (let j = 0; j < seg; j++) { const [a, b] = rows[j], [d, e] = rows[j + 1]; for (const q of [a, b, e, a, e, d]) this.v(q.p, q.n, q.u, q.v, lay, q.ao, tint); }
  }
}
const turn = (v, axis, a) => v.clone().applyAxisAngle(axis, a);

// roots: how much wider the trunk is in direction a, y above the ground of a 10 m tree. And how much daylight the bark gets.
export function roots(sp, seed) { const ph = rng(seed + 5)() * 6, n = sp === 2 ? 5 : 4, k = sp === 1 ? .16 : .30; return (a, y) => { const e = Math.exp(-Math.max(0, y) / .30); return 1 + k * e * (.5 + .5 * Math.cos(a * n + ph)) ** 2 - k * .2 * e; }; }
export const barkLight = (sp, y) => { const c = sp === 2 ? 3 : 2.7, t = Math.max(0, Math.min(1, (y - c + 1) / 1.8)); return mix(mix(.72, 1, Math.min(1, Math.max(0, y) / .5)), .62, t * t * (3 - 2 * t)); }, barkTint = sp => sp === 1 ? 1 : 1.18;
export function trunk(sp, S, radius, detail, seed) {
  const G = new Leafy(), k = [12, 9, 6, 4][detail], top = S.cone ? 9.7 : sp === 1 ? 9.5 : 9.0, ys = [[-.4, -.1, .12, .35, .7, 1.2, 2.2, 3.6, 5.2, 7, top], [-.4, 0, .3, .8, 2.4, 5, top], [-.4, .3, 1.2, 4, top], [-.4, .8, top]][detail].filter(y => y <= top);
  G.tube(ys.map(y => V3(0, y, 0)), j => radius(sp, 10, ys[j]), k, S.bark, { ao: j => barkLight(sp, ys[j]), tint: barkTint(sp), wob: roots(sp, seed) }); return G;
}
// the foliage of one tier; tiers can be cut off one by one
function conifer(sp, S, radius, t, i, n, detail, R) {
  const G = new Leafy(), larch = sp === 3, rings = detail < 2 ? 2 : 1, c0 = V3(0, t.y - .6, 0), step = .82;
  if (detail < 2 && i === 0) for (let e = 0; e < (detail ? 6 : 11); e++) { const y = 1.5 + e * (detail ? .23 : .13) + R() * .1, a = R() * 6.283, l = .30 + R() * .55, r = radius(sp, 10, y) * .8; G.tube([polar(a, r, y), polar(a, r + l * .6, y - .02), polar(a + .06, r + l, y - .10)], j => [.022, .014, .004][j], 3, S.bark, { tint: .62 }); }      // dead stubs under the crown
  for (let q = 0; q < rings; q++) {
    const y = t.y - .15 + (rings === 1 ? .5 : q + .25 + .3 * R()) * step / rings, f = Math.min(1, (y - 2.6) / 7), k = Math.max(4, Math.round([7.4, 5.8, 6.8, 4.6][detail] - 2 * f)), off = R() * 6.283;
    for (let b = 0; b < k; b++) {
      const a = off + (b + .35 * (R() - .5)) / k * 6.283, L = (t.r * (1.10 - .16 * q) * (.84 + .30 * R())) * (detail > 1 ? 1.05 : 1), pitch = larch ? mix(-.10, .55, f) + .12 * (R() - .5) : mix(-.22, .62, f ** 1.3) + .14 * (R() - .5), dir = polar(a, Math.cos(pitch), Math.sin(pitch)), side = V3(-Math.sin(a), 0, Math.cos(a)), p = polar(a, radius(sp, 10, y) * .5, y), w = L * [1.12, 1.26, 1.34, 1.7][detail] * (larch ? [1.05, 1.12, 1.3, 1.3][detail] : 1), tint = (.86 + .26 * R()) * (larch ? 1 : mix(.70, .92, f)), o = { droop: larch ? -.06 : mix(.20, .02, f), seg: detail === 0 ? 2 : 1, c: c0.clone().setY(y - L * .55), ao: [.42, 1], tint };
      if (larch && detail < 2 && b % 2 === 0) G.tube([p, p.clone().addScaledVector(dir, L * .5), p.clone().addScaledVector(dir, L * .8)], j => [.030, .017, .006][j] * (1.15 - .6 * f), 3, S.bark, { ao: () => .7 });
      const roll = larch ? .50 : .56; if (detail === 3) G.card(p, dir, turn(side, dir, (b % 2 ? 1 : -1) * .75), L, w, sp, R, o); else for (const s of [-1, 1]) G.card(p, dir, turn(side, dir, s * (roll + .25 * R())), L * (s > 0 ? 1 : .93), w, sp, R, o);
    }
  }
  if (i === n - 1) for (let s = 0; s < (detail === 3 ? 2 : 3); s++) { const a = s * PI / (detail === 3 ? 2 : 3) + .3; G.card(V3(0, 8.75, 0), UP, polar(a, 1, 0), 1.42, 1.0, sp, R, { c: V3(0, 8.4, 0), ao: [.7, 1] }); }
  return G;
}
function broad(sp, S, radius, t, i, n, detail, R) {
  const G = new Leafy(), oak = sp === 2, mid = oak ? 6.0 : 6.3, c = V3(0, mix(t.y, mid, .55) - .35, 0), limbs = 5, off = i * 2.4 + R(), cards = [[oak ? 10 : 9, 1], [oak ? 6 : 5, oak ? 1.22 : 1.25], [4, oak ? 1.42 : 1.38], [1, 2.15]][detail];
  for (let b = 0; b < limbs; b++) {
    if (detail === 3 && b > (i === n - 1 ? 1 : 2)) break;
    const a = off + (b + .4 * (R() - .5)) / (detail === 3 ? 3 : limbs) * 6.283, r = t.r * (.86 + .28 * R()), y0 = Math.min(oak ? 7.2 : 8.6, t.y - r * (oak ? .55 : .85) + .2 * R()), y1 = t.y + (R() - .5) * .5 + (oak ? .15 : .0), rt = radius(sp, 10, y0), p0 = polar(a, rt * .4, y0), p1 = polar(a + .10, r * .42, mix(y0, y1, .62) + .08), p2 = polar(a - .05, r * .80, y1 + (oak ? .12 : .16)), at = u => u < .5 ? p0.clone().lerp(p1, u * 2) : p1.clone().lerp(p2, u * 2 - 1), w0 = Math.min(rt * .62, oak ? .10 : .040) * (.8 + .4 * R());
    if (detail < 3) G.tube([p0, p1, p2], j => [w0, w0 * .62, w0 * .22][j], detail ? 3 : oak ? 5 : 4, S.bark, { ao: () => .6, tint: oak ? .9 : .82, rep: 1 });
    if (oak && detail < 2) for (const s of [-1, 1]) { const q = polar(a + s * .55, r * .78, y1 - .25 + .4 * R()); G.tube([p1, p1.clone().lerp(q, .55).add(V3(0, .08, 0)), q], j => [w0 * .5, w0 * .32, w0 * .1][j], 3, S.bark, { ao: () => .6, tint: .9, rep: 1 }); }
    for (let e = 0; e < cards[0]; e++) {
      const u = mix(oak ? .30 : .12, 1, (e + .5) / cards[0]), da = (R() - .5) * (oak ? 1.15 : .85), out = polar(a + da, 1, 0), tint = (.84 + .32 * R()) * mix(.90, 1.08, i / n);
      if (oak) { const h = (R() - .38) * 1.1, dir = out.clone().multiplyScalar(.9).add(V3(0, h, 0)).normalize(), p = detail === 3 ? polar(a, r * .1, t.y - .2) : at(u).add(polar(a + da * 2.2, r * .20, (R() - .4) * .75)), side = turn(V3(-Math.sin(a + da), 0, Math.cos(a + da)), dir, (R() - .5) * 2.4), L = mix(.92, 1.26, R()) * cards[1] * mix(.84, 1.02, t.r / 2.25); G.card(p, dir, side, L, L * 1.04, sp, R, { droop: .12, seg: 1, c, ao: [.42, mix(.82, 1, u)], tint }); }
      else { const dn = mix(-.15, -1.35, u) + (R() - .5) * .7 + (i > n - 2 ? .9 : 0), dir = out.clone().multiplyScalar(.75).add(V3(0, dn, 0)).normalize(), p = detail === 3 ? polar(a, r * .25, t.y + .55) : at(u).add(polar(a + da * 2, r * .14, .12 + (R() - .4) * .5)), s0 = V3(-Math.sin(a + da), 0, Math.cos(a + da)), L = mix(.78, 1.15, R()) * cards[1]; G.card(p, dir, turn(s0, dir, (R() - .5) * 2.6), L, L * .98, sp, R, { droop: detail === 0 && e % 2 ? .22 : .1, seg: detail === 0 && e % 2 ? 2 : 1, c, ao: [.55, 1], tint }); }
    }
  }
  if (i === n - 1) for (let s = 0; s < [5, 4, 3, 2][detail]; s++) { const a = s * 2.4, L = 1.3 * [1, 1.08, 1.15, 1.35][detail]; G.card(polar(a, .1, t.y - (oak ? .10 : .45)), polar(a, .38, .92).normalize(), polar(a + PI / 2, 1, 0), L, L, sp, R, { c, ao: [.6, 1] }); }
  return G;
}
export function tier(sp, S, radius, list, i, detail, seed) { return (S.cone ? conifer : broad)(sp, S, radius, list[i], i, list.length, detail, rng(seed * 31 + i * 7 + detail)); }
// a pine for the hills behind the forest, 1 m tall: a few upright pictures
export function backdrop() { const G = new Leafy(), R = rng(3); for (let i = 0; i < 3; i++) G.card(V3(0, .04, 0), UP, polar(i * 1.047, 1, 0), .98, .60, 0, R, { c: V3(0, .1, 0), ao: [.45, .95], tint: .62, up: .5 }); return G; }
// what casts the shadow of a tree: the trunk and a crown of a few large pictures. Seen only as a shadow, it is hard to tell from the full tree.
export function shade(sp, S, radius, seed) {
  const G = trunk(sp, S, radius, 3, seed), R = rng(seed + 9), [y0, top, w] = [[2.3, 9.95, 4.1], [2.7, 9.7, 3.7], [2.5, 9.6, 5.0], [2.2, 9.9, 3.5]][sp], o = { c: V3(0, 5, 0) }, c = S.cone ? 4 : 5;
  for (let i = 0; i < 3; i++) G.card(V3(0, y0, 0), UP, polar(i * PI / 3 + R(), 1, 0), top - y0, w, sp, R, o);
  if (!S.cone) for (let i = 0; i < 2; i++) { const a = i * 1.7 + R(); G.card(polar(a, -w * .46, c + i * 1.8), polar(a, 1, 0), polar(a + PI / 2, 1, 0), w * .92, w * .92, sp, R, o); }
  return G;
}
