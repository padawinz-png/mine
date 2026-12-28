// The single pieces that walls and roofs are made of: roof tiles, field stones, boards, hewn beams, bricks, and the curtains seen through a window.
import * as THREE from 'three';
import { V3, M4, MATT, PAINT, form } from './kit.js';
import { L } from './world.js';
const PI = Math.PI, rgb = c => { const q = new THREE.Color(c); return [q.r, q.g, q.b]; }, pick = (l, R) => l[Math.floor(R() * l.length)];
// two triangles between four corners [point, normal, shade]
const four = (a, b, c, d) => [a, b, c, a, c, d];

// ---------- roof tiles. One lies on the x-z plane: x across, z down the roof from 0 to 1, y up. tail: how far its lower edge is rounded
function tile(tail, camber, seed) {
  const X = [-.5, -.27, 0, .27, .5], o = [], h = x => 1 - camber * (2 * x) ** 2, e = x => 1 - tail * (1 - Math.sqrt(Math.max(0, 1 - (2 * x) ** 2 * .96))) + .012 * Math.sin(x * 9 + seed), n = (x, z) => V3(x * camber * 1.6, 1, z).normalize(), side = s => V3(s, .25, 0).normalize();
  for (let i = 0; i < 4; i++) {
    const a = X[i], b = X[i + 1], A = e(a), B = e(b), p = (x, z, y = h(x)) => V3(x, y, z), out = x => V3(x * tail * 2.2, .1, 1).normalize();
    o.push(...four([p(a, 0), n(a, 0), .72], [p(b, 0), n(b, 0), .72], [p(b, B - .07), n(b, 0), 1], [p(a, A - .07), n(a, 0), 1]));                                                             // the back
    o.push(...four([p(a, A - .07), n(a, 0), 1], [p(b, B - .07), n(b, 0), 1], [p(b, B, h(b) - .22), n(b, 1.1), 1.16], [p(a, A, h(a) - .22), n(a, 1.1), 1.16]));                                  // the worn edge
    o.push(...four([p(a, A, h(a) - .22), out(a), .80], [p(b, B, h(b) - .22), out(b), .80], [p(b, B, -.9), out(b), .30], [p(a, A, -.9), out(a), .30]));
  }
  for (const s of [-1, 1]) { const x = s * .5, z = e(x) - .07; o.push(...four([V3(x, h(x), 0), side(s), .5], [V3(x, h(x), z), side(s), .62], [V3(x, -.9, z), side(s), .25], [V3(x, -.9, 0), side(s), .25])); }
  return form(o, true);
}
const TAIL = [0, 1, 2].map(i => tile(.34, .30, i)), FLAT = [3, 4, 5, 6].map(i => tile(.03, .08, i));
// one row of tiles. at(u, t, h): the point at u along the roof, t (0 to 1) down this part of it, h above it. t0 and t1: where the row starts and ends
export function tileRow(K, at, X, t0, t1, len, color, kind, row) {
  const R = K.R, wide = kind === 'clay' ? .235 : kind === 'slate' ? .27 : .19, n = Math.round(X * 2 / wide), F = kind === 'clay' ? TAIL : FLAT, base = new THREE.Color(color), c = new THREE.Color(), m = new THREE.Matrix4(), l = (t1 - t0) * len, lap = .10 / len, thick = kind === 'clay' ? .030 : kind === 'slate' ? .017 : .024; let u = -X - (row % 2 ? wide / 2 : 0);
  while (u < X - .02) {
    const w = kind === 'wood' ? wide * (.65 + R() * .75) : wide, a = Math.max(-X, u), b = Math.min(X, u + w); u += w; if (b - a < .04) continue; const x = (a + b) / 2, slip = kind === 'wood' ? (R() - .5) * .035 / len : (R() - .5) * .012 / len, lift = R() * .010;
    const p = at(x, t0 - lap, .075 + lift * .4), q = at(x, t1 + slip, .135 + lift), z = q.clone().sub(p), s = at(b, t0, .1).sub(at(a, t0, .1)), y = z.clone().cross(s).normalize(); if (y.y < 0) y.negate(); y.multiplyScalar(thick).addScaledVector(s, (R() - .5) * .03);
    c.copy(base).offsetHSL((R() - .5) * .022, (R() - .5) * .10, 0).multiplyScalar(.80 + R() * .42); if (R() < .06) c.multiplyScalar(.72); if (R() < .05) c.lerp(new THREE.Color(0x7c8f4a), .30); s.multiplyScalar(.965); m.makeBasis(s, y, z); m.setPosition(p); K.stamp(pick(F, R), m, c, { lay: kind === 'wood' ? L.TIMBER : 22, scale: kind === 'wood' ? 1.3 : 1.1, gain: kind === 'wood' ? 1.75 : 1.22, uv: [R() * 9, R() * 9] });
  }
}

