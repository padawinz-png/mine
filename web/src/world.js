// The diggable mountain: a signed-distance voxel field meshed with surface nets.
// Density convention: metres, > 0 is solid, clamped to +-1.2 m and stored as Int8.
import { n3, fbm, ridge, ss, hash } from './noise.js';
export const V = .6, NX = 200, NY = 112, NZ = 200, OX = -60, OY = -9, OZ = -60, CH = 16;
export const ZE = 34;                       // z of the cliff face with the mine entrance
export const L = { ROCK: 0, COAL: 1, GOLD: 2, GEM: 3, GRASS: 4, SNOW: 5, GRAVEL: 6, FRESH: 7, TIMBER: 8, PLANKS: 9, STEEL: 10, LEATHER: 11, CLOTH: 12, PINE: 13, HANDLE: 14, STRAW: 15 };
const CL = 1.2, Q = 127 / CL, SX = NX * NY;
export const tunnelX = z => { const t = Math.max(0, ZE - 5 - z); return 2.2 * Math.sin(t * .16) * ss(0, 5, t); };
export const TEND = ZE - 19;                // end chamber
export const CHAMBER = [tunnelX(TEND), 1.3, TEND];

export function groundH(x, z) {
  const r = Math.hypot(x, z), pl = ss(4, 14, Math.hypot(x * .9, Math.max(0, Math.abs(z - ZE - 6) - 14)));
  return pl * .9 * fbm(x / 17, 3.3, z / 17, 3) + ss(66, 200, r) * (9 + 13 * fbm(x / 70, 8, z / 70, 3));
}
export function mountainH(x, z) {
  const wx = x + 7 * fbm(x / 24, 1.5, z / 24, 3), wz = z + 7 * fbm(x / 24, 7.5, z / 24, 3);
  const pk = (cx, cz, H, R, e) => H * Math.pow(Math.max(0, 1 - Math.hypot(wx - cx, wz - cz) / R), e);
  let h = Math.max(pk(0, -8, 56, 56, 1.18), pk(24, 4, 27, 34, 1.1), pk(-25, -2, 30, 33, 1.1));
  h *= .84 + .30 * ridge(x / 17 + 3, 2.2, z / 17, 4);
  h += ss(1, 9, h) * 2.2 * fbm(x / 6, 9.1, z / 6, 3);
  const f = ss(9, 5, Math.abs(x)) * ss(ZE - 18, ZE - 3, z);           // guarantee a tall face over the entrance
  h = Math.max(h, f * (6.2 + .55 * (ZE - z) + .8 * fbm(x / 3, 1, z / 3, 2)));
  const e = Math.min(60 - Math.abs(x), 60 - Math.abs(z));
  return h * ss(.5, 6, e);
}

