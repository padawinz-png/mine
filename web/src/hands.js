// The farmer's own hands in first person: bare, a little plump, with rolled-up plaid sleeves.
// A fist closes around a handle along y with the thumb on top (+y). It is a right hand: its back faces +x, and the fingers go round the far side (-z).
import * as THREE from 'three';
import { Kit, V3, MATT } from './kit.js';
import { L } from './world.js';
import { blob, smooth } from './blob.js';
const SKIN = [.871, .485, .266], WARM = [.80, .33, .19], NAIL = [1, .70, .52], mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const line = (p, r, k) => p.slice(1).map((b, i) => [...p[i], ...b, r[i], r[i + 1], k]);

// sleeve: from the wrist w towards the elbow e
function arm(K, w, e, rods) {
  const d = V3(...e).sub(V3(...w)).normalize(), at = t => V3(...w).addScaledVector(d, t).toArray(), side = V3().crossVectors(d, V3(0, 1, .2)).normalize(), top = V3().crossVectors(side, d); rods.push([...at(0), ...at(.16), .029, .040, .030]);
  const band = (v, n) => { const f = (v % n + n) % n / n; return f < .42 ? 1 : 0; }, thread = (v, n) => Math.abs((v % n + n) % n / n - .71) < .05; blob(K, [[...at(.085), ...at(.112), .052, .054], [...at(.120), ...at(.50), .050, .066, .008]], .01, .0062, (x, y, z) => { const p = V3(x, y, z).sub(V3(...w)), t = p.dot(d), a = Math.atan2(p.dot(side), p.dot(top)) / 6.2832 * 8, roll = t < .118, u = roll ? a + .5 : a, A = band(t, .058), B = band(u, 1), c = thread(t, .058) || thread(u, 1) ? [.95, .62, .30] : A && B ? [.20, .016, .014] : A || B ? [.40, .030, .022] : [.62, .070, .045]; return c.map(v => v * (roll ? 1.18 : 1)); }, { lay: L.CLOTH, scale: 4, gain: 1.5, fold: (x, y, z) => .0022 * Math.sin((x + y * 1.3) * 70 + z * 45) + .0014 * Math.sin(z * 90 - y * 60) });
}
const skin = (K, rods, warm, nails) => blob(K, rods, .012, .0036, (x, y, z) => { let c = SKIN; for (const [a, b, d, r] of warm) c = mix(c, WARM, .55 * (1 - smooth(r * .4, r, Math.hypot(x - a, y - b, z - d)))); for (const [a, b, d, r] of nails) if (Math.hypot(x - a, y - b, z - d) < r) c = NAIL; return c; }, { lay: MATT, gain: 1.12 });

// g: how thick the handle is
export function fist({ g = .026, wrist = [.046, -.022, .074], elbow = [.35, -.5, .9] } = {}) {
  const K = new Kit(5, 2), R = g + .0135, rods = [], warm = [], nails = [], P = (a, r, y) => { const q = a * Math.PI / 180; return [Math.cos(q) * r, y, Math.sin(q) * r]; };
  for (let i = 0; i < 4; i++) { const y = [.041, .0145, -.012, -.0365][i], k = [.0142, .0150, .0146, .0130][i], kn = P(-22, R + .010, y); rods.push([wrist[0] - .002 + i * .001, wrist[1] + .012 - i * .008, wrist[2] - .012, ...kn, .022, k + .0025, .020]); warm.push([...P(-24, R + .022, y), .017]); }
  rods.push([.040, .020, .040, .034, -.022, .046, .022, .022, .020]);      // the ball of the thumb
  for (let i = 0; i < 4; i++) { const y = [.041, .0145, -.012, -.0365][i], k = [.0142, .0150, .0146, .0130][i], q = [-22, -62, -104, -146, -188, -222]; rods.push(...line(q.map((a, j) => P(a, R + [.010, .006, .001, .001, 0, .001][j], y - j * .0008)), [k + .002, k + .001, k, k, k * .97, k * .90], .0045)); warm.push([...P(-105, R + k, y), .013]); }
  rods.push(...line([[.034, .022, .058], [.004, .046, .058], [-.026, .055, .040], [-.046, .056, .012]], [.0205, .0175, .0158, .0138], .007)); warm.push([-.028, .066, .044, .015]); nails.push([-.050, .068, .020, .0105]); arm(K, wrist, elbow, rods); skin(K, rods, warm, nails); return K.build();
}
// an open hand with the palm up, for things that are carried
export function palm() {
  const K = new Kit(5, 2), rods = [], warm = [], nails = [], w = [.026, -.108, .086]; for (let i = 0; i < 4; i++) { const x = [.030, .004, -.022, -.047][i], z = [-.030, -.038, -.032, -.018][i], l = [.9, 1, .93, .76][i], k = [.0148, .0154, .0148, .0132][i]; rods.push([w[0] - i * .008, w[1] + .004, w[2] - .015, x, -.098, z, .023, k + .004, .022]); rods.push(...line([[x, -.098, z], [x * 1.1, -.092, z - .036 * l], [x * 1.12, -.076, z - .062 * l], [x * 1.08, -.056, z - .078 * l]], [k + .003, k + .001, k, k * .9], .005)); warm.push([x * 1.08, -.050, z - .078 * l, .017]); }
  rods.push([-.030, -.100, .045, -.036, -.096, .012, .020, .018, .02]); rods.push(...line([[.036, -.098, .056], [.066, -.086, .030], [.082, -.066, .004], [.084, -.046, -.014]], [.024, .0185, .0165, .0140], .010)); warm.push([.084, -.040, -.018, .018]); arm(K, w, [.30, -.52, .78], rods); skin(K, rods, warm, nails); return K.build();
}