// ---------- a field stone: a cushion that stands out of the x-y plane by about 1
const cobble = seed => { let k = seed * 7.3 + 1; const r = () => (k = (k * 16807 + .37) % 1, k = Math.abs(Math.sin(k * 91.7 + seed) * 43758.5) % 1), n = 12, o = [], O = [], I = []; for (let i = 0; i < n; i++) { const a = (i + .5) / n * 2 * PI, c = Math.cos(a), s = Math.sin(a), q = 1 / (Math.abs(c) ** 4.2 + Math.abs(s) ** 4.2) ** (1 / 4.2), j = .93 + r() * .09; O.push(V3(c * q * .5 * j, s * q * .5 * j, -.25)); I.push(V3(c * q * .37 * j, s * q * .37 * j, .80 + r() * .22)); }
  const mid = V3((r() - .5) * .1, (r() - .5) * .1, 1.05), on = p => V3(p.x * 2.4, p.y * 2.4, .42).normalize(), top = p => V3(p.x * .7 + (r() - .5) * .10, p.y * .7 + (r() - .5) * .10, 1).normalize(), N = O.map(on), M = I.map(top); for (let i = 0; i < n; i++) { const j = (i + 1) % n; o.push(...four([O[i], N[i], .42], [O[j], N[j], .42], [I[j], M[j], 1], [I[i], M[i], 1]), [I[i], M[i], 1], [I[j], M[j], 1], [mid, V3(0, 0, 1), 1.06]); } return form(o); };
const COBBLE = [0, 1, 2, 3, 4, 5, 6].map(cobble), ROCKS = [0xb9ab92, 0xa39782, 0xc9bca2, 0x948a7a, 0xb8a07c, 0xa8a59c, 0xc2a888, 0x8f8b86];
// clear parts of a wall: what is left of [a, b] at height y0 to y1 next to the holes [from, to, bottom, top]
const free = (a, b, y0, y1, holes) => { let l = [[a, b]]; for (const h of holes) if (h[2] < y1 - .02 && h[3] > y0 + .02) l = l.flatMap(([p, q]) => [[p, Math.min(q, h[0])], [Math.max(p, h[1]), q]]).filter(([p, q]) => q - p > .03); return l; };
// a wall of field stones from a to b. top: a height, or a function of the place along the wall
export function stones(K, a, b, y0, y1, z, { holes = [], size = .27, top = null, gain = 1, out = .045, tint = null } = {}) {
  const R = K.R; let y = y0; while (y < y1 - .05) { let h = Math.min(y1 - y, size * (.75 + R() * .5)); if (y1 - y - h < size * .4) h = y1 - y; for (const [p, q] of free(a, b, y, y + h, holes)) { let u = p; while (u < q - .02) { let w = h * (.95 + R() * 1.1); if (q - u - w < h * .6) w = q - u; const x = u + w / 2; u += w; if (top && top(x) < y + h * .75) continue; const c = new THREE.Color(pick(ROCKS, R)); if (tint) c.lerp(new THREE.Color(tint), .45); const d = 1.2 * Math.max(.72, Math.min(1, .72 + (y + .1) * .9)); K.stamp(pick(COBBLE, R), M4(x, y + h / 2, z, 0, 0, (R() - .5) * .05, (w - .012) * (R() < .5 ? -1 : 1), h - .012, out * (.6 + R() * .8)), c, { lay: L.ROCK, scale: .7, gain: gain * d * (1.65 + R() * .45), uv: [R() * 5, R() * 5] }); } } y += h; }
}
// the stones around a round tower. r(y): its radius
export function ringStones(K, x, y0, z, h, r, size = .3) { const R = K.R; let y = 0; while (y < h - .05) { let e = Math.min(h - y, size * (.8 + R() * .4)); if (h - y - e < size * .4) e = h - y; const q = r(y + e / 2), n = Math.round(2 * PI * q / (size * 1.45)), o = R(); for (let i = 0; i < n; i++) { const a = (i + o) / n * 2 * PI; K.stamp(pick(COBBLE, R), new THREE.Matrix4().multiplyMatrices(M4(x + Math.sin(a) * q, y0 + y + e / 2, z + Math.cos(a) * q, 0, a), M4(0, 0, 0, 0, 0, 0, 2 * PI * q / n - .012, e - .012, .06)), pick(ROCKS, R), { lay: L.ROCK, scale: .7, gain: 1.6 + R() * .5, uv: [R() * 5, R() * 5] }); } y += e; } }

