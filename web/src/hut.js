// The lumberjack's hut: a small log cabin with a bed, a stone fireplace, an iron stove beside it, a table and a chest.
// The door is in the east end, towards the path. Everything that stands still is one mesh.
import * as THREE from 'three';
import { L, HUT } from './world.js';
import { Geo, M4 } from './props.js';
import { rng } from './noise.js';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI;
const FLOOR = .12, EAVE = 2.36, RIDGE = 3.75, LOG = .128, STEP = .225, PORCH = 1.15;

export function buildHut(mat, colliders) {
  const G = new Geo(), R = rng(61), rr = (a, b) => a + (b - a) * R(), X = HUT.x, Z = HUT.z, A = HUT.w / 2 - .15, B = HUT.d / 2 - .15;      // A, B: from the middle to the middle of the walls
  const box = (x, y, z, w, h, d, lay, o = {}, r = [0, 0, 0], s = 1.3) => G.add(new THREE.BoxGeometry(w, h, d), M4(X + x, y, Z + z, ...r), lay, s, { vary: .12, R, ...o });
  const cyl = (x, y, z, r0, h, k, lay, o = {}, r = [0, 0, 0], r1 = r0, s = 1.5) => G.add(new THREE.CylinderGeometry(r1, r0, h, k), M4(X + x, y, Z + z, ...r), lay, s, { grain: 'cyl', vary: .12, R, ...o });
  const solid = (x0, y0, z0, x1, y1, z1, kind = 'wood') => colliders.push({ min: [X + x0, y0, Z + z0], max: [X + x1, y1, Z + z1], kind });
  // a round log from a to b along x or z, with growth rings on its ends
  const log = (dir, a, b, at, y, r = LOG, lay = L.TIMBER, t = rr(.86, 1.08)) => {
    const l = b - a, m = dir === 'x' ? M4(X + (a + b) / 2, y, Z + at, rr(0, 6), 0, PI / 2, 1, 1, 1) : M4(X + at, y, Z + (a + b) / 2, PI / 2, 0, 0), K = 8; if (dir === 'x') m.copy(M4(X + (a + b) / 2, y, Z + at, 0, 0, PI / 2));
    G.add(new THREE.CylinderGeometry(r, r, l, K, 1, true), m, lay, 1.5, { grain: 'cyl', vary: .10, R, tint: t });
    for (const s of [-1, 1]) for (let i = 0; i < K; i++) { const p = [V3(0, s * l / 2, 0), ...[i, i + 1].map(q => V3(Math.sin(q / K * 2 * PI) * r, s * l / 2, Math.cos(q / K * 2 * PI) * r))]; if (s < 0) [p[1], p[2]] = [p[2], p[1]]; const U = p.map(v => [.5 + v.x / (r * 2.2), .5 + v.z / (r * 2.2)]); G.tri(p.map(v => v.applyMatrix4(m)), L.RINGS, U, 1, t); }
  };

  // ---- floor and walls. A hole is [from, to, bottom, top].
  for (let i = 0; i < 15; i++) box(0, FLOOR - .03, -B + (i + .5) * 2 * B / 15, 2 * A, .06, 2 * B / 15 - .012, L.PLANKS, { grain: 'x', tint: rr(.72, .95) }, [0, 0, 0], .9); solid(-A - .1, -.3, -B - .1, A + .1, FLOOR, B + .1);
  box(A + PORCH / 2 + .1, FLOOR - .05, 0, PORCH, .07, 2 * B, L.PLANKS, { grain: 'z', tint: .75 }, [0, 0, 0], .9); solid(A, -.3, -B, A + PORCH + .1, FLOOR - .01, B); for (const z of [-B, 0, B]) box(A + PORCH / 2, .02, z, PORCH, .1, .16, L.ROCK);
  const DOOR = [HUT.door - Z - .52, HUT.door - Z + .52, 0, 1.96], ROWS = Math.round((EAVE - .16) / STEP);
  const slope = (RIDGE - EAVE) / B; const wall = (dir, at, half, y0, holes) => {
    for (let i = 0; i < ROWS; i++) { const y = y0 + i * STEP, e = dir === 'x' ? .26 : Math.min(.26, (RIDGE - y - LOG - .05) / slope - B); let a = -half - e; const cut = holes.filter(h => y + LOG * .6 > h[2] && y - LOG * .6 < h[3]).sort((p, q) => p[0] - q[0]); for (const h of cut) { log(dir, a, h[0], at, y); a = h[1]; } log(dir, a, half + e - .06 * R(), at, y); }
    // pale clay between the logs
    const fill = (a, b, lo, hi) => { if (b - a < .02 || hi - lo < .02) return; const w = dir === 'x' ? [b - a, hi - lo, .15] : [.15, hi - lo, b - a]; box(dir === 'x' ? (a + b) / 2 : at, (lo + hi) / 2, dir === 'x' ? at : (a + b) / 2, ...w, L.ROCK, { tint: 1.45, vary: .05 }); };
    let a = -half; const top = y0 + (ROWS - 1) * STEP; for (const h of holes) { fill(a, h[0], .1, top); fill(h[0], h[1], .1, h[2]); fill(h[0], h[1], h[3], top); a = h[1]; } fill(a, half, .1, top);
    // frames round the openings
    for (const [p, q, lo, hi] of holes) { const f = (u, y, l, h) => dir === 'x' ? box(u, y, at, l, h, .32, L.PLANKS, { grain: h > l ? 'cyl' : 'x', tint: .8 }) : box(at, y, u, .32, h, l, L.PLANKS, { grain: h > l ? 'cyl' : 'z', tint: .8 }); for (const u of [p + .03, q - .03]) f(u, (Math.max(lo, FLOOR) + hi) / 2, .06, hi - Math.max(lo, FLOOR)); f((p + q) / 2, hi - .03, q - p + .12, .06); if (lo > .5) { f((p + q) / 2, lo + .03, q - p + .16, .06); const bar = (l, h) => dir === 'x' ? box((p + q) / 2, (lo + hi) / 2, at, l, h, .035, L.TIMBER) : box(at, (lo + hi) / 2, (p + q) / 2, .035, h, l, L.TIMBER); bar(q - p, .035); bar(.035, hi - lo); } }
  };
  const WIN = [1.1725, 1.8475], north = [-1.15, -.25, ...WIN], south = [.35, 1.35, ...WIN];
  wall('x', -B, A, .16, [north]); wall('x', B, A, .16, [south]); wall('z', -A, B, .16 + STEP / 2, []); wall('z', A, B, .16 + STEP / 2, [DOOR]);
  for (const s of [-1, 1]) solid(-A - .3, -.3, s * B - .15, A + .3, 2.5, s * B + .15); solid(-A - .15, -.3, -B, -A + .15, 2.5, B); solid(A - .15, -.3, -B, A + .15, 2.5, DOOR[0]); solid(A - .15, -.3, DOOR[1], A + .15, 2.5, B);

  // ---- roof: purlins, boards underneath, shingles on top
  const over = .42, x0 = -A - .45, x1 = A + PORCH + .25, run = B + over, rise = run * slope, an = Math.atan(slope), len = Math.hypot(run, rise), roofY = z => RIDGE - Math.abs(z) * slope;
  log('x', x0 + .1, x1 - .1, 0, RIDGE - .13, .10, L.TIMBER, .8); for (const s of [-1, 1]) { log('x', x0 + .1, x1 - .1, s * B * .52, roofY(B * .52) - .14, .085, L.TIMBER, .78); log('x', x0 + .1, x1 - .1, s * B, EAVE - .1, .115, L.TIMBER, .82); }
  for (const x of [-.9, 1.2]) log('z', -B, B, x, EAVE - .02, .085, L.TIMBER, .78);
  for (const s of [-1, 1]) {
    const N = 8, n = V3(0, Math.cos(an), s * Math.sin(an)), dn = V3(0, -Math.sin(an), s * Math.cos(an)), W = x1 - x0;
    for (let i = 0; i < N; i++) { const t = (i + .5) / N; box((x0 + x1) / 2, RIDGE - rise * t, s * run * t, W - .1, .025, len / N + .01, L.PLANKS, { grain: 'x', tint: rr(.68, .9) }, [s * an, 0, 0], .9); }
    for (let i = 0; i < 10; i++) for (let k = 0; k < 13; k++) { const w = W / 13, a = V3(X + x0 + k * w, RIDGE + .03, Z).addScaledVector(dn, i * (len + .1) / 10).addScaledVector(n, .012 + rr(0, .014)), b = a.clone().addScaledVector(dn, (len + .1) / 10 + .03).addScaledVector(n, .035), a1 = a.clone().add(V3(w, 0, 0)), b1 = b.clone().add(V3(w, 0, 0)), u = k * .5, v = i / 3 * .5, t = rr(.75, 1.1); const uv = p => [p.x * .42, 1 - (p === a || p === a1 ? v : v + .17)]; for (const T of s > 0 ? [[a, b, b1], [a, b1, a1]] : [[a, b1, b], [a, a1, b1]]) G.tri(T, L.SHINGLE, T.map(uv), 1, t); }
    for (const x of [x0 + .02, x1 - .02]) box(x, RIDGE - rise / 2 - .01, s * run / 2, .05, .16, len, L.PLANKS, { grain: 'z', tint: .7 }, [s * an, 0, 0]);      // boards along the edge of the roof
  }
  box((x0 + x1) / 2, RIDGE + .07, 0, x1 - x0, .05, .26, L.PLANKS, { grain: 'x', tint: .7 });
  // gables of upright boards
  for (const x of [-A, A]) { const N = 14, top = .16 + STEP * (ROWS - .5) + .05; for (let i = 0; i < N; i++) { const a = -B + i * 2 * B / N, b = a + 2 * B / N - .008, h = z => Math.max(top - .05, roofY(z) - .03), q = [[a, top - .1], [b, top - .1], [b, h(b)], [a, h(a)]].map(([z, y]) => V3(X + x + (i % 2) * .012, y, Z + z)), U = q.map(p => [p.z * .9, p.y * .9]), t = rr(.72, 1); if (h((a + b) / 2) < top) continue; G.tri([q[0], q[2], q[1]], L.PLANKS, [U[0], U[2], U[1]], 1, t); G.tri([q[0], q[3], q[2]], L.PLANKS, [U[0], U[3], U[2]], 1, t); } }
  for (const s of [-1, 1]) { cyl(A + PORCH, EAVE / 2 - .05, s * (B - .05), .085, EAVE - .2, 8, L.TIMBER, { tint: .85 }, [0, 0, 0], .075); solid(A + PORCH - .1, -.3, s * (B - .05) - .1, A + PORCH + .1, EAVE, s * (B - .05) + .1); }
  // the door stands open against the front wall
  { const z = DOOR[0] - .50, x = A + .21; for (let i = 0; i < 5; i++) box(x, 1.07, z - .40 + i * .2, .045, 1.84, .19, L.PLANKS, { grain: 'cyl', tint: rr(.8, 1.02) }); for (const y of [.42, 1.68]) box(x + .035, y, z, .035, .13, .94, L.PLANKS, { grain: 'z', tint: .7 }); box(x + .035, 1.05, z, .03, .12, 1.36, L.PLANKS, { grain: 'z', tint: .7 }, [.93, 0, 0]); for (const y of [.42, 1.68]) box(x + .02, y, DOOR[0] - .12, .07, .05, .3, L.STEEL, { tint: .3 }); cyl(x + .07, 1.05, z - .38, .012, .16, 6, L.STEEL, { tint: .3 }); }
  { const a = A + .35, b = -B + .55; box(a + .18, .52, b, .34, .05, 1.0, L.PLANKS, { grain: 'z' }); for (const z of [-.38, .38]) box(a + .18, .30, b + z, .28, .40, .07, L.TIMBER, { grain: 'cyl', tint: .85 }); solid(a, 0, b - .5, a + .36, .55, b + .5); }      // bench on the porch
  box(A + PORCH + .38, .03, HUT.door - Z, .42, .14, 1.0, L.ROCK, { jit: .05 });
  // firewood stacked along the south wall
  for (let row = 0; row < 5; row++) for (let i = 0; i < 9 - row % 2; i++) log('z', B + .2, B + .62, -1.55 + i * .185 + (row % 2) * .09, .10 + row * .16, .083, [L.BARK, L.BIRCH, L.OBARK][Math.floor(R() * 3)]); solid(-1.7, -.2, B + .1, .15, .85, B + .68);

  // ---- fireplace of rough stones in the west end
  const FX = -A + .13, stone = (x, y, z, w, h, d, t = 1) => box(x, y, z, w, h, d, L.ROCK, { tint: t * rr(.82, 1.12), jit: .10 }, [0, rr(-.03, .03), 0], 1.1);
  const course = (z0, z1, y, h, depth, t) => { let z = z0; while (z < z1 - .01) { let w = rr(.2, .36); if (z1 - z - w < .14) w = z1 - z; stone(FX + depth / 2, y + h / 2, z + w / 2, depth + rr(-.02, .04), h - .008, w - .008, t); z += w; } };
  const HW = .82, OW = .42, OH = .98, DEP = .62; box(FX + .52, FLOOR + .05, 0, 1.05, .11, 2 * HW + .16, L.ROCK, { tint: .85 }, [0, 0, 0], 1);      // hearth
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) course(s < 0 ? -HW : OW, s < 0 ? -OW : HW, FLOOR + .1 + i * .176, .176, DEP);
  box(FX + .05, .62, 0, .08, .9, 2 * OW + .1, L.ROCK, { tint: .16 }); box(FX + DEP / 2 + .02, OH + .02, 0, DEP + .06, .12, 2 * HW + .1, L.TIMBER, { grain: 'z', tint: .75 }); box(FX + DEP / 2 + .05, OH + .30, 0, DEP + .16, .055, 2 * HW + .24, L.PLANKS, { grain: 'z', tint: .95 }); course(-HW, HW, OH + .08, .19, DEP);
  for (let i = 0; i < 5; i++) { const k = (i + 1) / 5, w = HW * (1 - .42 * k); course(-w, w, OH + .33 + i * .19, .19, DEP * (1 - .16 * k)); }
  for (let y = OH + .33 + .95; y < RIDGE + .75; y += .2) course(-.44, .44, y, .2, .50); for (const [y, w] of [[RIDGE + .80, 1.06], [RIDGE + .9, .94]]) box(FX + .25, y, 0, w * .62, .1, w, L.ROCK, { tint: .8 }); cyl(FX + .25, RIDGE + 1.02, 0, .13, .2, 8, L.ROCK, { tint: .5 });
  solid(FX - .1, 0, -HW, FX + DEP, 3, HW, 'stone'); solid(FX, 0, -HW - .05, FX + 1.05, FLOOR + .1, HW + .05, 'stone');
  // the fire: burnt logs on iron dogs, a pot on a hook above
  const fx = FX + .36; for (const s of [-1, 1]) { box(fx, .27, s * .2, .42, .03, .03, L.STEEL, { tint: .2 }); box(fx + .21, .33, s * .2, .03, .2, .03, L.STEEL, { tint: .2 }); } for (const [x, y, r] of [[-.08, .33, .055], [.07, .33, .06], [0, .43, .05]]) G.add(new THREE.CylinderGeometry(r, r, .62, 7), M4(X + fx + x, y, Z, PI / 2, rr(-.12, .12), 0), L.BARK, 1.5, { grain: 'cyl', tint: .35, R });
  for (const [z, l, h] of [[-.62, L.CLOTH, .13], [-.42, L.STEEL, .17], [.1, L.HANDLE, .10], [.55, L.STEEL, .12]]) cyl(FX + .4, OH + .328 + h / 2, z, .05, h, 9, l, { tint: l === L.STEEL ? .5 : 1 });

  // ---- iron stove beside the fireplace, its pipe goes into the chimney
  { const x = FX + .42, z = 1.36, I = L.STEEL, iron = { tint: .26, vary: .05 }, light = { tint: .42, vary: .05 }; box(x, .52, z, .62, .46, .66, I, iron); box(x, .765, z, .70, .035, .74, I, light); box(x, .285, z, .66, .03, .70, I, light); for (const a of [-1, 1]) for (const b of [-1, 1]) cyl(x + a * .27, .20, z + b * .29, .022, .17, 6, I, iron, [0, 0, 0], .032);
    box(x + .32, .55, z - .10, .03, .26, .32, I, light); cyl(x + .345, .55, z + .09, .012, .10, 6, I, { tint: .8 }, [PI / 2, 0, 0]); box(x + .32, .53, z + .21, .02, .30, .16, I, light); for (const [a, b] of [[.14, -.17], [.14, .17]]) { cyl(x + a, .786, z + b, .115, .012, 12, I, { tint: .55, vary: .03 }); cyl(x + a, .793, z + b, .075, .012, 12, I, { tint: .34, vary: .03 }); }
    cyl(x - .18, 1.22, z, .065, .92, 9, I, iron); const p0 = V3(x - .18, 1.66, z), p1 = V3(FX + .3, 2.0, .30), d = p1.clone().sub(p0), q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.clone().normalize()), m = new THREE.Matrix4().compose(p0.clone().add(p1).multiplyScalar(.5).add(V3(X, 0, Z)), q, V3(1, 1, 1)); G.add(new THREE.CylinderGeometry(.065, .065, d.length() + .06, 9), m, I, 1.5, { grain: 'cyl', ...iron, R });
    // kettle and frying pan
    const ky = .80; cyl(x + .14, ky + .075, z - .17, .10, .15, 12, I, { tint: .62 }, [0, 0, 0], .075); cyl(x + .14, ky + .16, z - .17, .05, .02, 10, I, { tint: .5 }); G.add(new THREE.IcosahedronGeometry(.018, 0), M4(X + x + .14, ky + .185, Z + z - .17), L.HANDLE, 3, { R }); cyl(x + .27, ky + .10, z - .17, .016, .13, 6, I, { tint: .62 }, [0, 0, -.8]); for (const s of [-1, 1]) box(x + .14, ky + .21, z - .17 + s * .07, .014, .12, .014, I, { tint: .4 }, [s * -.35, 0, 0]); box(x + .14, ky + .265, z - .17, .016, .016, .11, L.HANDLE);
    cyl(x + .14, ky + .02, z + .17, .095, .035, 12, I, { tint: .3 }, [0, 0, 0], .12); box(x + .36, ky + .035, z + .22, .26, .018, .03, I, { tint: .3 }, [0, -.25, 0]); solid(x - .33, 0, z - .37, x + .36, .82, z + .37, 'stone'); }
  // split logs in a box on the other side
  box(FX + .36, .30, -1.40, .60, .05, .78, L.PLANKS, { grain: 'z', tint: .8 }); for (const z of [-1.78, -1.02]) box(FX + .36, .38, z, .62, .42, .04, L.PLANKS, { grain: 'x', tint: .85 }); for (const x of [.06, .67]) box(FX + x, .38, -1.40, .04, .42, .78, L.PLANKS, { grain: 'z', tint: .85 }); for (let i = 0; i < 9; i++) log('z', -1.74, -1.06, FX + .17 + (i % 3) * .19, .40 + Math.floor(i / 3) * .14, .072, i % 2 ? L.BIRCH : L.BARK); solid(FX, 0, -1.82, FX + .7, .75, -.98);

  // ---- bed in the north-east corner: a frame of poles, a straw mattress, a blanket and a pillow
  { const x = A - .15 - 1.05, z = -B + .15 + .50, T = L.TIMBER; for (const a of [-1, 1]) for (const b of [-1, 1]) cyl(x + a * .98, a > 0 ? .55 : .42, z + b * .44, .045, a > 0 ? .88 : .62, 7, T, { tint: .9 }); for (const b of [-1, 1]) log('x', x - .98, x + .98, z + b * .44, .38, .045); for (const y of [.62, .84]) log('z', z - .44, z + .44, x + .98, y, .035); log('z', z - .44, z + .44, x - .98, .60, .035);
    const soft = (cx, cy, cz, w, h, d, lay, tint, f, nx = 8, nz = 5) => { const P = (i, k) => { const u = i / nx * 2 - 1, v = k / nz * 2 - 1, e = Math.pow(Math.max(0, 1 - Math.abs(u) ** 6), .4) * Math.pow(Math.max(0, 1 - Math.abs(v) ** 6), .4); return V3(X + cx + u * w / 2, cy + h * e + f(u, v) * e, Z + cz + v * d / 2); }; for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { const a = P(i, k), b = P(i + 1, k), c = P(i + 1, k + 1), q = P(i, k + 1), U = [a, b, c, q].map(p => [p.x * 1.6, p.z * 1.6]); G.tri([a, q, c], lay, [U[0], U[3], U[2]], 1, tint); G.tri([a, c, b], lay, [U[0], U[2], U[1]], 1, tint); } };
    box(x, .43, z, 1.86, .10, .82, L.STRAW, { tint: 1.1 }); soft(x, .46, z, 1.90, .10, .86, L.SNOW, .72, () => 0); soft(x + .70, .53, z, .42, .13, .66, L.SNOW, .95, (u, v) => .02 * Math.sin(u * 5 + v * 3));
    soft(x - .26, .45, z, 1.42, .16, .98, L.CLOTH, 1, (u, v) => .018 * Math.sin(u * 7 + v * 2) + .012 * Math.sin(v * 9 - u * 3), 12, 8); box(x - .26, .40, z + .485, 1.36, .20, .02, L.CLOTH, { tint: .9 }); solid(x - 1.05, 0, z - .5, x + 1.05, .62, z + .5); }
  // table below the south window, a stool, a plate, a cup and a candle
  { const x = .85, z = B - .15 - .38; for (let i = 0; i < 3; i++) box(x, .84, z - .23 + i * .23, 1.15, .045, .222, L.PLANKS, { grain: 'x', tint: rr(1, 1.2) }, [0, 0, 0], .9); for (const a of [-1, 1]) for (const b of [-1, 1]) box(x + a * .48, .47, z + b * .26, .07, .72, .07, L.TIMBER, { grain: 'cyl', tint: .9 }); solid(x - .58, 0, z - .35, x + .58, .87, z + .35);
    cyl(x - .12, .872, z - .1, .07, .016, 12, L.SNOW, { tint: .8 }, [0, 0, 0], .115); cyl(x + .22, .91, z - .14, .04, .09, 9, L.STEEL, { tint: .8 }); cyl(x + .40, .875, z + .12, .055, .015, 9, L.STEEL, { tint: .5 }); cyl(x + .40, .935, z + .12, .018, .11, 7, L.SNOW, { tint: 1.1 }); G.add(new THREE.IcosahedronGeometry(.085, 1), M4(X + x - .38, .92, Z + z + .08, 0, .4, 0, 1.45, .75, 1), L.HANDLE, 2, { tint: 1.1, R });
    const sx = .75, sz = z - .62; cyl(sx, .56, sz, .17, .045, 10, L.PLANKS, { tint: 1 }); for (let i = 0; i < 3; i++) { const a = i * 2.094 + .5; cyl(sx + Math.cos(a) * .12, .33, sz + Math.sin(a) * .12, .022, .44, 6, L.TIMBER, {}, [Math.sin(a) * .14, 0, -Math.cos(a) * .14]); } }
  // chest under the north window, a rug, and a hat and coat on pegs beside the door
  { const x = -.72, z = -B + .15 + .24; box(x, .32, z, .82, .38, .42, L.PLANKS, { grain: 'x', tint: .8 }); box(x, .54, z, .86, .07, .46, L.PLANKS, { grain: 'x', tint: .95 }); for (const a of [-.28, .28]) box(x + a, .35, z + .005, .05, .46, .45, L.STEEL, { tint: .3 }); box(x, .46, z + .235, .08, .09, .02, L.STEEL, { tint: .6 }); solid(x - .43, 0, z - .24, x + .43, .58, z + .24); }
  { const N = 16; for (let i = 0; i < N; i++) { const a = i / N * 2 * PI, b = (i + 1) / N * 2 * PI, c = V3(X - .55, FLOOR + .018, Z + .05), P = (t, r) => V3(c.x + Math.cos(t) * r * 1.05, c.y - (r > .7 ? .006 : 0), c.z + Math.sin(t) * r * .8); for (const [r0, r1, l, t] of [[0, .35, L.CLOTH, 1.1], [.35, .55, L.STRAW, .9], [.55, .8, L.CLOTH, .85]]) { const q = [P(a, r0), P(b, r0), P(b, r1), P(a, r1)], U = q.map(v => [v.x * 1.5, v.z * 1.5]); if (r0) G.tri([q[0], q[1], q[2]], l, [U[0], U[1], U[2]], 1, t); G.tri([q[0], q[2], q[3]], l, [U[0], U[2], U[3]], 1, t); } } }
  { const x = A - .17, z = DOOR[1] + .42; box(x, 1.68, z, .03, .09, .62, L.PLANKS, { grain: 'z', tint: .8 }); for (const a of [-.2, .2]) cyl(x - .06, 1.69, z + a, .012, .12, 5, L.HANDLE, {}, [0, 0, PI / 2]); cyl(x - .09, 1.74, z - .2, .15, .012, 12, L.LEATHER, { tint: .9 }, [0, 0, 1.2]); cyl(x - .14, 1.76, z - .2, .085, .10, 10, L.LEATHER, { tint: .9 }, [0, 0, 1.2], .07); box(x - .08, 1.28, z + .2, .10, .78, .34, L.CLOTH, { tint: .65, jit: .06 }); }
  cyl(1.2, EAVE - .32, .1, .006, .38, 4, L.STEEL, { tint: .3 }); const lx = 1.2, ly = EAVE - .62, lz = .1; cyl(lx, ly - .11, lz, .07, .03, 8, L.STEEL, { tint: .4 }); G.add(new THREE.ConeGeometry(.085, .07, 8), M4(X + lx, ly + .12, Z + lz), L.STEEL, 3, { tint: .4, R });

  // shade: what faces the inside of the hut gets little light from the sky
  for (let i = 0; i < G.p.length; i += 3) { const x = G.p[i] + G.n[i] * .2 - X, y = G.p[i + 1] + G.n[i + 1] * .2, z = G.p[i + 2] + G.n[i + 2] * .2 - Z; if (y > roofY(z)) continue; if (Math.abs(x) < A && Math.abs(z) < B) G.d[i / 1 + 1] *= .34 + .22 * Math.max(0, x / A); else if (x > 0 && x < A + PORCH && Math.abs(z) < B + .3) G.d[i + 1] *= .72; }
  const g = new THREE.Group(), o = new THREE.Mesh(G.build(), mat); o.castShadow = o.receiveShadow = true; g.add(o);

  // ---- flames and embers
  const u = { t: { value: 0 } }, F = new THREE.BufferGeometry(), P = [], Q = []; for (const [x, z, w, h, r] of [[.02, 0, .62, .56, 0], [-.08, .06, .46, .66, .5], [.09, -.08, .40, .42, -.5]]) { const c = Math.sin(r) * w / 2, s = Math.cos(r) * w / 2, q = [[c, 0, s, 0, 0], [-c, 0, -s, 1, 0], [-c, h, -s, 1, 1], [c, h, s, 0, 1]].map(a => [X + fx + x + a[0], .30 + a[1], Z + z + a[2], a[3], a[4]]); for (const i of [0, 1, 2, 0, 2, 3]) { P.push(...q[i].slice(0, 3)); Q.push(q[i][3], q[i][4], x * 40 + 3); } }
  F.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); F.setAttribute('a', new THREE.Float32BufferAttribute(Q, 3));
  const flame = new THREE.Mesh(F, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: 'attribute vec3 a; varying vec3 v; void main(){ v=a; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 v; uniform float t;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){ float y=v.y, w=n(vec2(v.x*4.+v.z,y*3.-t*2.6))*.65+n(vec2(v.x*9.-v.z,y*6.-t*4.6))*.35; float x=abs(v.x-.5+(w-.5)*.35*y)*2.; float f=(1.-x)*1.5*(1.-y*.55)-y*1.15+(w-.42)*1.1; f*=smoothstep(0.,.10,y+.04)*smoothstep(1.,.8,x); f=clamp(f,0.,1.); if(f<.02) discard; vec3 c=mix(vec3(1.,.13,.01),vec3(1.,.62,.12),smoothstep(.15,.7,f)); c=mix(c,vec3(1.,.93,.6),smoothstep(.7,1.,f)); gl_FragColor=vec4(c*smoothstep(0.,.35,f)*1.1,1.);\n#include <colorspace_fragment>\n}` })); flame.renderOrder = 1001; g.add(flame);
  const hot = new THREE.MeshBasicMaterial({ color: 0xff6a1c }), glow = (geo, x, y, z) => { const m = new THREE.Mesh(geo, hot); m.position.set(X + x, y, Z + z); g.add(m); return m; }; glow(new THREE.BoxGeometry(.36, .03, .52), fx, .245, 0); glow(new THREE.BoxGeometry(.012, .035, .20), FX + .42 + .338, .47, 1.26);
  const lit = new THREE.Mesh(new THREE.CylinderGeometry(.045, .055, .15, 8), new THREE.MeshBasicMaterial({ color: 0xffc56b })); lit.position.set(X + lx, ly, Z + lz); g.add(lit);
  const lamp = V3(X + fx + .55, .95, Z); lamp.fire = true; let puff = 0, snap = 1;
  return { group: g, lamp, inside: (x, z) => Math.abs(x - X) < A && Math.abs(z - Z) < B,
    update(dt, P, smoke, play) { const d = Math.hypot(P.x - X, P.z - Z); g.children[1].visible = d < 30; u.t.value = (u.t.value + dt) % 600; if (d < 60 && (puff -= dt) < 0) { puff = .75; smoke({ x: X + FX + .25, y: RIDGE + 1.2, z: Z }); } if (d < 5 && (snap -= dt) < 0) { snap = .08 + Math.random() ** 2 * .9; play('fire'); } } };
}
