// Thatched roofs. A roof is made of sheets, each with a ridge and two slopes. Where two sheets meet they flow into each other, as thatch does.
// A sheet: dir 'x' or 'z' is the way its ridge runs, at: where the ridge is across that, a and b: from where to where it runs, peak: its height,
// slope: metres down for each metre out, run: how far out it goes, t: its thickness, ends: which of its two ends are open (the others are inside another roof).
import * as THREE from 'three';
import { V3 } from './kit.js';
import { L } from './world.js';
const FAR = -1e9, smax = (a, b, k) => Math.max(a, b) + Math.max(k - Math.abs(a - b), 0) ** 2 / (4 * k);
const local = (s, x, z) => s.dir === 'x' ? [x, z - s.at] : [z, x - s.at], place = (s, u, v, y) => s.dir === 'x' ? V3(u, y, v + s.at) : V3(v + s.at, y, u);

// the height of one sheet, FAR where it isn't. The eaves turn up a little, the edges are round.
export function sheetH(s, x, z, round = .15) {
  const [u, v] = local(s, x, z), q = Math.abs(v); if (u < s.a - 1e-6 || u > s.b + 1e-6 || q > s.run + 1e-6) return FAR;
  let y = s.peak - s.slope * (Math.hypot(q, .14) - .14) + .8 * Math.max(0, q - .7 * s.run) ** 2 / s.run; if (round) { const e = Math.max(0, Math.min(s.run - q, s.ends[0] ? u - s.a : 9, s.ends[1] ? s.b - u : 9)); if (e < round) y -= round - Math.sqrt(round * round - (round - e) ** 2); } return y;
}
const rim = (s, x, z) => { const [u, v] = local(s, x, z); return Math.min(s.run - Math.abs(v), u - s.a, s.b - u); };
const steps = (a, b, d, fa, fb) => { const l = [a]; if (fa) l.push(a + .03, a + .08, a + .15); const p = a + (fa ? .15 : 0), q = b - (fb ? .15 : 0), n = Math.max(1, Math.round((q - p) / d)); for (let i = 1; i < n; i++) l.push(p + (q - p) * i / n); if (fb) l.push(b - .15, b - .08, b - .03); l.push(b); return l; };

