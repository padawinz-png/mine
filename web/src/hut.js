// The farmhouse: a small log cabin with a bed, a stone fireplace, an iron stove beside it, a table and a chest.
// The door is in the east end, towards the path. Everything that stands still is one mesh.
import * as THREE from 'three';
import { L, HUT } from './world.js';
import { Geo, M4 } from './props.js';
import { rng } from './noise.js';
import { makeMaterial } from './material.js';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI;
const FLOOR = .12, EAVE = 2.36, RIDGE = 3.75, LOG = .128, STEP = .225, PORCH = 1.15;

// models made by tools/hut: several parts in one file
function unpackParts(data, list, dark = 1) {
  const s = atob(data), D = new Uint8Array(s.length), G = {}; for (let i = 0; i < s.length; i++) D[i] = s.charCodeAt(i); const V = new DataView(D.buffer);
  for (const [k, [at, n, ni]] of Object.entries(list)) {
    const g = G[k] = new THREE.BufferGeometry(), a = { position: [3, new Float32Array(n * 3)], normal: [3, new Float32Array(n * 3)], auv: [2, new Float32Array(n * 2)], adat: [3, new Float32Array(n * 3)], color: [3, new Float32Array(n * 3)] };
    for (let i = 0; i < n; i++) { const o = at + i * 20; for (let c = 0; c < 3; c++) { a.position[1][i * 3 + c] = V.getInt16(o + c * 2, true) / 4000; a.normal[1][i * 3 + c] = V.getInt8(o + 10 + c) / 127; a.color[1][i * 3 + c] = (D[o + 14 + c] / 255) ** 2; } a.auv[1][i * 2] = V.getInt16(o + 6, true) / 512; a.auv[1][i * 2 + 1] = V.getInt16(o + 8, true) / 512; a.adat[1].set([D[o + 13], D[o + 17] / 252 * dark, 1], i * 3); }
    for (const [name, [w, d]] of Object.entries(a)) g.setAttribute(name, new THREE.BufferAttribute(d, w)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(D.buffer.slice(at + n * 20, at + n * 20 + ni * 2)), 1));
  }
  return G;
}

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

  // ---- the chimney above the roof. Everything inside is a model from tools/hut/furniture.py; here are only the places you bump into.
  const FX = -A + .13, fx = FX + .36, box3 = (x, z, w, d, h, kind) => solid(x - w / 2, 0, z - d / 2, x + w / 2, h, z + d / 2, kind);
  const course = (z0, z1, y, h, depth) => { let z = z0; while (z < z1 - .01) { let w = rr(.2, .36); if (z1 - z - w < .14) w = z1 - z; box(FX + depth / 2, y + h / 2, z + w / 2, depth + rr(-.02, .04), h - .008, w - .008, L.ROCK, { tint: rr(.82, 1.12), jit: .10 }, [0, rr(-.03, .03), 0], 1.1); z += w; } };
  for (let y = RIDGE - .42; y < RIDGE + .75; y += .2) course(-.44, .44, y, .2, .50); for (const [y, w] of [[RIDGE + .80, 1.06], [RIDGE + .9, .94]]) box(FX + .25, y, 0, w * .62, .1, w, L.ROCK, { tint: .8 }); cyl(FX + .25, RIDGE + 1.02, 0, .13, .2, 8, L.ROCK, { tint: .5 });
  solid(FX - .1, 0, -.84, FX + .64, 3, .84, 'stone'); solid(FX, 0, -.94, FX + 1.05, FLOOR + .1, .94, 'stone');
  box3(FX + .43, 1.36, .80, .80, .82, 'stone'); box3(FX + .36, -1.41, .70, .84, .75); box3(A - 1.19, -B + .65, 2.10, 1.04, .62); box3(.85, B - .53, 1.26, .72, .87); box3(-.72, -B + .38, .90, .50, .62);      // stove, log box, bed, table, chest

  // shade: what faces the inside of the hut gets little light from the sky
  for (let i = 0; i < G.p.length; i += 3) { const x = G.p[i] + G.n[i] * .2 - X, y = G.p[i + 1] + G.n[i + 1] * .2, z = G.p[i + 2] + G.n[i + 2] * .2 - Z; if (y > roofY(z)) continue; if (Math.abs(x) < A && Math.abs(z) < B) G.d[i + 1] *= (.36 + .22 * Math.max(0, x / A)) * (Math.max(Math.abs(x) / A, Math.abs(z) / B) > .9 && y < EAVE ? .30 + .85 * Math.hypot(G.n[i], G.n[i + 2]) ** 3 : 1);      // darker between the logs
    else if (x > 0 && x < A + PORCH && Math.abs(z) < B + .3) G.d[i + 1] *= .72; }
  const g = new THREE.Group(), o = new THREE.Mesh(G.build(), mat); o.castShadow = o.receiveShadow = true; g.add(o);

  // ---- the furniture. The roof already shades it, so it casts no shadows of its own, and it is only drawn when you are near.
  const info = window.ASSETS.hutParts, parts = unpackParts(window.ASSETS.hut, info, .62), room = new THREE.Group(), metal = makeMaterial({ vertexColors: true, envMapIntensity: .22 }, { gloss: true }), lit = new THREE.MeshBasicMaterial({ color: 0xffc56b }); g.add(room);
  for (const k in parts) { const m = new THREE.Mesh(parts[k], k === 'globe' ? lit : metal), [, , , x, y, z] = info[k]; m.position.set(X + x, y, Z + z); m.receiveShadow = k !== 'globe'; room.add(m); }

  // ---- flames and embers
  const u = { t: { value: 0 } }, F = new THREE.BufferGeometry(), P = [], Q = []; for (const [x, z, w, h, r] of [[.02, 0, .62, .56, 0], [-.08, .06, .46, .66, .5], [.09, -.08, .40, .42, -.5]]) { const c = Math.sin(r) * w / 2, s = Math.cos(r) * w / 2, q = [[c, 0, s, 0, 0], [-c, 0, -s, 1, 0], [-c, h, -s, 1, 1], [c, h, s, 0, 1]].map(a => [X + fx + x + a[0], .30 + a[1], Z + z + a[2], a[3], a[4]]); for (const i of [0, 1, 2, 0, 2, 3]) { P.push(...q[i].slice(0, 3)); Q.push(q[i][3], q[i][4], x * 40 + 3); } }
  F.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); F.setAttribute('a', new THREE.Float32BufferAttribute(Q, 3));
  const flame = new THREE.Mesh(F, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: 'attribute vec3 a; varying vec3 v; void main(){ v=a; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 v; uniform float t;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){ float y=v.y, w=n(vec2(v.x*4.+v.z,y*3.-t*2.6))*.65+n(vec2(v.x*9.-v.z,y*6.-t*4.6))*.35; float x=abs(v.x-.5+(w-.5)*.35*y)*2.; float f=(1.-x)*1.5*(1.-y*.55)-y*1.15+(w-.42)*1.1; f*=smoothstep(0.,.10,y+.04)*smoothstep(1.,.8,x); f=clamp(f,0.,1.); if(f<.02) discard; vec3 c=mix(vec3(1.,.13,.01),vec3(1.,.62,.12),smoothstep(.15,.7,f)); c=mix(c,vec3(1.,.93,.6),smoothstep(.7,1.,f)); gl_FragColor=vec4(c*smoothstep(0.,.35,f)*1.1,1.);\n#include <colorspace_fragment>\n}` })); flame.renderOrder = 1001; room.add(flame);
  const hot = new THREE.MeshBasicMaterial({ color: 0xff6a1c }), glow = (geo, x, y, z) => { const m = new THREE.Mesh(geo, hot); m.position.set(X + x, y, Z + z); room.add(m); }; glow(new THREE.BoxGeometry(.36, .03, .52), fx, .245, 0); glow(new THREE.BoxGeometry(.006, .09, .15), FX + .42 + .323, .61, 1.205);
  const lamp = V3(X + fx + .55, .95, Z); lamp.fire = true; let puff = 0, snap = 1;
  return { group: g, lamp, metal, shine(tex) { metal.envMap = tex; }, inside: (x, z) => Math.abs(x - X) < A && Math.abs(z - Z) < B,
    update(dt, P, smoke, play) { const d = Math.hypot(P.x - X, P.z - Z); room.visible = d < 30; u.t.value = (u.t.value + dt) % 600; if (d < 60 && (puff -= dt) < 0) { puff = .75; smoke({ x: X + FX + .25, y: RIDGE + 1.2, z: Z }); } if (d < 5 && (snap -= dt) < 0) { snap = .08 + Math.random() ** 2 * .9; play('fire'); } } };
}
