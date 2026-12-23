// Trees that can be chopped piece by piece. An untouched tree is one instance of a shared model. The first hit
// swaps it for its own small distance field, which is chipped, falls over, and splits into logs.
import * as THREE from 'three';
import { L, groundH, groundRaw, groundLayer, inShed, inYard, plantYard, inBay, roadAt, ROAD, onPath, pathX, SHED, EDGE } from './world.js';
import { LOG } from './yard.js';
import { squares } from './squares.js';
import { fbm, n3, ss, hash, rng } from './noise.js';
import { Geo, buildGeo, M4 } from './props.js';
export const CX = .085, CY = .115, Y0 = -.35;
export const SPECIES = [{ name: 'pine', bark: L.BARK, leaf: L.PINE, wood: L.WOOD, cone: true, R: .036, taper: .80, flare: .42, H: [6.5, 17.5] }, { name: 'birch', bark: L.BIRCH, leaf: L.LEAVES, wood: L.WOOD, R: .025, taper: .72, flare: .22, H: [6.2, 13.5] },
  { name: 'oak', bark: L.OBARK, leaf: L.OLEAF, wood: L.OWOOD, R: .038, taper: .70, flare: .50, H: [7.5, 13] }, { name: 'larch', bark: L.LBARK, leaf: L.LNEEDLE, wood: L.LWOOD, cone: true, R: .031, taper: .80, flare: .34, H: [8, 17] }];
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), UP = V3(0, 1, 0);
const radius = (sp, H, y) => { const s = SPECIES[sp], R = s.R * H; return Math.max(.02, R * (1 - s.taper * Math.min(1, y / H)) + R * s.flare * Math.exp(-Math.max(0, y) / .32)); };

// ---- shared models (10 m tall, scaled per tree): trunk plus separate foliage tiers
const VARIANTS = [];
function trunkGeo(sp, low, tiny) {
  const G = new Geo(), R = rng(11 + sp), k = tiny ? 3 : low ? 5 : 9, S_ = SPECIES[sp], top = S_.cone ? 9.5 : 7.6, ys = tiny ? [-.4, top] : low ? [-.4, .5, 3, top] : [-.4, 0, .25, .6, 1.3, 2.6, 4.5, 7, 9.7], ring = ys.map(y => [...Array(k)].map((_, i) => { const a = i / k * 6.28318, r = radius(sp, 10, y) * (.95 + .10 * R()); return V3(Math.cos(a) * r, y, Math.sin(a) * r); }));
  for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < k; i++) { const q = (i + 1) % k, a = ring[j][i], b = ring[j][q], c = ring[j + 1][q], d = ring[j + 1][i], u = i / k * 2, w = (i + 1) / k * 2, t = .9 + R() * .2, v = p => p.y * .55; G.tri([a, d, c], SPECIES[sp].bark, [[u, v(a)], [u, v(d)], [w, v(c)]], 1, t); G.tri([a, c, b], SPECIES[sp].bark, [[u, v(a)], [w, v(c)], [w, v(b)]], 1, t); }
  if (S_.cone && !low) for (let i = 0; i < 9; i++) { const y = 1.7 + R() * 1.9, a = R() * 6.283, l = .35 + R() * .5; G.add(new THREE.ConeGeometry(.028, l, 4), M4(Math.cos(a) * (radius(sp, 10, y) + l * .42), y + .03, Math.sin(a) * (radius(sp, 10, y) + l * .42), 0, -a, -Math.PI / 2 - .15), S_.bark, 1, { tint: .7, R }); }
  return G;
}
function pineTier(G, y, r, h, R, k, leaf) {
  const tip = V3(0, y + h, 0), mid = V3(0, y + h * .22, 0), off = R() * 6.283, o = []; for (let i = 0; i < k * 2; i++) { const a = off + i / (k * 2) * 6.28318, e = i % 2 ? .70 + R() * .1 : .95 + R() * .22; o.push(V3(Math.cos(a) * r * e, y - (i % 2 ? -.10 : .10) * r - R() * .08 * r, Math.sin(a) * r * e)); }
  for (let i = 0; i < k * 2; i++) { const a = o[i], b = o[(i + 1) % (k * 2)], t = .82 + R() * .36; G.tri([b, a, tip], leaf, [[b.x * .5, b.z * .5], [a.x * .5, a.z * .5], [a.x * .5 + .2, a.z * .5 + .9]], 1, [t * 1.25, t * 1.25, t * .62]); if (k > 6) G.tri([a, b, mid], leaf, [[a.x * .5, a.z * .5], [b.x * .5, b.z * .5], [0, 0]], .8, .8); }
}
function birchBlob(G, y, r, R, det, leaf) {
  const g = det < 0 ? new THREE.OctahedronGeometry(1, 0) : new THREE.IcosahedronGeometry(1, det), a = R() * 6.283, d = r * .42, q = g.attributes.position, J = {}; for (let i = 0; i < q.count; i++) { const p = V3().fromBufferAttribute(q, i), k = p.toArray().map(v => v.toFixed(2)).join(); J[k] = J[k] || .80 + R() * .42; q.setXYZ(i, p.x * J[k], p.y * J[k], p.z * J[k]); }
  G.add(g, M4(Math.cos(a) * d, y, Math.sin(a) * d, 0, R() * 6, 0, r, r * .78, r), leaf, .55, { vary: .35, R, tint: .92 });
}
export function tierList(sp) { if (sp === 2) return [[3.9, 1.5], [5.0, 2.05], [6.1, 2.25], [7.2, 1.95], [8.3, 1.35]].map(([y, r]) => ({ y, r, h: r })); if (sp === 3) return [...Array(8)].map((_, i) => ({ y: 2.9 + i * .84, r: 1.6 - i * .165, h: 1.5 - i * .02 })); return sp === 0 ? [...Array(8)].map((_, i) => ({ y: 3.05 + i * .82, r: 1.95 - i * .205, h: 1.85 - i * .05 })) : [[3.9, 1.05], [4.9, 1.45], [5.9, 1.6], [6.9, 1.5], [7.9, 1.25], [8.9, .95]].map(([y, r]) => ({ y, r, h: r })); }
for (let sp = 0; sp < SPECIES.length; sp++) for (let v = 0; v < 2; v++) VARIANTS.push({ sp, seed: 40 + sp * 10 + v });
export const pieceBuf = G => buildGeo(G.p, G.n, G.u, G.d);
function makeVariant(v) { const { cone, leaf } = SPECIES[v.sp], R = rng(v.seed), T = trunkGeo(v.sp), all = new Geo(), tiers = tierList(v.sp).map(t => { const G = new Geo(); if (cone) pineTier(G, t.y, t.r * (.92 + R() * .16), t.h, R, 9, leaf); else birchBlob(G, t.y, t.r, R, 1, leaf); return G; }); for (const G of [T, ...tiers]) for (const k of 'pnud') for (const x of G[k]) all[k].push(x); v.full = pieceBuf(all); v.tiers = tiers.map(pieceBuf);
  const Q = rng(v.seed), F = trunkGeo(v.sp, true), L_ = tierList(v.sp); if (cone) for (let i = 0; i < 8; i += 1.4) { const t = L_[Math.round(i)]; pineTier(F, t.y, t.r * 1.02, t.h * 1.12, Q, 5, leaf); } else for (const t of L_) birchBlob(F, t.y, t.r * 1.08, Q, 0, leaf); v.low = pieceBuf(F);
  const E = trunkGeo(v.sp, true, true), S = rng(v.seed); if (cone) for (const i of [0, 3, 6]) pineTier(E, L_[i].y, L_[i].r * 1.05, L_[i].h * (i === 6 ? 1.2 : 1.9), S, 4, leaf); else for (const i of [0, 2, 4]) birchBlob(E, L_[i].y + .35, L_[i].r * 1.2, S, -1, leaf); v.far = pieceBuf(E); }      // the same tree with a third of the triangles, for the distance

