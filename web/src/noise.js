// Small deterministic noise toolkit (same world on every device).
const P = new Uint8Array(512);
{ let s = 1337; const a = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { s = (s * 1103515245 + 12345) & 0x7fffffff; const j = s % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  for (let i = 0; i < 512; i++) P[i] = a[i & 255]; }
const f = t => t * t * t * (t * (t * 6 - 15) + 10);
const g = (h, x, y, z) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : (h === 12 || h === 14 ? x : z); return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); };
export function n3(x, y, z) {
  const X0 = Math.floor(x), Y0 = Math.floor(y), Z0 = Math.floor(z), X = X0 & 255, Y = Y0 & 255, Z = Z0 & 255;
  x -= X0; y -= Y0; z -= Z0; const u = f(x), v = f(y), w = f(z);
  const A = P[X] + Y, B = P[X + 1] + Y, AA = P[A] + Z, AB = P[A + 1] + Z, BA = P[B] + Z, BB = P[B + 1] + Z;
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(g(P[AA], x, y, z), g(P[BA], x - 1, y, z), u), l(g(P[AB], x, y - 1, z), g(P[BB], x - 1, y - 1, z), u), v),
    l(l(g(P[AA + 1], x, y, z - 1), g(P[BA + 1], x - 1, y, z - 1), u), l(g(P[AB + 1], x, y - 1, z - 1), g(P[BB + 1], x - 1, y - 1, z - 1), u), v), w);
}
export function fbm(x, y, z, o = 4) { let s = 0, a = 1, t = 0; for (let i = 0; i < o; i++) { s += a * n3(x, y, z); t += a; a *= .5; x = x * 2 + 11.3; y = y * 2 + 5.7; z = z * 2 + 3.1; } return s / t; }
export function ridge(x, y, z, o = 4) { let s = 0, a = 1, t = 0; for (let i = 0; i < o; i++) { s += a * (1 - 2 * Math.abs(n3(x, y, z))); t += a; a *= .5; x = x * 2 + 11.3; y = y * 2 + 5.7; z = z * 2 + 3.1; } return s / t; }
export const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export function hash(x, y, z) { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
export function rng(s) { return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