// ---------- upright or lying boards from a to b, with a worked edge. top: as above
export function boards(K, a, b, y0, y1, z, color, { holes = [], wide = .19, gain = 1, lie = false, top = null, out = .022, lay = L.TIMBER, tone = () => 1 } = {}) {
  const R = K.R, C = rgb(color), e = .010, put = (u0, u1, v0, v1, w1 = v1) => { const g = gain * 1.72 * (.84 + R() * .30), sh = R() * 7, sv = R() * 3, pt = (u, v, h) => lie ? V3(v, u, z + h) : V3(u, v, z + h), uv = (u, v) => [u * 1.3 + sh, v * .9 + sv], k = v => { const t = tone(lie ? u0 : v) * g; return C.map(c => c * t); }, d = q => q.map(c => c * .42), n = V3(0, 0, 1), N = [n, n, n, n], l = lie ? V3(0, -.8, .6) : V3(-.8, 0, .6), r = l.clone().setZ(0).negate().setZ(.6), A = k(v0), B = k(v1);
    K.quad([pt(u0 + e, v0, out), pt(u1 - e, v0, out), pt(u1 - e, w1, out), pt(u0 + e, v1, out)], N, [uv(u0, v0), uv(u1, v0), uv(u1, w1), uv(u0, v1)], [A, A, B, B], lay); K.quad([pt(u0, v0, 0), pt(u0 + e, v0, out), pt(u0 + e, v1, out), pt(u0, v1, 0)], [l, l, l, l], [uv(u0, v0), uv(u0 + e, v0), uv(u0 + e, v1), uv(u0, v1)], [d(A), A, B, d(B)], lay); K.quad([pt(u1 - e, v0, out), pt(u1, v0, 0), pt(u1, w1, 0), pt(u1 - e, w1, out)], [r, r, r, r], [uv(u1 - e, v0), uv(u1, v0), uv(u1, w1), uv(u1 - e, w1)], [A, d(A), d(B), B], lay);
    if (R() < .5) for (const s of [.12, .88]) { const v = v0 + (Math.min(v1, w1) - v0) * s; if (v1 - v0 > .5) K.box(...pt((u0 + u1) / 2, v, out + .002).toArray(), .014, .014, .006, 0x4a443e, { lay: PAINT }); } };
  if (lie) for (let y = y0; y < y1 - .02;) { const h = Math.min(y1 - y, wide * (.92 + R() * .16)), t = y + h / 2; for (const [p, q] of free(a, b, y, y + h, holes)) { let s = p, f = q; if (top) { while (s < f && top(s) < y + h) s += .03; while (f > s && top(f) < y + h) f -= .03; } if (f - s > .04) put(y, y + h, s, f); } y += h; }
  else for (let u = a; u < b - .02;) { let w = Math.min(b - u, wide * (.85 + R() * .3)); if (b - u - w < wide * .3) w = b - u; const m = u + w / 2, y9 = top ? Math.min(top(u), 99) : y1, y8 = top ? Math.min(top(u + w), 99) : y1, H = holes.filter(h => h[0] < u + w - .02 && h[1] > u + .02).sort((p, q) => p[2] - q[2]); let s = y0; for (const h of H) { if (h[2] - s > .04) put(u, u + w, s, h[2]); s = Math.max(s, h[3]); } if (Math.min(y9, y8) - s > .04) put(u, u + w, s, y9, y8); u += w; }
}