// ---- one tree
let NEXT = 0;
class Tree {
  constructor(x, z, sp, H, yaw, vi, w = 1) { this.id = NEXT++; this.x = x; this.z = z; this.y = groundH(x, z) - .08; this.sp = sp; this.H = H; this.yaw = yaw; this.vi = vi; this.w = w; this.R = this.rad(.5); this.digs = []; this.f = null; this.bodies = null; }
  rad(y) { return Math.max(.02, radius(this.sp, this.H, y) * this.w); }      // trunk radius at a height
  field() {
    if (this.f) return; const w = this.rad(0) + .16, N = this.N = Math.ceil(2 * w / CX) + 2, M = this.M = Math.ceil((this.H * .985 - Y0) / CY) + 2, f = this.f = new Float32Array(N * N * M); this.o = -(N - 1) / 2 * CX; this.A0 = new Uint16Array(M); this.A = new Uint16Array(M); this.cut = new Uint8Array(N * N * M);
    for (let j = 0; j < M; j++) { const y = Y0 + j * CY, r = this.rad(y); for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) { const x = this.o + i * CX, z = this.o + k * CX, a = Math.atan2(z, x); let d = r - Math.hypot(x, z); d += SPECIES[this.sp].cone || this.sp === 2 ? .022 * n3(Math.cos(a) * 3.1 + this.id, y * 1.3, Math.sin(a) * 3.1) + (y < .5 ? .05 * (1 - Math.max(0, y) * 2) * Math.cos(a * 5 + this.id) : 0) : .01 * n3(Math.cos(a) * 2, y, Math.sin(a) * 2); if (y > this.H * .975) d = Math.min(d, this.H * .975 - y); f[i + N * (k + N * j)] = Math.max(-.3, Math.min(.3, d)); if (d > 0) this.A0[j]++; } }
    this.A.set(this.A0); for (const q of this.digs) this.carve(q);
  }
  at(x, y, z) { if (!this.f) return y < Y0 || y > this.H ? -.3 : this.rad(y) - Math.hypot(x, z); const N = this.N, a = (x - this.o) / CX, b = (y - Y0) / CY, c = (z - this.o) / CX, i = Math.floor(a), j = Math.floor(b), k = Math.floor(c); if (i < 0 || j < 0 || k < 0 || i >= N - 1 || k >= N - 1 || j >= this.M - 1) return -.3; const u = a - i, v = b - j, w = c - k, f = this.f, o = i + N * (k + N * j), p = o + N * N, L_ = q => (f[q] * (1 - u) + f[q + 1] * u) * (1 - w) + (f[q + N] * (1 - u) + f[q + N + 1] * u) * w; return L_(o) * (1 - v) + L_(p) * v; }
  carve([px, py, pz, r]) {
    const N = this.N, f = this.f, R = r * 1.4 + CX, j0 = Math.max(0, Math.floor((py - R - Y0) / CY)), j1 = Math.min(this.M - 1, Math.ceil((py + R - Y0) / CY)); let n = 0; const seed = Math.round(px * 97 + pz * 53 + py * 31);
    for (let j = j0; j <= j1; j++) for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) { const o = i + N * (k + N * j), x = this.o + i * CX - px, y = Y0 + j * CY - py, z = this.o + k * CX - pz, d = Math.sqrt(x * x + y * y * 1.9 + z * z) - r * (1 + .30 * (hash(i + seed, j, k) - .5)); if (d < f[o]) { if (f[o] > 0 && d <= 0) { n++; this.A[j]--; } f[o] = Math.max(-.3, d); if (d < .06) this.cut[o] = 1; } } return n;
  }
  sever(j) { const N = this.N; for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) { const h = Math.floor(hash(i + j, k, this.id) * 2.4); for (let q = 0; q <= h; q++) { if (j + q >= this.M) break; const o = i + N * (k + N * (j + q)); if (this.f[o] > 0) this.A[j + q]--; this.f[o] = Math.min(this.f[o], -.04); this.cut[o] = 1; } if (j > 0) this.cut[o_(i, k, j - 1, N)] = 1; } }
  // closest wood to a point inside a notch
  nearest(x, y, z, s, b) { const { N, f, o: O } = this, j = Math.round((y - Y0) / CY); let m = 1e9, r = null; for (let q = Math.max(b.lo, j - 1); q <= Math.min(b.hi, j + 1); q++) for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) if (f[i + N * (k + N * q)] > 0) { const X = O + i * CX, Yy = Y0 + q * CY, Z = O + k * CX, d = (X - x) ** 2 + (Z - z) ** 2 + (Yy - y) ** 2; if (d < m) { m = d; r = V3(X, Yy, Z); } } return r; }
  // surface nets over layers lo..hi
  mesh(lo, hi, c0 = lo - 1, c1 = hi + 1) {       // only the part between layers c0 and c1
    const { N, f, o: O, M } = this, S = N + 1, H = c1 - c0 + 2, idx = new Int32Array(S * S * H).fill(-1), vs = [], pos = [], nor = [], uv = [], dat = [], bark = SPECIES[this.sp].bark, rr = []; let nv = 0; const g = (i, j, k) => i < 0 || k < 0 || i >= N || k >= N || j < lo || j > hi || j >= M || j < 0 ? -.05 : f[i + N * (k + N * j)], id = (i, j, k) => (i + 1) + S * ((k + 1) + S * (j - c0 + 1)), c = new Float32Array(8);
    for (let j = Math.max(lo - 1, c0 - 1); j < c1; j++) for (let k = -1; k < N; k++) for (let i = -1; i < N; i++) { let m = 0; for (let q = 0; q < 8; q++) { c[q] = g(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2)); if (c[q] > 0) m |= 1 << q; } if (!m || m === 255) continue; let x = 0, y = 0, z = 0, n = 0; for (const [a, b] of EDGES) { if ((m >> a & 1) === (m >> b & 1)) continue; const t = c[a] / (c[a] - c[b]); x += (a & 1) + t * ((b & 1) - (a & 1)); y += (a >> 1 & 1) + t * ((b >> 1 & 1) - (a >> 1 & 1)); z += (a >> 2) + t * ((b >> 2) - (a >> 2)); n++; } const J = .22; idx[id(i, j, k)] = nv++; vs.push(O + (i + x / n + (hash(i, j, k) - .5) * J) * CX, Y0 + (j + y / n + (hash(i + 9, j, k) - .5) * J) * CY, O + (k + z / n + (hash(i, j + 7, k) - .5) * J) * CX); }
    const isCut = (x, y, z) => { const i = Math.round((x - O) / CX), j = Math.round((y - Y0) / CY), k = Math.round((z - O) / CX); return i < 0 || k < 0 || i >= N || k >= N || j < 0 || j >= M ? 0 : this.cut[i + N * (k + N * j)]; };
    const tri = (a, b, d) => { const P = [a, b, d].map(q => [vs[q * 3], vs[q * 3 + 1], vs[q * 3 + 2]]), e = P[1].map((v, q) => v - P[0][q]), h = P[2].map((v, q) => v - P[0][q]); let n = [e[1] * h[2] - e[2] * h[1], e[2] * h[0] - e[0] * h[2], e[0] * h[1] - e[1] * h[0]]; const l = Math.hypot(...n); if (l < 1e-8) return; n = n.map(v => v / l); const mx = (P[0][0] + P[1][0] + P[2][0]) / 3, my = (P[0][1] + P[1][1] + P[2][1]) / 3, mz = (P[0][2] + P[1][2] + P[2][2]) / 3, R = this.rad(my), dist = Math.hypot(mx, mz), side = Math.abs(n[1]) < .62, isB = dist > R - (isCut(mx - n[0] * .03, my - n[1] * .03, mz - n[2] * .03) ? .035 : .11) && side && n[0] * mx + n[2] * mz > 0, lay = isB ? bark : Math.abs(n[1]) > .72 ? L.RINGS : L.WOOD, t = .9 + .2 * hash(mx * 90, my * 90, mz * 90), a0 = Math.atan2(P[0][2], P[0][0]);
      for (const p of P) { pos.push(...p); nor.push(...n); if (isB) { let an = Math.atan2(p[2], p[0]); while (an - a0 > 3.2) an -= 6.28318; while (a0 - an > 3.2) an += 6.28318; uv.push(an / 3.14159, p[1] * .55); } else if (lay === L.RINGS) uv.push(.5 + p[0] / (R * 2.15), .5 + p[2] / (R * 2.15)); else uv.push((Math.abs(n[0]) > Math.abs(n[2]) ? p[2] : p[0]) * 1.6, p[1] * .8); dat.push(lay, 1, t * (isB ? 1 : 1.04)); } };
    const quad = (a, b, d, e, flip) => { if (a < 0 || b < 0 || d < 0 || e < 0) return; if (flip) [b, e] = [e, b]; tri(a, b, d); tri(a, d, e); };
    for (let j = c0; j < c1; j++) for (let k = -1; k < N; k++) for (let i = -1; i < N; i++) { const s = g(i, j, k) > 0; if (k >= 0 && j >= lo && s !== g(i + 1, j, k) > 0) quad(idx[id(i, j - 1, k - 1)], idx[id(i, j, k - 1)], idx[id(i, j, k)], idx[id(i, j - 1, k)], !s); if (i >= 0 && k >= 0 && s !== g(i, j + 1, k) > 0) quad(idx[id(i - 1, j, k - 1)], idx[id(i - 1, j, k)], idx[id(i, j, k)], idx[id(i, j, k - 1)], !s); if (i >= 0 && j >= lo && s !== g(i, j, k + 1) > 0) quad(idx[id(i - 1, j - 1, k)], idx[id(i, j - 1, k)], idx[id(i, j, k)], idx[id(i - 1, j, k)], !s); }
    return buildGeo(pos, nor, uv, dat);
  }
}
const o_ = (i, k, j, N) => i + N * (k + N * j), EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], yOf = j => Y0 + j * CY;
export const BUF = .35;                // how far from a cutting line a log still counts
const SPAN = 24, LINE_MAT = [0xffb020, 0x5dff6a].map(color => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })), BAND_MAT = [0xffc860, 0x5dff6a].map(color => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: .20, depthWrite: false }));
const COUNT = 3000, FIRST = 1050, OLD_H = [[8, 13], [7.5, 10.5]];      // trees in the forest; the heights before trees differed so much
const NECK = .42;                   // a cut gives way when less than this share of the wood is left