export class World {
  constructor() {
    this.d = new Int8Array(NX * NY * NZ); this.dug = new Uint8Array(NX * NY * NZ); this.hm = new Float32Array(NX * NZ);
    this.cx = Math.ceil(NX / CH); this.cy = Math.ceil(NY / CH); this.cz = Math.ceil(NZ / CH);
  }
  *generate() {
    const { hm, d } = this, sl = new Float32Array(NX * NZ), gh = new Float32Array(NX * NZ);
    for (let k = 0; k < NZ; k++) { for (let i = 0; i < NX; i++) { const x = OX + i * V, z = OZ + k * V; gh[k * NX + i] = groundH(x, z); hm[k * NX + i] = gh[k * NX + i] + mountainH(x, z); } if (k % 25 === 0) yield .25 * k / NZ; }
    for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) {
      const a = Math.max(0, i - 1), b = Math.min(NX - 1, i + 1), c = Math.max(0, k - 1), e = Math.min(NZ - 1, k + 1);
      const gx = (hm[k * NX + b] - hm[k * NX + a]) / ((b - a) * V), gz = (hm[e * NX + i] - hm[c * NX + i]) / ((e - c) * V); sl[k * NX + i] = 1 / Math.sqrt(1 + gx * gx + gz * gz);
    }
    for (let k = 0; k < NZ; k++) {
      const z = OZ + k * V;
      for (let i = 0; i < NX; i++) {
        const x = OX + i * V, h = hm[k * NX + i], g = gh[k * NX + i], s = sl[k * NX + i];
        const pin = 6.2 + (z - ZE) * .55 - Math.abs(x), nearE = Math.abs(x) < 24 && z > ZE - 26, tx = Math.abs(x - tunnelX(z));
        for (let j = 0; j < NY; j++) {
          const y = OY + j * V; let m = (h - y) * s;
          if (m > -2.4 && m < 2.4 && h - g > .6) m += .55 * n3(x * .55, y * .55, z * .55) + .25 * n3(x * 1.3, y * 1.3, z * 1.3);
          if (nearE) {
            const pl = Math.min(z - ZE + (y > 4 ? 2.3 * ss(7.4, 5, Math.abs(x)) : 0), pin + (y > 4 ? .8 : 0));
            if (pl > -3) m = Math.min(m, -pl + .4 * n3(x * .8, y * .8, 5));
            if (z < ZE + 2 && z > ZE - 22 && y < 5) {
              const arch = 2.75 - .55 * (tx / 1.3) ** 2;
              let t = Math.min(1.36 - tx, arch - y, z - TEND) + (z < ZE - 2 ? .28 * n3(x * 1.1, y * 1.1, z * .9) : 0);
              t = Math.max(t, 2.7 - Math.hypot((x - CHAMBER[0]), (y - 1) * 1.15, z - TEND) + .35 * n3(x * .9, y * .9, z * .9));
              m = Math.min(m, -t);
            }
          }
          m = Math.max(m, (g - y) * .98);
          d[i + NX * j + SX * k] = Math.max(-127, Math.min(127, Math.round(m * Q)));
        }
      }
      if (k % 12 === 0) yield .25 + .45 * k / NZ;
    }
  }
  height(x, z) { return groundH(x, z) + ((Math.abs(x) < 60 && Math.abs(z) < 60) ? mountainH(x, z) : 0); }
  // trilinear density in metres
  at(x, y, z) {
    const a = (x - OX) / V, b = (y - OY) / V, c = (z - OZ) / V, i = Math.floor(a), j = Math.floor(b), k = Math.floor(c);
    if (i < 0 || k < 0 || i >= NX - 1 || k >= NZ - 1) return Math.max(-CL, Math.min(CL, groundH(x, z) - y));
    if (j < 0) return CL; if (j >= NY - 1) return -CL;
    const u = a - i, v = b - j, w = c - k, o = i + NX * j + SX * k, d = this.d;
    const l0 = (d[o] * (1 - u) + d[o + 1] * u) * (1 - v) + (d[o + NX] * (1 - u) + d[o + NX + 1] * u) * v, p = o + SX;
    const l1 = (d[p] * (1 - u) + d[p + 1] * u) * (1 - v) + (d[p + NX] * (1 - u) + d[p + NX + 1] * u) * v;
    return (l0 * (1 - w) + l1 * w) / Q;
  }
  grad(x, y, z, o) { const e = .22; o[0] = this.at(x - e, y, z) - this.at(x + e, y, z); o[1] = this.at(x, y - e, z) - this.at(x, y + e, z); o[2] = this.at(x, y, z - e) - this.at(x, y, z + e); const l = Math.hypot(o[0], o[1], o[2]) || 1; o[0] /= l; o[1] /= l; o[2] /= l; return o; }
  raycast(o, d, max) {
    let t = 0, p = 0; if (this.at(o[0], o[1], o[2]) > 0) return .01;
    while (t < max) { p = t; t += .12; if (this.at(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t) > 0) { for (let i = 0; i < 6; i++) { const m = (p + t) / 2; if (this.at(o[0] + d[0] * m, o[1] + d[1] * m, o[2] + d[2] * m) > 0) t = m; else p = m; } return t; } }
    return -1;
  }
  // What the rock is made of at a point.
  ore(x, y, z) {
    const [cx, cy, cz] = CHAMBER; if (z > TEND + 3 && Math.abs(x) < 16 && y < .7 && y > -1.2) return L.ROCK;   // keep the path clean
    if (z < cz + 1.2 && Math.abs(x - cx) < 4.5 && z > cz - 7) {
      const s = Math.abs(y - 1.25 - .28 * (x - cx) - .5 * n3(x * .7, 2, z * .7)); if (s < .62) return L.COAL;
      if (Math.hypot(x - cx + 1.9, y - 2.5, z - cz + 1.6) < .75) return L.GEM; if (Math.hypot(x - cx - 2.1, y - .5, z - cz + 1.3) < .75) return L.GOLD;
    }
    if (Math.abs(fbm(x / 13 + 40, y / 7, z / 13, 2)) < .035 && n3(x / 9, y / 9 + 20, z / 9) > -.05) return L.COAL;
    if (n3(x / 4.2 + 80, y / 4.2, z / 4.2) > .56) return L.GOLD;
    if (n3(x / 3.6 + 160, y / 3.6, z / 3.6) > .62) return L.GEM;
    return L.ROCK;
  }
  layerAt(x, y, z, ny) {
    const i = Math.round((x - OX) / V), j = Math.round((y - OY) / V), k = Math.round((z - OZ) / V);
    const o = i + NX * j + SX * k, dug = this.dug[o] || this.dug[o - 1] || this.dug[o + 1] || this.dug[o - NX] || this.dug[o + NX] || this.dug[o - SX] || this.dug[o + SX];
    const h = this.hm[Math.max(0, Math.min(NZ - 1, k)) * NX + Math.max(0, Math.min(NX - 1, i))], ore = this.ore(x, y, z);
    if (ore) return ore; if (dug) return L.FRESH;
    const n = n3(x / 5, y / 5, z / 5);
    if (y < .55 && ny > .6 && z > TEND - 4 && Math.abs(x - tunnelX(z)) < (z > ZE ? 2.2 + (z - ZE) * .05 + n : 4)) return L.GRAVEL;
    if (ny > .62 && y > 3.3 && y < 5.6 && z > ZE - 3.4 && z < ZE + 1.5 && Math.abs(x) < 8) return L.GRASS;
    if (z > ZE + .3 && y < 1.1 && ny > .7) return L.GRASS;
    if (h - y < 1.1) { if (y + n * 4 > 31 && ny > .38) return L.SNOW; if (y + n * 5 < 15 && ny > .66) return L.GRASS; }
    return L.ROCK;
  }
  // How open a point is to the sky: 0 deep underground .. 1 outside
  sky(x, y, z, nx, ny, nz) {
    let s = 0, t = 0;
    for (const [a, b, c] of DIRS) {
      const w = a * nx + b * ny + c * nz + .25; if (w <= 0) continue; t += w; let hit = 0;
      for (const q of STEPS) if (this.at(x + nx * .15 + a * q, y + ny * .15 + b * q, z + nz * .15 + c * q) > 0) { hit = 1; break; }
      if (!hit) s += w;
    }
    return t ? s / t : 1;
  }
  // Removes a rough ball of rock. Returns ore counts and which chunks changed.
  dig(p, r) {
    const got = [0, 0, 0, 0], dirty = new Set(), R = r * 1.35 + V, lo = [0, 1, 2].map(a => Math.max(1, Math.floor((p[a] - R - [OX, OY, OZ][a]) / V))), hi = [0, 1, 2].map(a => Math.min([NX, NY, NZ][a] - 2, Math.ceil((p[a] + R - [OX, OY, OZ][a]) / V)));
    let removed = 0;
    for (let k = lo[2]; k <= hi[2]; k++) for (let j = Math.max(3, lo[1]); j <= hi[1]; j++) for (let i = lo[0]; i <= hi[0]; i++) {
      const x = OX + i * V, y = OY + j * V, z = OZ + k * V;
      if (Math.abs(x) < 6 && z > ZE - 1.7 && z < ZE + 1 && y < 4.4) continue;         // keep the timbered entrance standing
      const nd = (Math.hypot(x - p[0], (y - p[1]) * .72, z - p[2]) - (r + .1) * (1 + .3 * (hash(i, j, k) - .5))) * 1.3 * Q, o = i + NX * j + SX * k, old = this.d[o];
      if (nd >= old) continue; const v = Math.max(-127, Math.round(nd));
      if (old > 0 && v <= 0) { got[this.ore(x, y, z)]++; removed++; }
      this.d[o] = v; if (nd < 40) this.dug[o] = 1;
      for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) dirty.add(Math.floor((i + a) / CH) + this.cx * (Math.floor((j + b) / CH) + this.cy * Math.floor((k + c) / CH)));
    }
    return { got, removed, dirty };
  }
  // Surface nets for one chunk -> flat shaded, textured triangle arrays
  mesh(ci, cj, ck) {
    const d = this.d, S = CH + 2, i0 = ci * CH, j0 = cj * CH, k0 = ck * CH, idx = MESHI.fill(-1), vs = []; let nv = 0;
    const cell = (i, j, k) => (i - i0 + 1) + S * ((j - j0 + 1) + S * (k - k0 + 1));
    for (let k = k0 - 1; k <= k0 + CH; k++) for (let j = j0 - 1; j <= j0 + CH; j++) for (let i = i0 - 1; i <= i0 + CH; i++) {
      if (i < 0 || j < 0 || k < 0 || i >= NX - 1 || j >= NY - 1 || k >= NZ - 1) continue;
      const o = i + NX * j + SX * k; let m = 0;
      for (let c = 0; c < 8; c++) if (d[o + (c & 1) + (c >> 1 & 1) * NX + (c >> 2) * SX] > 0) m |= 1 << c;
      if (m === 0 || m === 255) continue; let x = 0, y = 0, z = 0, n = 0;
      for (const [a, b] of EDGES) { if ((m >> a & 1) === (m >> b & 1)) continue; const da = d[o + (a & 1) + (a >> 1 & 1) * NX + (a >> 2) * SX], db = d[o + (b & 1) + (b >> 1 & 1) * NX + (b >> 2) * SX], t = da / (da - db); x += (a & 1) + t * ((b & 1) - (a & 1)); y += (a >> 1 & 1) + t * ((b >> 1 & 1) - (a >> 1 & 1)); z += (a >> 2) + t * ((b >> 2) - (a >> 2)); n++; }
      const J = .34; x = x / n + (hash(i, j, k) - .5) * J; y = y / n + (hash(i + 91, j, k) - .5) * J * .7; z = z / n + (hash(i, j + 57, k) - .5) * J;
      idx[cell(i, j, k)] = nv++; vs.push(OX + (i + x) * V, OY + (j + y) * V, OZ + (k + z) * V);
    }
    if (!nv) return null;
    const ao = new Float32Array(nv).fill(-1), g = [0, 0, 0], pos = [], nor = [], uv = [], dat = [];
    const A = i => { if (ao[i] < 0) { const x = vs[i * 3], y = vs[i * 3 + 1], z = vs[i * 3 + 2]; this.grad(x, y, z, g); ao[i] = this.sky(x, y, z, g[0], g[1], g[2]); } return ao[i]; };
    const tri = (a, b, c) => {
      const ax = vs[a * 3], ay = vs[a * 3 + 1], az = vs[a * 3 + 2], bx = vs[b * 3], by = vs[b * 3 + 1], bz = vs[b * 3 + 2], cx = vs[c * 3], cy = vs[c * 3 + 1], cz = vs[c * 3 + 2];
      let nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay), ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az), nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); const l = Math.hypot(nx, ny, nz); if (l < 1e-6) return; nx /= l; ny /= l; nz /= l;
      const mx = (ax + bx + cx) / 3, my = (ay + by + cy) / 3, mz = (az + bz + cz) / 3, ly = this.layerAt(mx - nx * .12, my - ny * .12, mz - nz * .12, ny), t = .9 + .2 * hash(mx * 50, my * 50, mz * 50), X = Math.abs(nx), Y = Math.abs(ny), Z = Math.abs(nz), s = ly === L.COAL ? .5 : ly === L.GOLD || ly === L.GEM ? .55 : .36;
      for (const q of [a, b, c]) { const x = vs[q * 3], y = vs[q * 3 + 1], z = vs[q * 3 + 2]; pos.push(x, y, z); nor.push(nx, ny, nz); if (Y >= X && Y >= Z) uv.push(x * s, z * s); else if (X > Z) uv.push(z * s, y * s); else uv.push(x * s, y * s); dat.push(ly, A(q), t); }
    };
    const quad = (a, b, c, e, flip) => { if (a < 0 || b < 0 || c < 0 || e < 0) return; if (flip) { const t = b; b = e; e = t; } const D = (p, q) => (vs[p * 3] - vs[q * 3]) ** 2 + (vs[p * 3 + 1] - vs[q * 3 + 1]) ** 2 + (vs[p * 3 + 2] - vs[q * 3 + 2]) ** 2; if (D(a, c) < D(b, e)) { tri(a, b, c); tri(a, c, e); } else { tri(a, b, e); tri(b, c, e); } };
    for (let k = k0; k < k0 + CH; k++) for (let j = j0; j < j0 + CH; j++) for (let i = i0; i < i0 + CH; i++) {
      if (i < 1 || j < 1 || k < 1 || i >= NX - 1 || j >= NY - 1 || k >= NZ - 1) continue; const o = i + NX * j + SX * k, s = d[o] > 0;
      if (s !== d[o + 1] > 0) quad(idx[cell(i, j - 1, k - 1)], idx[cell(i, j, k - 1)], idx[cell(i, j, k)], idx[cell(i, j - 1, k)], !s);
      if (s !== d[o + NX] > 0) quad(idx[cell(i - 1, j, k - 1)], idx[cell(i - 1, j, k)], idx[cell(i, j, k)], idx[cell(i, j, k - 1)], !s);
      if (s !== d[o + SX] > 0) quad(idx[cell(i - 1, j - 1, k)], idx[cell(i, j - 1, k)], idx[cell(i, j, k)], idx[cell(i - 1, j, k)], !s);
    }
    return pos.length ? { pos: new Float32Array(pos), nor: new Float32Array(nor), uv: new Float32Array(uv), dat: new Float32Array(dat) } : null;
  }
}
const MESHI = new Int32Array((CH + 2) ** 3), EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], STEPS = [.5, 1.1, 1.9, 3.1, 5, 8, 12];
const DIRS = []; for (let i = 0; i < 16; i++) { const y = 1 - (i + .5) / 16 * 1.25, r = Math.sqrt(1 - y * y), a = i * 2.39996; DIRS.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