// ---------- a beam worked with an axe: it is a little uneven and its edges are cut off. The same numbers as for Kit.box; it runs along its longest side
export function hewn(K, x, y, z, w, h, d, c, o = {}, r = [0, 0, 0]) {
  if (K.lod && !K.deep) return K.both(() => hewn(K, x, y, z, w, h, d, c, o, r), () => { if (w * h + h * d + w * d > .035) K.box(x, y, z, w, h, d, c, { ...o, sharp: true, grain: o.grain || ['x', '', 'z'][[w, h, d].indexOf(Math.max(w, h, d))] }, r); });
  const R = K.R, D = [w, h, d], ax = D.indexOf(Math.max(w, h, d)), l = D[ax], [i, j] = [0, 1, 2].filter(k => k !== ax), n = Math.max(2, Math.min(7, Math.round(l / .45))), b = Math.min(D[i], D[j]) * .20, A = D[i] / 2, B = D[j] / 2, rim = [[-A + b, -B], [A - b, -B], [A, -B + b], [A, B - b], [A - b, B], [-A + b, B], [-A, B - b], [-A, -B + b]], rows = [], P = [], N = [];
  for (let k = 0; k <= n; k++) { const e = [.94 + R() * .10, .95 + R() * .08], s = [(R() - .5) * .02, (R() - .5) * .008], end = k === 0 || k === n; rows.push(rim.map(([p, q]) => { const v = V3(); v.setComponent(ax, (k / n - .5) * l); v.setComponent(i, p * e[0] + (end ? 0 : s[0])); v.setComponent(j, q * e[1] + (end ? 0 : s[1])); return v; })); }
  const nor = m => { const a = rim[m], q = rim[(m + 1) % 8], v = V3(); v.setComponent(i, q[1] - a[1]); v.setComponent(j, a[0] - q[0]); return v.normalize(); }, tri = (a, q, f, m) => { const g = q.clone().sub(a).cross(f.clone().sub(a)); P.push(...(g.dot(m) < 0 ? [a, f, q] : [a, q, f])); N.push(m, m, m); };
  for (let k = 0; k < n; k++) for (let m = 0; m < 8; m++) { const q = (m + 1) % 8, v = nor(m); tri(rows[k][m], rows[k][q], rows[k + 1][q], v); tri(rows[k][m], rows[k + 1][q], rows[k + 1][m], v); } for (const k of [0, n]) { const v = V3(); v.setComponent(ax, k ? 1 : -1); for (let m = 1; m < 7; m++) tri(rows[k][0], rows[k][m], rows[k][m + 1], v); }
  const g = new THREE.BufferGeometry(), f = q => new THREE.Float32BufferAttribute(q.flatMap(v => [v.x, v.y, v.z]), 3); g.setAttribute('position', f(P)); g.setAttribute('normal', f(N)); return K.add(g, M4(x, y, z, ...r), c, { ...o, grain: o.grain || ['x', '', 'z'][ax] });
}
// wooden pegs where beams meet
export const peg = (K, x, y, z) => K.cyl(x, y, z, .017, .013, .03, 0x4a3222, { seg: 6 }, [PI / 2, 0, 0]);