export class Forest {
  constructor(scene, mat, ev) { this.scene = scene; this.mat = mat; this.ev = ev; this.trees = []; this.active = []; this.moving = false; this.plant(); }
  plant() {
    VARIANTS.forEach(makeVariant); const R = rng(2024), grid = new Map(), cell = (x, z) => Math.floor(x / 4) + ',' + Math.floor(z / 4);
    const clear = (x, z, d) => { for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const t of grid.get(cell(x + a * 4, z + b * 4)) || []) if (Math.hypot(t.x - x, t.z - z) < d) return false; return true; };
    const add = (x, z, sp, H) => { const t = new Tree(x, z, sp, H, R() * 6.283, sp * 2 + (R() < .5 ? 0 : 1)); this.trees.push(t); const k = cell(x, z); grid.set(k, [...(grid.get(k) || []), t]); };
    add(-9.5, 5.5, 0, 9.5); add(7.2, 2.2, 1, 8.5); add(-13, 3.2, 0, 11); add(9.6, 6.5, 0, 10); add(-5.2, 10.5, 1, 9);      // a few right by the start
    for (let i = 0; i < 9000 && this.trees.length < 420; i++) { const a = R() * 6.283, r = 13 + 86 * Math.sqrt(R()), x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.hypot(x, z + 4) < 14.5 || inShed(x, z, 3.5) || (x > -19.4 && x < -11 && z > -11 && z < 1.8) || (z > 0 && z < 36 && Math.abs(x - 1.6 * Math.sin((z + 4) * .13)) < 3.2) || fbm(x / 20, 5, z / 20, 2) < -.20 || !clear(x, z, 3.1)) continue; const sp = fbm(x / 24 + 50, 5, z / 24, 2) > .12 || R() < .08 ? 1 : 0, h = OLD_H[sp]; add(x, z, sp, h[0] + (h[1] - h[0]) * R()); }
    for (const t of this.trees) if (plantYard(t.x, t.z, 1.9)) { t.moved = true; for (let k = 0; k < 400; k++) { const a = k * 2.4, r = 3 + k * .12, x = t.x + Math.cos(a) * r, z = t.z + Math.sin(a) * r; if (plantYard(x, z, 2.5) || inShed(x, z, 3.5) || (z > -4 && z < 40 && Math.abs(x - pathX(z)) < 4.5) || this.trees.some(o => o !== t && Math.hypot(o.x - x, o.z - z) < 2.9)) continue; t.x = x; t.z = z; t.y = groundH(x, z) - .08; break; } }      // make room for the yard
    // every tree gets its own height and thickness; the first ones keep the old size where a saved game has already cut them
    const Z = rng(77), size = t => { const [a, b] = SPECIES[t.sp].H, u = Z(), v = Z(); t.H = a + (b - a) * (u < .3 ? u * .9 : u < .75 ? .27 + (u - .3) * .7 : .585 + (u - .75) * 1.66); t.w = Math.min(.68 + 1.0 * v ** 1.5, t.sp ? 1.35 : .47 / (SPECIES[0].R * t.H)); t.R = t.rad(.5); };
    this.trees.forEach((t, i) => { t.old = [t.H, t.w]; if (i > 4) size(t); });
    let gap = 1.75; const near = (x, z, R_) => { for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const t of cells.get(cell(x + a * 4, z + b * 4)) || []) if (Math.hypot(t.x - x, t.z - z) < gap + t.R + R_) return true; return false; }, cells = new Map(), put = t => { const k = cell(t.x, t.z); cells.set(k, [...(cells.get(k) || []), t]); }; this.trees.forEach(put);
    for (let i = 0; i < 90000 && this.trees.length < COUNT; i++) { if (this.trees.length === FIRST) gap = 1.2;      // the first ones stay where saved games know them, the rest fill the gaps
      const a = Z() * 6.283, r = 11 + 88 * Math.sqrt(Z()), x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.hypot(x, z + 4) < 13 || inShed(x, z, 3.5) || plantYard(x, z, 3) || (z > -4 && z < 40 && Math.abs(x - pathX(z)) < 3) || fbm(x / 20, 5, z / 20, 2) < (gap > 1.5 ? -.36 : -.46)) continue; const sp = fbm(x / 24 + 50, 5, z / 24, 2) > .12 || Z() < .12 ? 1 : 0, t = new Tree(x, z, sp, 10, Z() * 6.283, sp * 2 + (Z() < .5 ? 0 : 1)); size(t); if (near(x, z, t.R)) { NEXT--; continue; } this.trees.push(t); put(t); }
    this.convert(); this.clearRoad(cells, put, size, Z);
    this.chunks = []; VARIANTS.forEach((v, i) => { for (const list of squares(this.trees.filter(t => t.vi === i && !t.gone), 25)) { const m = new THREE.InstancedMesh(v.full, this.mat, list.length), low = new THREE.InstancedMesh(v.low, this.mat, list.length), tiny = new THREE.InstancedMesh(v.far, this.mat, list.length); low.instanceMatrix = tiny.instanceMatrix = m.instanceMatrix; list.forEach((t, k) => { t.slot = k; t.inst = m; m.setMatrixAt(k, this.base(t)); }); for (const o of [m, low, tiny]) { o.castShadow = o.receiveShadow = true; o.computeBoundingSphere(); o.visible = o === m; this.scene.add(o); } this.chunks.push({ lod: [m, low, tiny], at: 0, x: list.reduce((s, t) => s + t.x, 0) / list.length, z: list.reduce((s, t) => s + t.z, 0) / list.length }); } });
  }
  // groves of oak and larch among the pines and birches. Trees already cut in an older save stay what they were.
  convert() { this.trees.forEach((t, i) => { if (i >= 5) this.kind(t, i); }); }
  kind(t, i) {
    const a = fbm(t.x / 19 + 90, 5, t.z / 19, 2) + .5 * (hash(i, 7, 1) - .5), sp = t.sp === 0 && a > .20 ? 3 : t.sp === 1 && a < -.06 ? 2 : t.sp === 0 && a < -.40 ? 2 : t.sp; if (sp === t.sp) return;
    t.was = [t.H, t.w, t.sp, t.vi]; const [lo, hi] = SPECIES[sp].H, u = hash(i, 3, 5), v = hash(i, 11, 2); t.sp = sp; t.vi = sp * 2; t.H = lo + (hi - lo) * u; t.w = Math.min(.68 + .9 * v ** 1.5, .47 / (SPECIES[sp].R * t.H)); t.R = t.rad(.5);
  }
  // the road and the selling bay take the place of some trees. They keep their number, because saved games count on it, and new ones grow elsewhere.
  clearRoad(cells, put, size, Z) {
    const taken = (x, z, m) => roadAt(x, z) < ROAD.half + m || inBay(x, z, m); let gone = 0; for (const t of this.trees) if (taken(t.x, t.z, 1.9)) { t.gone = true; t.bodies = []; gone++; } const n0 = this.trees.length;
    for (let i = 0; i < 60000 && this.trees.length < n0 + gone; i++) {
      const a = Z() * 6.283, r = 16 + 83 * Math.sqrt(Z()), x = Math.cos(a) * r, z = Math.sin(a) * r, k = [Math.floor(x / 4), Math.floor(z / 4)]; if (inShed(x, z, 4) || taken(x, z, 2.4) || plantYard(x, z, 3) || (z > -4 && z < 40 && Math.abs(x - pathX(z)) < 3)) continue; let ok = true; for (let p = -1; p < 2; p++) for (let q = -1; q < 2; q++) for (const t of cells.get((k[0] + p) + ',' + (k[1] + q)) || []) if (!t.gone && Math.hypot(t.x - x, t.z - z) < 1.35 + t.R) ok = false; if (!ok) continue;
      const t = new Tree(x, z, fbm(x / 24 + 50, 5, z / 24, 2) > .12 ? 1 : 0, 10, Z() * 6.283, 0); t.vi = t.sp * 2 + (Z() < .5 ? 0 : 1); size(t); this.kind(t, this.trees.length); this.trees.push(t); put(t);
    }
  }
  // squares of forest further away use simpler and simpler models
  detail(p) { let any = false; for (const c of this.chunks) { const d = Math.hypot(c.x - p.x, c.z - p.z), at = d > (c.at > 1 ? 52 : 56) ? 2 : d > (c.at > 0 ? 25 : 28) ? 1 : 0; if (at !== c.at) { c.lod[c.at].visible = false; c.lod[at].visible = true; c.at = at; any = true; } } return any; }
  base(t) { return M4(t.x, t.y, t.z, 0, t.yaw, 0, t.H / 10 * t.w, t.H / 10, t.H / 10 * t.w); }
  activate(t) {
    if (t.bodies) return; t.field(); const m = t.inst; m.setMatrixAt(t.slot, new THREE.Matrix4().makeScale(0, 0, 0)); m.instanceMatrix.needsUpdate = true; t.bodies = []; this.active.push(t); const b = this.body(t, 0, t.M - 1, 'stand', tierList(t.sp).map((_, i) => i)); b.g.position.set(t.x, t.y, t.z); b.g.quaternion.setFromAxisAngle(UP, t.yaw);
  }
  body(t, lo, hi, state, tiers) {
    const b = { t, lo, hi, state, g: new THREE.Group(), tiers: [], parts: [], lines: [], time: 0 }; for (let c = lo - 1; c < hi + 1; c += SPAN) { const e = Math.min(hi + 1, c + SPAN), m = new THREE.Mesh(t.mesh(lo, hi, c, e), this.mat); m.castShadow = m.receiveShadow = true; b.g.add(m); b.parts.push({ m, c, e }); } const s = t.H / 10, L_ = tierList(t.sp);
    for (const i of tiers) { const m = new THREE.Mesh(VARIANTS[t.vi].tiers[i], this.mat); m.scale.set(s * t.w, s, s * t.w); m.castShadow = m.receiveShadow = true; b.g.add(m); b.tiers.push({ i, m, y: L_[i].y * s, r: L_[i].r * s * t.w, h: L_[i].h * s, hp: 2 }); } this.scene.add(b.g); t.bodies.push(b); return b;
  }
  remove(b) { this.scene.remove(b.g); this.unmark(b); for (const p of b.parts) p.m.geometry.dispose(); b.t.bodies.splice(b.t.bodies.indexOf(b), 1); }
  // nearest wood along a ray: {t, tree, body, local point, local direction, tier}
  raycast(o, d, max) {
    let best = null; const O = V3(...o), D = V3(...d), lo = V3(), ld = V3();
    for (const t of this.trees) {
      if (t.bodies ? !t.bodies.length : Math.hypot(t.x - o[0], t.z - o[2]) > max + 1.2) continue;
      for (const b of t.bodies || [null]) {
        if (b) { if (b.state === 'fall' || b.state === 'pick' || b.g.position.distanceTo(O) > max + t.H + 1) continue; lo.copy(O).sub(b.g.position).applyQuaternion(Q.copy(b.g.quaternion).invert()); ld.copy(D).applyQuaternion(Q); } else { lo.set(o[0] - t.x, o[1] - t.y, o[2] - t.z).applyAxisAngle(UP, -t.yaw); ld.copy(D).applyAxisAngle(UP, -t.yaw); }
        const y0 = b ? yOf(b.lo) : Y0, y1 = b ? yOf(b.hi) : t.H, lim = best ? best.t : max; let gap = null, near = 1e9, solid = false;
        if (b && b.state === 'lie') for (const f of b.tiers) { const c = lo.clone().sub(V3(0, f.y + f.h * .3, 0)), q = c.dot(ld), e = c.lengthSq() - (f.r * .62) ** 2, h = q * q - e; if (h > 0) { const s = Math.max(.05, -q - Math.sqrt(h)); if (-q + Math.sqrt(h) > 0 && s < (best ? best.t : max)) best = { t: s, tree: t, body: b, tier: f, l: lo.clone().addScaledVector(ld, s) }; } }
        for (let s = 0; s < lim; s += .035) { const y = lo.y + ld.y * s; if (y < y0 || y > y1) continue; const x = lo.x + ld.x * s, z = lo.z + ld.z * s; const q = x * x + z * z; if (q > 1.2) continue; if (b && q < near && q < (t.rad(y) * .95) ** 2) { near = q; gap = [x, y, z, s]; } if (t.at(x, y, z) > 0) { if (gap && b.state === 'stand' && s - gap[3] > .15) break;      // seen through the notch: keep cutting where the trunk is thinnest, not the stump behind it
          if (!best || s < best.t) best = { t: s, tree: t, body: b, l: V3(x, y, z), ld: ld.clone() }; solid = true; break; } }
        if (gap && !solid && (!best || gap[3] < best.t)) { const c = t.nearest(...gap, b); if (c) best = { t: gap[3], tree: t, body: b, l: c, ld: c.clone().sub(A.set(gap[0], gap[1], gap[2])).normalize() }; }   // looking through a hole: take the wood beside it
      }
    } return best;
  }
  // one axe blow. from = player position, used to pick which way a tree falls
  chop(h, r, from, always, saw) {
    const t = h.tree; if (h.body && h.body.state !== 'stand') r *= saw ? 1.1 : 1.35; if (h.tier) { h.tier.hp--; if (h.tier.hp <= 0 || r > .3) { this.burst(h.body, h.tier); return { leaf: 2 }; } return { leaf: 1 }; }
    let b = h.body; if (!b) { this.activate(t); b = t.bodies[0]; } const dig = [h.l.x + h.ld.x * r * .35, h.l.y + (t.alt = -(t.alt || 1)) * .035, h.l.z + h.ld.z * r * .35, r].map(v => Math.round(v * 1000) / 1000); if (b.state === 'lie') dig[1] = Math.round((h.l.y + h.ld.y * r * .35 + t.alt * .03) * 1000) / 1000; else dig[1] = Math.max(.3, dig[1]);
    if (saw) dig[1] = Math.round((b.state === 'stand' ? Math.max(.3, h.l.y) : h.l.y) * 1000) / 1000; let n = t.carve(dig); if (n) t.digs.push(dig); for (let i = 0; i < 3 && n < 3; i++) { const c = t.nearest(dig[0], dig[1], dig[2], 0, b); if (!c) break; const q = [c.x, c.y, c.z, r].map(v => Math.round(v * 1000) / 1000); n += t.carve(q); t.digs.push(q); }        // never waste a blow on a splinter that is already gone
    let cut = -1, m = NECK, j0 = Math.round((dig[1] - Y0) / CY); for (let j = Math.max(b.lo + 1, j0 - 4); j <= Math.min(b.hi - 1, j0 + 4); j++) if (t.A0[j]) { const q = t.A[j] / t.A0[j]; if (q < m || (t.A[j] < 3 && cut < 0)) { m = q; cut = j; } } if (always) cut = Math.max(b.lo + 1, Math.min(b.hi - 1, j0));
    if (cut < 0) { this.remesh(b, j0, Math.ceil(r * 1.4 / CY) + 3); return { n, wood: 1 }; } return { n, wood: 1, broke: this.split(b, cut, from) };
  }
  remesh(b, j, w) { for (const p of b.parts) if (j + w >= p.c && j - w <= p.e) { p.m.geometry.dispose(); p.m.geometry = b.t.mesh(b.lo, b.hi, p.c, p.e); } }
  split(b, cut, from) {
    const t = b.t, was = b.state, ratioDir = this.fallDir(t, b, from), y = yOf(cut); t.sever(cut); t.digs.push(['s', cut]); const up = b.tiers.filter(f => f.y >= y).map(f => f.i), dn = b.tiers.filter(f => f.y < y).map(f => f.i), p = b.g.position.clone(), q = b.g.quaternion.clone(), { lo, hi } = b; this.remove(b);
    const A = this.body(t, lo, cut - 1, was, dn), B = this.body(t, cut, hi, was, up); for (const c of [A, B]) { c.g.position.copy(p); c.g.quaternion.copy(q); }
    if (was === 'stand') { if (yOf(hi) - y < 1.6 && !up.length) { this.pick(B); this.ev.cut(0, yOf(hi) - y); return 'log'; } B.state = 'fall'; B.th = 0; B.om = .10; B.q0 = q; B.dir = ratioDir; B.axis = V3().crossVectors(UP, ratioDir).normalize(); const ld = ratioDir.clone().applyQuaternion(q.clone().invert()); B.hl = V3(ld.x * t.R * .7, y, ld.z * t.R * .7); B.hw = B.hl.clone().applyQuaternion(q).add(p); this.moving = true; return 'fall'; }
    const u = V3(0, 1, 0).applyQuaternion(q); let good = 0, short = 0; for (const [c, s] of [[A, -1], [B, 1]]) { const len = this.length(c); if (len < LOG - BUF) { this.pick(c); if (c.hi < t.M - 5) short = len; } else { if (len <= LOG + BUF) good++; this.rest(c, u, .06 * s, .25); } } this.ev.cut(good, short); return 'log';
  }
  fallDir(t, b, from) {
    const a0 = Math.atan2(t.z - from.z, t.x - from.x); let best = null, bs = 1e9; for (const da of [0, .25, -.25, .5, -.5, .8, -.8, 1.1, -1.1, 1.5, -1.5]) { let s = Math.abs(da) * 1.2; const c = Math.cos(a0 + da), e = Math.sin(a0 + da); for (let r = 1; r < t.H + 1; r += .8) { const x = t.x + c * r, z = t.z + e * r; if (inShed(x, z, 1.6)) s += 6; else if (inYard(x, z, .3)) s += 2; for (const o of this.trees) if (o !== t && (!o.bodies || o.bodies.some(q => q.state === 'stand' && q.hi > 20)) && Math.hypot(o.x - x, o.z - z) < 1) s += .5; } if (s < bs) { bs = s; best = V3(c, 0, e); } } return best;
  }
  rest(b, u, shift, dur) {          // work out where a log lies on the ground and glide there
    const t = b.t, y0 = yOf(b.lo), y1 = yOf(b.hi), mid = (y0 + y1) / 2, len = y1 - y0, d = V3(u.x, 0, u.z).normalize(), c = V3(0, mid, 0).applyQuaternion(b.g.quaternion).add(b.g.position); c.x += d.x * shift; c.z += d.z * shift;
    const e = len * .42, g = s => groundH(c.x + d.x * s, c.z + d.z * s) + Math.max(.05, t.rad(Math.max(.8, mid + s))) * .92; let a = g(-e), z = g(e); const sag = g(0) - (a + z) / 2; if (sag > 0) { a += sag; z += sag; } const dir = d.clone().multiplyScalar(2 * e).setY(z - a).normalize(), q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0).applyQuaternion(b.g.quaternion), dir).multiply(b.g.quaternion); c.y = (a + z) / 2; b.state = 'lie'; b.mv = { p0: b.g.position.clone(), q0: b.g.quaternion.clone(), q1: q, p1: c.sub(V3(0, mid, 0).applyQuaternion(q)), t: 0, dur }; this.moving = true;
  }
  pick(b) { b.state = 'pick'; b.time = 0; b.p0 = null; for (const f of [...b.tiers]) this.burst(b, f); this.moving = true; }
  burst(b, f) { b.g.updateMatrixWorld(); const c = V3(0, f.y + f.h * .3, 0).applyMatrix4(b.g.matrixWorld); b.g.remove(f.m); b.tiers.splice(b.tiers.indexOf(f), 1); this.ev.leaves(c, f.r, b.t.sp); }
  length(b) { return (b.hi - b.lo) * CY; }
  // a trunk at rest is either a finished log, waste, or long enough to get cutting lines
  settle(b) { const n = this.length(b); if (n < LOG - BUF) { this.pick(b); return; } if (n <= LOG + BUF) { b.state = 'log'; return; } this.marks(b); }
  marks(b) { this.unmark(b); const t = b.t, y0 = yOf(b.lo), y1 = yOf(b.hi); for (let y = y0 + LOG; y < y1 - .25; y += LOG) { const r = t.rad(y) + .025, r1 = t.rad(y - BUF) + .02, r2 = t.rad(y + BUF) + .02, l = new THREE.Mesh(new THREE.CylinderGeometry(r + .012, r + .012, .055, 16, 1, true), LINE_MAT[0]), w = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, BUF * 2, 16, 1, true), BAND_MAT[0]); l.position.y = w.position.y = y; b.g.add(l, w); b.lines.push({ y, l, w }); } }
  unmark(b) { for (const q of b.lines) for (const m of [q.l, q.w]) { b.g.remove(m); m.geometry.dispose(); } b.lines = []; }
  highlight(b, y) { for (const t of this.active) for (const c of t.bodies) for (const q of c.lines) { const on = c === b && Math.abs(q.y - y) <= BUF ? 1 : 0; q.l.material = LINE_MAT[on]; q.w.material = BAND_MAT[on]; } }
  get lying() { return this.active.some(t => t.bodies.some(b => b.lines.length)); }
  // finished logs from trees, for picking up
  logs() { const o = []; for (const t of this.active) for (const b of t.bodies) if (b.state === 'log') o.push({ b, p: V3(0, yOf((b.lo + b.hi) / 2), 0).applyQuaternion(b.g.quaternion).add(b.g.position), sp: t.sp }); return o; }
  update(dt, player) {
    if (!this.moving) return false; let any = false;
    for (const t of this.active) for (const b of [...t.bodies]) {
      if (b.state === 'fall') { any = true; b.om += (.16 + 1.75 * Math.sin(b.th)) * dt * Math.min(1.3, 9 / t.H + .2); b.th += b.om * dt; b.g.quaternion.setFromAxisAngle(b.axis, b.th).multiply(b.q0); b.g.position.copy(b.hl).applyQuaternion(b.g.quaternion).multiplyScalar(-1).add(b.hw); let hit = b.th > 1.9; for (let y = yOf(b.lo) + 1; !hit && y < t.H; y += .7) { P.set(0, y, 0).applyQuaternion(b.g.quaternion).add(b.g.position); if (P.y < groundH(P.x, P.z) + t.rad(y) * .6) hit = true; } if (hit) { const c = V3(0, t.H * .6, 0).applyMatrix4(b.g.matrixWorld); this.rest(b, b.dir, .38, .42); for (const f of [...b.tiers]) this.burst(b, f); this.ev.thud(c, t, b); } }
      else if (b.mv) { any = true; const m = b.mv; m.t = Math.min(1, m.t + dt / m.dur); const k = m.t * m.t * (3 - 2 * m.t), bo = Math.sin(m.t * Math.PI) * .10 * (m.dur > .3 ? 1 : .3); b.g.position.lerpVectors(m.p0, m.p1, k); b.g.position.y += bo; b.g.quaternion.slerpQuaternions(m.q0, m.q1, k); if (m.t >= 1) { b.mv = null; this.settle(b); any = true; this.ev.settled(b); } }
      else if (b.state === 'pick') { any = true; b.time += dt; const mid = yOf((b.lo + b.hi) / 2); C.set(0, mid, 0).applyQuaternion(b.g.quaternion).add(b.g.position); if (!b.v) b.v = V3((hash(b.lo, t.id, 1) - .5) * 1.4, 2.2, (hash(b.lo, t.id, 2) - .5) * 1.4); if (b.time < .55) { b.v.y -= 9 * dt; C.addScaledVector(b.v, dt); C.y = Math.max(C.y, groundH(C.x, C.z) + .15); Q.setFromAxisAngle(V3(b.v.z, 0, -b.v.x).normalize(), dt * 2.4); b.g.quaternion.premultiply(Q); } else { b.s = (b.s || 1) - dt * 2.2; C.y -= dt * .25; if (b.s < .06) { this.ev.scrap(C, t.sp); this.remove(b); continue; } } const s = b.s || 1; b.g.scale.setScalar(s); b.g.position.copy(P.set(0, mid * s, 0).applyQuaternion(b.g.quaternion).multiplyScalar(-1)).add(C); }
    }
    this.moving = any; return true;
  }
  // height of any log or stump top under the player, for walking over them
  floor(x, z, y) { let h = -99; for (const t of this.active) for (const b of t.bodies) { if (b.state === 'pick' || b.state === 'fall') continue; if (b.state === 'stand') { if (yOf(b.hi) < 1.4) { const d = Math.hypot(x - t.x, z - t.z); if (d < t.R + .1) h = Math.max(h, t.y + yOf(b.hi)); } continue; } A.set(0, yOf(b.lo), 0).applyQuaternion(b.g.quaternion).add(b.g.position); C.set(0, yOf(b.hi), 0).applyQuaternion(b.g.quaternion).add(b.g.position); const dx = C.x - A.x, dz = C.z - A.z, L2 = dx * dx + dz * dz, s = ((x - A.x) * dx + (z - A.z) * dz) / L2; if (s < -.02 || s > 1.02) continue; const r = t.rad(yOf(b.lo) + s * (yOf(b.hi) - yOf(b.lo))), e = Math.hypot(x - A.x - dx * s, z - A.z - dz * s); if (e < r + .12) h = Math.max(h, A.y + (C.y - A.y) * s + Math.sqrt(Math.max(0, r * r - Math.max(0, e - .12) ** 2))); } return h; }
  push(P_) { for (const t of this.trees) { const dx = P_.x - t.x, dz = P_.z - t.z; if (Math.abs(dx) > 1.5 || Math.abs(dz) > 1.5) continue; let tall = !t.bodies; if (t.bodies) for (const b of t.bodies) if (b.state === 'stand' && t.y + yOf(b.hi) > P_.y + .62) tall = true; if (!tall) continue; const d = Math.hypot(dx, dz) || .01, r = t.R + .24; if (d < r) { P_.x += dx / d * (r - d); P_.z += dz / d * (r - d); } } }
  near(p, n) { return this.trees.filter(t => !t.bodies || t.bodies.some(b => b.state === 'stand' && b.hi > t.M - 4)).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)).slice(0, n); }
  fell(t, from) { this.activate(t); const b = t.bodies.find(q => q.state === 'stand'), cut = Math.round((.75 - Y0) / CY); if (b && b.hi - b.lo > 20 && cut > b.lo) this.split(b, cut, from); }
  // ---- saving. Logs still moving are stored where they will come to rest.
  save() { return this.active.map(t => ({ i: t.id, o: t.kept || undefined, d: t.digs, b: t.bodies.filter(b => b.state !== 'pick').map(b => { const p = b.mv ? b.mv.p1 : b.g.position, q = b.mv ? b.mv.q1 : b.g.quaternion; return [b.lo, b.hi, b.state === 'stand' ? 0 : b.state === 'fall' ? 2 : 1, [p.x, p.y, p.z, q.x, q.y, q.z, q.w].map(v => +v.toFixed(3)), b.tiers.map(f => f.i), b.state === 'fall' ? [b.dir.x, b.dir.z] : 0]; }) })); }
  load(list, version) { for (const s of list || []) { const t = this.trees[s.i]; if (!t || t.bodies || (t.moved && version < 3) || !Array.isArray(s.d) || !Array.isArray(s.b)) continue; const o = version < 4 || s.o === 1 ? 1 : version < 5 || s.o === 2 ? 2 : 0; if (o) { const [H, w, sp, vi] = t.was || [t.H, t.w, t.sp, t.vi], z = o === 1 && t.old ? t.old : [H, w]; t.now = [t.H, t.w, t.sp, t.vi]; [t.H, t.w, t.sp, t.vi] = [...z, sp, vi]; t.R = t.rad(.5); t.kept = o; } t.field(); for (const q of s.d) { if (q[0] === 's') t.sever(q[1]); else t.carve(q); t.digs.push(q); } const m = t.inst; m.setMatrixAt(t.slot, new THREE.Matrix4().makeScale(0, 0, 0)); m.instanceMatrix.needsUpdate = true; t.bodies = []; this.active.push(t); for (const [lo, hi, st, p, f, dir] of s.b) { const b = this.body(t, lo, hi, st ? 'lie' : 'stand', st ? [] : f); b.g.position.set(p[0], p[1] + (version < 5 ? groundH(p[0], p[2]) - groundRaw(p[0], p[2]) : 0), p[2]); b.g.quaternion.set(p[3], p[4], p[5], p[6]).normalize(); if (st === 1) this.settle(b); if (st === 2) { b.g.quaternion.setFromUnitVectors(UP, V3(dir[0], 0, dir[1])); b.g.position.set(t.x, t.y, t.z); this.rest(b, V3(dir[0], 0, dir[1]), .6, .01); } } } }
  regrow() { for (const t of this.active) { for (const b of [...t.bodies]) this.remove(b); t.bodies = null; t.f = null; t.digs = []; if (t.kept) { t.kept = false; [t.H, t.w, t.sp, t.vi] = t.now; t.R = t.rad(.5); } t.inst.setMatrixAt(t.slot, this.base(t)); t.inst.instanceMatrix.needsUpdate = true; } this.active = []; this.moving = false; }
  left() { return this.trees.filter(t => !t.gone).length - this.active.length; }
}
const Q = new THREE.Quaternion(), P = V3(), C = V3(), A = V3();