export function thatch(K, sheets) {
  const tone = (x, y, z) => .94 + .10 * Math.sin(x * 1.9 + Math.sin(z * 1.3)) * Math.sin(y * 2.3 + z) + .05 * Math.sin(x * 5.1 + z * 4.3 + y * 3);
  for (const s of sheets) {
    const others = sheets.filter(o => o !== s), best = (x, z) => { let m = FAR; for (const o of others) m = Math.max(m, sheetH(o, x, z)); return m; };
    const top = (x, z) => { let y = sheetH(s, x, z); for (const o of others) { const h = sheetH(o, x, z); if (h > FAR) y = smax(y, h, .02 + .5 * Math.min(1, Math.max(0, rim(o, x, z)) / .5, Math.max(0, rim(s, x, z)) / .5)); } return y; };
    const U = steps(s.a, s.b, .22, s.ends[0], s.ends[1]), V = steps(-s.run, s.run, .2, true, true), P = U.map(u => V.map(v => { const p = place(s, u, v, 0); p.y = top(p.x, p.z); return p; })), H = (x, z) => { const y = top(x, z); return y > -100 ? y : null; };
    const N = P.map(r => r.map(p => { const e = .04, c = p.y, g = (ax, az) => { const a = H(p.x + ax * e, p.z + az * e), b = H(p.x - ax * e, p.z - az * e); return a !== null && b !== null ? (a - b) / (2 * e) : a !== null ? (a - c) / e : (c - b) / e; }; return V3(-g(1, 0), 1, -g(0, 1)).normalize(); })), k = Math.hypot(1, s.slope);
    const uv = (i, j) => [U[i] * .5, -Math.abs(V[j]) * k * .5], shade = (p) => { const o = best(p.x, p.z), y = sheetH(s, p.x, p.z); return o === FAR ? 1 : 1 - .38 * Math.exp(-Math.abs(o - y) * 3.5); }, col = (p, f) => { const q = f * tone(p.x, p.y, p.z); return [1.0 * q, .90 * q, .80 * q]; };
    const under = (...q) => { let x = 0, z = 0; for (const p of q) { x += p.x / q.length; z += p.z / q.length; } const o = best(x, z); return o > sheetH(s, x, z) + .12; };
    for (let i = 0; i < U.length - 1; i++) for (let j = 0; j < V.length - 1; j++) { const id = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], p = id.map(([a, b]) => P[a][b]); if (!under(...p)) K.quad(p, id.map(([a, b]) => N[a][b]), id.map(([a, b]) => uv(a, b)), p.map(q => col(q, shade(q))), L.THATCH); }
    // the cut edge all round, and the underside of what hangs over
    const low = (u, v) => { const p = place(s, u, v, 0); p.y = sheetH(s, p.x, p.z, 0) - s.t; return p; }, edge = (u0, v0, u1, v1, i0, j0, i1, j1) => { const a = P[i0][j0], b = P[i1][j1], c = low(u1, v1), d = low(u0, v0); if (under(a, b)) return; const n = V3().subVectors(b, a).cross(V3(0, 1, 0)).normalize(), m = place(s, (s.a + s.b) / 2, 0, 0); if (n.dot(V3(a.x - m.x, 0, a.z - m.z)) < 0) n.negate(); const w = [u0 + v0, u1 + v1, u1 + v1, u0 + v0], n0 = n.clone().add(V3(0, .5, 0)).normalize(), n1 = n.clone().add(V3(0, -.6, 0)).normalize(); K.quad([a, b, c, d], [n0, n0, n1, n1], [[w[0] * .7, 0], [w[1] * .7, 0], [w[2] * .7, .12], [w[3] * .7, .12]], [a, b, c, d].map((q, e) => col(q, e < 2 ? .98 : .55)), L.THATCH); };
    for (const j of [0, V.length - 1]) for (let i = 0; i < U.length - 1; i++) edge(U[i], V[j], U[i + 1], V[j], i, j, i + 1, j); for (const e of [0, 1]) if (s.ends[e]) { const i = e ? U.length - 1 : 0; for (let j = 0; j < V.length - 1; j++) edge(U[i], V[j], U[i], V[j + 1], i, j, i, j + 1); }
    const dn = V3(0, -1, 0); for (let i = 0; i < U.length - 1; i++) for (let j = 0; j < V.length - 1; j++) { const u = (U[i] + U[i + 1]) / 2, v = (V[j] + V[j + 1]) / 2; if (Math.abs(v) < s.run - .62 && !(s.ends[0] && u < s.a + .6) && !(s.ends[1] && u > s.b - (s.over || .6))) continue; const p = [low(U[i], V[j]), low(U[i + 1], V[j]), low(U[i + 1], V[j + 1]), low(U[i], V[j + 1])]; if (!under(...p)) K.quad(p, [dn, dn, dn, dn], [uv(i, j), uv(i + 1, j), uv(i + 1, j + 1), uv(i, j + 1)], p.map(q => col(q, .5)), L.THATCH); }
    // the ridge: a thicker layer with a scalloped edge, held down by hazel rods
    const lift = .075, wide = u => (s.cap || .46) + .12 * Math.abs(Math.sin((u - s.a) * Math.PI / .62)), R = steps(s.a, s.b, .1, false, false), at = (u, v, h) => { const p = place(s, u, v, 0); p.y = sheetH(s, p.x, p.z) + h; return p; }, free = (u, v) => { const p = place(s, u, v, 0); return best(p.x, p.z) < sheetH(s, p.x, p.z) + lift; }, F = [-1, -.62, -.3, 0, .3, .62, 1];
    for (let i = 0; i < R.length - 1; i++) { const a = R[i], b = R[i + 1], wa = wide(a), wb = wide(b); if (!free((a + b) / 2, 0)) continue; for (let j = 0; j < 6; j++) { const q = [at(a, F[j] * wa, lift), at(b, F[j] * wb, lift), at(b, F[j + 1] * wb, lift), at(a, F[j + 1] * wa, lift)], n = f => { const g = -s.slope * f / Math.hypot(f, .4), r = place(s, 0, 0, 0), o = place(s, 0, 1, 0).sub(r); return o.multiplyScalar(-g).add(V3(0, 1, 0)).normalize(); }; K.quad(q, [n(F[j]), n(F[j]), n(F[j + 1]), n(F[j + 1])], [[a * .5, F[j] * wa * k * .5], [b * .5, F[j] * wb * k * .5], [b * .5, F[j + 1] * wb * k * .5], [a * .5, F[j + 1] * wa * k * .5]], q.map(p => col(p, 1.12)), L.THATCH); }
      for (const e of [-1, 1]) { const q = [at(a, e * wa, lift), at(b, e * wb, lift), at(b, e * wb, -.02), at(a, e * wa, -.02)], n = place(s, 0, e, 0).sub(place(s, 0, 0, 0)); K.quad(q, [n, n, n, n], [[a, 0], [b, 0], [b, .06], [a, .06]], q.map((p, z) => col(p, z < 2 ? .8 : .5)), L.THATCH); } }
    for (const e of [0, 1]) if (s.ends[e]) { const u = e ? s.b : s.a, w = wide(u), n = place(s, e ? 1 : -1, 0, 0).sub(place(s, 0, 0, 0)); for (let j = 0; j < 6; j++) { const q = [at(u, F[j] * w, lift), at(u, F[j + 1] * w, lift), at(u, F[j + 1] * w, -.05), at(u, F[j] * w, -.05)]; K.quad(q, [n, n, n, n], [[0, 0], [.1, 0], [.1, .06], [0, .06]], q.map(p => col(p, .8)), L.THATCH); } }
    const rod = (a, b) => K.rod(a, b, .013, .013, 0xffffff, { seg: 4, lay: L.HANDLE, gain: 1.15 }), n = Math.round((s.b - s.a) / .62), d = (s.b - s.a) / n; for (let i = 0; i < n; i++) for (const e of [-1, 1]) { const u = s.a + i * d, h = lift + .012; if (!free(u, 0) || !free(u + d, 0)) continue; rod(at(u, e * .15, h), at(u + d, e * .15, h)); rod(at(u, e * .38, h), at(u + d, e * .38, h)); rod(at(u, e * .15, h), at(u + d, e * .38, h)); rod(at(u, e * .38, h), at(u + d, e * .15, h)); }
  }
}