// ---------- a place where the plaster has come off and the bricks show
export function worn(K, x, y, z, rx, ry, wall) {
  const R = K.R, n = 15, k = R() * 6, r = Array.from({ length: n }, (_, i) => .78 + .16 * Math.sin(i * 1.7 + k) + R() * .22), at = (i, s, h) => { const a = i / n * 2 * PI, q = r[i % n] * s; return V3(x + Math.cos(a) * rx * q, y + Math.sin(a) * ry * q, z + h); }, C = rgb(wall), l = q => C.map(v => v * q), F = V3(0, 0, 1);
  for (let i = 0; i < n; i++) { const j = i + 1, O = [at(i, 1.10, .001), at(j, 1.10, .001), at(j, 1, .016), at(i, 1, .016)], c = (at(i, 1, 0).add(at(j, 1, 0))).multiplyScalar(.5).sub(V3(x, y, z)).normalize(), a = c.clone().multiplyScalar(.5).setZ(1).normalize(), b = c.clone().negate().setZ(.3).normalize(); K.quad(O, [F, F, a, a], O.map(v => [v.x * .4, v.y * .4]), [l(.96), l(.96), l(1.1), l(1.1)], L.PLASTER); const I = [at(i, 1, .016), at(j, 1, .016), at(j, .97, .001), at(i, .97, .001)]; K.quad(I, [b, b, b, b], I.map(v => [v.x, v.y]), [l(.72), l(.72), l(.4), l(.4)], L.PLASTER); const M = [at(i, .98, .002), at(j, .98, .002), V3(x, y, z + .002), V3(x, y, z + .002)]; K.quad(M, [F, F, F, F], M.map(v => [v.x, v.y]), Array(4).fill([.62, .54, .46]), L.ROAD); }
  const bh = .072, bw = .19; let row = 0; for (let v = -ry; v < ry; v += bh, row++) for (let u = -rx - (row % 2) * bw / 2; u < rx; u += bw) { const X = u + bw / 2, Y = v + bh / 2; let fits = true; for (const [e, f] of [[-.30, -.2], [.30, -.2], [-.30, .2], [.30, .2]]) { const px = (X + e * bw) / rx, py = (Y + f * bh) / ry, a = (Math.atan2(py, px) / (2 * PI) + 1) % 1 * n, i = Math.floor(a), q = r[i] + (r[(i + 1) % n] - r[i]) * (a - i); if (Math.hypot(px, py) > q * 1.02) fits = false; } if (fits) K.stamp(pick(COBBLE, R), M4(x + X, y + Y, z, 0, 0, 0, bw - .010, bh - .010, .012), pick([0xc8745a, 0xba6650, 0xd8886c, 0xae6450, 0xd09078], R), { lay: 22, scale: .8, gain: 1.35, uv: [R() * 5, R() * 5] }); }
}
// ---------- curtains behind the panes of a window, as they look from outside
export function veil(K, u, y, w, h, z, color) {
  const C = rgb(color), n = 8, m = 6, F = V3(0, 0, 1); for (const s of [-1, 1]) for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const at = (i, j) => { const t = j / m, q = .52 - .30 * Math.sin(Math.min(1, t / .72) * PI / 2) + (t > .72 ? .10 * (t - .72) / .28 : 0); return V3(u + s * w * (.5 - q * i / n), y + h * (.5 - t), z); }, l = (i, j) => { const g = (.42 + .26 * Math.sin(i * 1.9 + j * .15)) * (1 - .25 * j / m); return C.map(v => v * g); }, P = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]; K.quad(P, [F, F, F, F], P.map(v => [v.x * 1.5, v.y * 1.5]), [l(i, j), l(i + 1, j), l(i + 1, j + 1), l(i, j + 1)], PAINT); }
}
// tiles on a round roof. prof: [radius, height] from its edge up to its tip
export function coneTiles(K, x, y0, z, prof, color, kind = 'wood', size = .30) {
  const R = K.R, L0 = prof.slice(1).map((q, i) => Math.hypot(q[0] - prof[i][0], q[1] - prof[i][1])), all = L0.reduce((a, b) => a + b, 0), at = s => { let i = 0; while (i < L0.length - 1 && s > L0[i]) s -= L0[i++]; const t = Math.min(1, s / L0[i]); return [prof[i][0] + (prof[i + 1][0] - prof[i][0]) * t, prof[i][1] + (prof[i + 1][1] - prof[i][1]) * t]; }, rows = Math.round(all / size), F = kind === 'clay' ? TAIL : FLAT, m = new THREE.Matrix4(), base = new THREE.Color(color), c = new THREE.Color();
  for (let i = 0; i < rows; i++) { const [r0, h0] = at(i / rows * all), [r1, h1] = at(Math.min(all, (i + 1.35) / rows * all)), n = Math.max(5, Math.round(2 * PI * r0 / (kind === 'clay' ? .24 : .21))); for (let k = 0; k < n; k++) { const a = (k + (i % 2) * .5 + (R() - .5) * .1) / n * 2 * PI, d = V3(Math.sin(a), 0, Math.cos(a)), p = V3(x, y0 + h1 + .02, z).addScaledVector(d, r1 + .02), q = V3(x, y0 + h0 + .03 + (R() - .5) * .02, z).addScaledVector(d, r0 + .05), v = q.sub(p), s = V3(d.z, 0, -d.x).multiplyScalar(2 * PI * r0 / n * .97), y = v.clone().cross(s).normalize(); if (y.y < 0) y.negate(); y.multiplyScalar(.026); c.copy(base).offsetHSL((R() - .5) * .02, 0, 0).multiplyScalar(.8 + R() * .42); m.makeBasis(s, y, v); m.setPosition(p); K.stamp(pick(F, R), m, c, { lay: kind === 'wood' ? L.TIMBER : 22, scale: 1.2, gain: kind === 'wood' ? 1.75 : 1.2, uv: [R() * 9, R() * 9] }); } }
}
