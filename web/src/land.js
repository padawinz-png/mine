// Ground, water, grass, forest, far mountains and sky.
import * as THREE from 'three';
import { Geo, buildGeo, M4 } from './props.js';
import { L, EDGE, LAKE, POND, WATER, groundH, groundLayer, open, inField, inHut, inBarn, inCoop, onRoad, shore, PASTURE, RUN } from './world.js';
import { trunk, tier, shade, backdrop } from './foliage.js';
import { mountainMaterial, shared } from './material.js';
import { squares } from './squares.js';
import { fbm, ridge, ss, rng, n3 } from './noise.js';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), Y = V3(0, 1, 0);

// which surface lies where: red road, green gravel, blue leaves, black grass; four dots for each metre
export function groundMap() {
  const size = 144, n = 576, d = new Uint8Array(n * n * 4); for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) { const l = groundLayer((i + .5) / n * size - size / 2, (k + .5) / n * size - size / 2), p = (k * n + i) * 4; d[p + 3] = 255; if (l === L.ROAD) d[p] = 255; if (l === L.GRAVEL) d[p + 1] = 255; if (l === L.FOREST) d[p + 2] = 255; }
  { const r = 3, t = new Float32Array(n), go = (o, step, c) => { let s = 0; for (let i = -r; i <= r; i++) s += d[o + Math.max(0, Math.min(n - 1, i)) * step + c]; for (let i = 0; i < n; i++) { t[i] = s / (2 * r + 1); s += d[o + Math.min(n - 1, i + r + 1) * step + c] - d[o + Math.max(0, i - r) * step + c]; } for (let i = 0; i < n; i++) d[o + i * step + c] = t[i]; }; for (let c = 0; c < 3; c++) for (let i = 0; i < n; i++) { go(i * n * 4, 4, c); } for (let c = 0; c < 3; c++) for (let i = 0; i < n; i++) go(i * 4, n * 4, c); }      // soft borders
  const map = new THREE.DataTexture(d, n, n); map.minFilter = map.magFilter = THREE.LinearFilter; map.needsUpdate = true; return { map, size };
}
// the height of the ground on every metre, for the shaders
export function heightMap() { const n = 145, d = new Float32Array(n * n); for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) d[k * n + i] = groundH(i - 72, k - 72); const h = new Uint16Array(d.length); d.forEach((v, i) => h[i] = THREE.DataUtils.toHalfFloat(v)); const t = new THREE.DataTexture(h, n, n, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; t.at = (x, z) => { x = Math.max(0, Math.min(n - 1.001, x + 72)); z = Math.max(0, Math.min(n - 1.001, z + 72)); const i = Math.floor(x), k = Math.floor(z), u = x - i, v = z - k; return (d[k * n + i] * (1 - u) + d[k * n + i + 1] * u) * (1 - v) + (d[k * n + n + i] * (1 - u) + d[k * n + n + i + 1] * u) * v; }; return t; }
export function buildGround(mat, H) {
  const g = new THREE.Group(), R = rng(9), part = (step, lo, hi) => {
    const N = Math.round(hi / step), n = Math.round(lo / step), size = Math.ceil(2 * N / 4), G = [...Array(16)].map(() => new Geo());
    const J = (i, k) => { const x = i * step, z = k * step, e = Math.max(Math.abs(i), Math.abs(k)); let q = e <= n || e >= N ? 0 : step * .34; if (inField(x, z, .8)) q = 0; const X = x + n3(i * .77, 1, k * .77) * q, Z = z + n3(i * .77, 5, k * .77) * q; return V3(X, groundH(X, Z) - (n && e <= n ? .3 : 0), Z); };
    for (let i = -N; i < N; i++) for (let k = -N; k < N; k++) { if (i >= -n && i < n && k >= -n && k < n) continue; const a = J(i, k), b = J(i + 1, k), c = J(i + 1, k + 1), d = J(i, k + 1), q = G[Math.floor((i + N) / size) * 4 + Math.floor((k + N) / size)]; for (const T of [[a, d, c], [a, c, b]]) { const cx = (T[0].x + T[1].x + T[2].x) / 3, cz = (T[0].z + T[1].z + T[2].z) / 3, l = groundLayer(cx, cz); q.tri(T, l, T.map(v => [v.x * .36, v.z * .36]), 1, l === L.FOREST && inField(cx, cz) ? .80 + R() * .1 : .92 + R() * .16); } }
    for (const q of G) if (q.p.length) { if (!lo) for (let i = 0; i < q.p.length; i += 3) { const x = q.p[i], z = q.p[i + 2], v = V3(H.at(x - 1, z) - H.at(x + 1, z), 2, H.at(x, z - 1) - H.at(x, z + 1)).normalize(); q.n[i] = v.x; q.n[i + 1] = v.y; q.n[i + 2] = v.z; } const m = new THREE.Mesh(q.build(), mat); m.receiveShadow = true; g.add(m); }
  };
  part(1, 0, 68); part(6, 66, 240);
  // the mountains around the valley: one smooth surface, painted by height and slope
  const rings = 30, seg = 260, h = (a, r) => { const x = Math.cos(a) * r, z = Math.sin(a) * r, m = ss(205, 330, r) * ss(560, 420, r); return m * Math.max(0, 62 + 62 * ridge(x / 95, 1, z / 95, 5) + 26 * fbm(x / 60, 4, z / 60, 4) + 30 * (ridge(x / 38, 3, z / 38, 3) - .5) + 6 * ridge(x / 15, 2, z / 15, 2)) + 6 - 12 * ss(215, 200, r); }, p = [], ix = [];
  for (let i = 0; i <= rings; i++) for (let k = 0; k <= seg; k++) { const a = (k % seg + (i % 2) * .5) / seg * 6.283185, r = 200 + 355 * (i / rings) ** 1.1; p.push(Math.cos(a) * r, h(a, r), Math.sin(a) * r); if (i < rings && k < seg) { const A = i * (seg + 1) + k, B = A + seg + 1; ix.push(...(i % 2 ? [A, A + 1, B, B, A + 1, B + 1] : [A, A + 1, B + 1, A, B + 1, B])); } }
  const M = new THREE.BufferGeometry(); M.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); M.setIndex(ix); M.computeVertexNormals(); { const n = M.attributes.normal; for (let i = 0; i <= rings; i++) { const a = i * (seg + 1), b = a + seg, v = V3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); for (const e of [a, b]) n.setXYZ(e, v.x, v.y, v.z); } }
  g.add(new THREE.Mesh(M, mountainMaterial())); return g;
}

// the pond and the lake: rippling, see-through near the edge, and frozen in winter
export function buildWater() {
  const u = { t: { value: 0 }, sky: { value: new THREE.Color() }, deep: { value: new THREE.Color(0x1c6478) }, tNoi: shared.tNoi, sun: { value: V3(0, 1, 0) }, sunC: { value: new THREE.Color() }, ice: { value: 0 }, day: { value: 1 } }, g = new THREE.Group();
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: 'varying vec3 w; attribute float a; varying float k; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; k=a; gl_Position=projectionMatrix*viewMatrix*p; }', fragmentShader: `varying vec3 w; varying float k; uniform float t,ice,day; uniform vec3 sky,deep,sun,sunC; uniform sampler2D tNoi;
float s(vec2 p){ return texture2D(tNoi,p*.070+vec2(t*.010,t*.006)).r+.55*texture2D(tNoi,p*.17-vec2(t*.013,-t*.017)).g; }
void main(){ vec2 p=w.xz; float e=.10,c=s(p); vec3 N=normalize(vec3((c-s(p+vec2(e,0.)))*1.5,1.,(c-s(p+vec2(0.,e)))*1.5)); vec3 V=normalize(cameraPosition-w); float f=pow(1.-max(dot(N,V),0.),3.)*.8+.05; vec3 H=normalize(V+sun);
 float d=smoothstep(.02,.95,k),net=min(texture2D(tNoi,p*.115+N.xz*.05+t*vec2(.012,.007)).b,texture2D(tNoi,p*.092+.4-t*vec2(.009,.012)).b)*2.;
 vec3 col=mix(vec3(.10,.42,.40),deep,d)*(.10+.95*day); col+=vec3(.55,.85,.72)*net*(1.-d*.8)*.42*day; col*=.82+.36*smoothstep(.55,1.05,c);
 float cl=smoothstep(.48,.72,texture2D(tNoi,p*.016+N.xz*.06+t*.0022).r); col=mix(col,mix(sky,vec3(1.),cl*.6*day),clamp(f+cl*.10,0.,1.)); col+=sunC*(pow(max(dot(N,H),0.),260.)*.9+step(.93,texture2D(tNoi,floor(p*9.)/128.+floor(t*3.)*.137).a)*pow(max(dot(N,H),0.),24.)*.35);
 float wv=k+.035*sin(t*1.1+c*9.)-.03, fo=smoothstep(.075,.03,wv)*.85+smoothstep(.022,.0,abs(wv-.16-.03*c))*.45*smoothstep(.45,.75,texture2D(tNoi,p*.21+t*.01).g); col=mix(col,vec3(.95,1.,.98)*(.12+.85*day),fo*.75);
 float n=texture2D(tNoi,p*.06).r; vec3 I=vec3(.74,.84,.90)*(.10+.75*day)*(.86+.24*n+.16*smoothstep(.35,.6,texture2D(tNoi,p*.05).b)); col=mix(col,I,ice); gl_FragColor=vec4(col,mix(smoothstep(0.,.045,k)*mix(.62,.93,d)+fo*.2,.96,ice));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}` });
  for (const [cx, cz, rx, rz, y] of [[LAKE.x, LAKE.z, LAKE.rx * 1.12, LAKE.rz * 1.12, WATER.lake], [POND.x, POND.z, POND.r * 1.1, POND.r * 1.1, WATER.pond]]) { const S = 48, p = [], a = []; const at = (i, r) => { const q = i / S * 6.28318, x = cx + Math.cos(q) * rx * r, z = cz + Math.sin(q) * rz * r; return [x, y, z, Math.max(0, y - groundH(x, z))]; }; for (let r = 0; r < 8; r++) for (let i = 0; i < S; i++) for (const q of [at(i, r / 8), at(i + 1, (r + 1) / 8), at(i, (r + 1) / 8), at(i, r / 8), at(i + 1, r / 8), at(i + 1, (r + 1) / 8)]) { p.push(q[0], q[1], q[2]); a.push(q[3]); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.setAttribute('a', new THREE.Float32BufferAttribute(a, 1)); const q = new THREE.Mesh(o, m); q.renderOrder = 1001; g.add(q); }
  return { group: g, u };
}

// ---------- the forest
const V = [], SPEC = [{ bark: L.BARK, cone: true, R: .036, taper: .80, flare: .42, H: [7, 16] }, { bark: L.BIRCH, R: .025, taper: .72, flare: .22, H: [6.2, 12] }, { bark: L.OBARK, R: .038, taper: .70, flare: .50, H: [7, 12] }, { bark: L.LBARK, cone: true, R: .031, taper: .80, flare: .34, H: [8, 15] }];
const radius = (sp, H, y) => { const s = SPEC[sp], R = s.R * H; return Math.max(.02, R * (1 - s.taper * Math.min(1, y / H)) + R * s.flare * Math.exp(-Math.max(0, y) / .32)); };
const tiers = sp => sp === 2 ? [[3.9, 1.5], [5.0, 2.05], [6.1, 2.25], [7.2, 1.95], [8.3, 1.35]].map(([y, r]) => ({ y, r, h: r })) : sp === 3 ? [...Array(8)].map((_, i) => ({ y: 2.9 + i * .84, r: 1.6 - i * .165, h: 1.5 })) : sp === 0 ? [...Array(8)].map((_, i) => ({ y: 3.05 + i * .82, r: 1.95 - i * .205, h: 1.85 })) : [[3.9, 1.05], [4.9, 1.45], [5.9, 1.6], [6.9, 1.5], [7.9, 1.25], [8.9, .95]].map(([y, r]) => ({ y, r, h: r }));
export class Trees {
  constructor(mat, depth) {
    this.group = new THREE.Group(); this.list = []; this.cells = new Map(); const R = rng(404), key = (x, z) => Math.floor(x / 5) + ',' + Math.floor(z / 5), near = (x, z, d) => { for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const t of this.cells.get(key(x + a * 5, z + b * 5)) || []) if (Math.hypot(t.x - x, t.z - z) < d) return true; return false; };
    const add = (x, z, sp, H) => { const t = { x, z, sp, H, r: radius(sp, H, .5), yaw: R() * 6.283, w: .8 + .4 * R() }; this.list.push(t); const k = key(x, z); this.cells.set(k, [...(this.cells.get(k) || []), t]); }; this.key = key;
    for (const [x, z, sp, H] of [[-4.6, -22.3, 2, 9], [-14.9, -22.6, 1, 8.5], [-44.6, -13, 2, 10], [17.5, -13.5, 1, 9], [30.5, -17, 2, 9.5], [42, -17.5, 1, 9], [64, 4, 2, 9.5], [52.5, -13.5, 0, 9]]) add(x, z, sp, H);
    for (let i = 0; i < 40000 && this.list.length < 1150; i++) { const x = (R() - .5) * 2 * (EDGE + 8), z = (R() - .5) * 2 * (EDGE + 8), r = Math.hypot(x, z); if (r > EDGE + 8 || open(x, z, 1.5) || fbm(x / 20, 5, z / 20, 2) < -.30 || near(x, z, 2.7 + 1.6 * R())) continue; const q = fbm(x / 24 + 50, 5, z / 24, 2), u = R(), sp = q > .10 ? (u < .6 ? 1 : 2) : u < .62 ? 0 : u < .8 ? 3 : 2, [a, b] = SPEC[sp].H; add(x, z, sp, a + (b - a) * (.25 + .75 * R())); }
    const buf = G => buildGeo(G.p, G.n, G.u, G.d); SPEC.forEach((S, sp) => { const l = tiers(sp), make = d => { const T = trunk(sp, S, radius, d, 60 + sp * 10); l.forEach((_, i) => T.take(tier(sp, S, radius, l, i, d, 60 + sp * 10))); return buf(T); }; V[sp] = { lod: [make(1), make(2), make(3)], shade: buf(shade(sp, S, radius, 60 + sp * 10)) }; });
    this.squares = []; const P = V3(), Q = new THREE.Quaternion(), S = V3(), M = new THREE.Matrix4();
    for (const s of squares(this.list, 24)) { const x = s.reduce((a, t) => a + t.x, 0) / s.length, z = s.reduce((a, t) => a + t.z, 0) / s.length, all = []; SPEC.forEach((_, sp) => { const l = s.filter(t => t.sp === sp); if (!l.length) return; const m = new THREE.InstancedMesh(V[sp].lod[2], mat, l.length); l.forEach((t, i) => { P.set(t.x, groundH(t.x, t.z) - .08, t.z); Q.setFromAxisAngle(Y, t.yaw); const k = t.H / 10; S.set(k * t.w, k, k * t.w); m.setMatrixAt(i, M.compose(P, Q, S)); }); m.customDepthMaterial = depth; m.castShadow = m.receiveShadow = true; m.sp = sp; m.computeBoundingSphere(); this.group.add(m); all.push(m); }); this.squares.push({ x, z, all, d: 2 }); }
  }
  // fuller trees close by, simple ones further away
  detail(P, q, near) { for (const s of this.squares) { const d = Math.hypot(s.x - P.x, s.z - P.z), l = d < [0, 26, 34][q] * near ? 0 : d < [24, 44, 60][q] * near ? 1 : 2; if (l !== s.d) { s.d = l; for (const m of s.all) m.geometry = V[m.sp].lod[l]; } s.cast = d < 48; for (const m of s.all) m.castShadow = s.cast; } }
  shade(on) { for (const s of this.squares) if (s.cast) for (const m of s.all) m.geometry = on ? V[m.sp].shade : V[m.sp].lod[s.d]; }
  push(p, rad) { const [a, b] = [Math.floor(p.x / 5), Math.floor(p.z / 5)]; for (let i = -1; i < 2; i++) for (let k = -1; k < 2; k++) for (const t of this.cells.get((a + i) + ',' + (b + k)) || []) { const dx = p.x - t.x, dz = p.z - t.z, d = Math.hypot(dx, dz) || .01, r = t.r + rad; if (d < r) { p.x += dx / d * (r - d); p.z += dz / d * (r - d); } } }
}

function tuft(lay, seed) { const G = new Geo(), R = rng(seed); for (let i = 0; i < 7; i++) { const a = R() * 6.283, h = .5 + R() * .6, b = .12 + R() * .35, x = (R() - .5) * .3, z = (R() - .5) * .3; G.strip([V3(x, -.05, z), V3(x + Math.cos(a) * b * .35, h * .6, z + Math.sin(a) * b * .35), V3(x + Math.cos(a) * b, h, z + Math.sin(a) * b)], .022 + R() * .016, lay, V3(-Math.sin(a), 0, Math.cos(a)), .85 + R() * .5); } for (let i = 0; i < G.n.length; i += 3) { G.n[i] *= .3; G.n[i + 1] = .95; G.n[i + 2] *= .3; } return G.build(); }
export function buildPlants(mat, matGrass, leafy, trees) {
  const g = new THREE.Group(), R = rng(77), P = V3(), Q = new THREE.Quaternion(), S = V3(), M = new THREE.Matrix4(), bare = (x, z) => groundLayer(x, z) !== L.GRASS || inField(x, z, .3) || inHut(x, z, .6) || inBarn(x, z, .6) || inCoop(x, z, .6) || onRoad(x, z, .4) || shore(x, z) < .6;
  const put = (geo, m_, max, gen, shadow) => { const all = []; for (let t = 0; t < max * 14 && all.length < max; t++) { const q = gen(); if (!q) continue; P.set(q.x, groundH(q.x, q.z) - (q.d || .02), q.z); Q.setFromAxisAngle(Y, R() * 6.283); S.set(q.s * (.85 + R() * .3), q.s, q.s * (.85 + R() * .3)); all.push({ x: q.x, z: q.z, m: M.compose(P, Q, S).clone() }); }
    return squares(all, 30).map(l => { const m = new THREE.InstancedMesh(geo, m_, l.length); l.forEach((q, i) => m.setMatrixAt(i, q.m)); m.userData.full = l.length; m.castShadow = !!shadow; m.receiveShadow = true; m.computeBoundingSphere(); g.add(m); return m; }); };
  const rock = new Geo(); rock.add(new THREE.DodecahedronGeometry(1, 0), M4(0, .2, 0, 0, 0, 0, 1, .7, .85), L.ROCK, .5, { R, jit: .35, vary: .25 });
  put(rock.build(), mat, 80, () => { const x = (R() - .5) * 180, z = (R() - .5) * 180; return open(x, z, 0) && !(shore(x, z) > .1 && shore(x, z) < 1.5) || shore(x, z) < 0 ? null : { x, z, s: .15 + R() ** 3 * .8, d: .1 }; }, true);
  put(tuft(L.PINE, 9), matGrass, 130, () => { const a = R() * 6.283, x = LAKE.x + Math.cos(a) * LAKE.rx * 1.02, z = LAKE.z + Math.sin(a) * LAKE.rz * 1.02, d = shore(x, z); return d < -.5 || d > .7 || Math.sin(a * 3) < 0 ? null : { x, z, s: .9 + R() * .5 }; }); 
  { const G = backdrop(); put(buildGeo(G.p, G.n, G.u, G.d), leafy, 1300, () => { const a = R() * 6.283, r = EDGE + 8 + 85 * R(), x = Math.cos(a) * r, z = Math.sin(a) * r; return fbm(x / 30, 5, z / 30, 2) < -.16 ? null : { x, z, s: 9 + R() * 6, d: .3 }; }); }
  return { group: g };
}

// rain and snow around the camera
export class Sky2 {
  constructor() {
    const n = 900, p = new Float32Array(n * 12), a = new Float32Array(n * 8), ix = []; for (let i = 0; i < n; i++) { const q = [Math.random() * 30, Math.random() * 18, Math.random() * 30]; for (let k = 0; k < 4; k++) { p.set(q, i * 12 + k * 3); a.set([k >> 1, k & 1 ? 1 : -1], i * 8 + k * 2); } const o = i * 4; ix.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('a', new THREE.BufferAttribute(a, 2)); g.setIndex(ix);
    const wrap = 'vec3 w=vec3(mod(position.x-c.x,30.)-15.,mod(position.y-t*v-c.y,18.)-7.,mod(position.z-c.z,30.)-15.);'; this.u = { t: { value: 0 }, c: { value: V3(0, 0, 0) }, v: { value: 15 }, col: { value: new THREE.Color(0xaec4d8) } };
    this.rain = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.u, vertexShader: `attribute vec2 a; uniform vec3 c; uniform float t,v; varying float o; void main(){ ${wrap} w.y+=a.x*.55; w.x+=a.x*.05; o=a.x; vec4 p=viewMatrix*vec4(w+c,1.); p.x+=a.y*.0011*-p.z; gl_Position=projectionMatrix*p; }`, fragmentShader: 'uniform vec3 col; varying float o; void main(){ gl_FragColor=vec4(col*1.3,.6*o); }' }));
    const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.BufferAttribute(p.filter((_, i) => i % 12 < 3), 3)); this.us = { ...this.u, v: { value: 1.5 } };
    this.snow = new THREE.Points(s, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.us, vertexShader: `uniform vec3 c; uniform float t,v; void main(){ ${wrap} w.x+=sin(t*.9+position.y*3.)*.5; vec4 p=viewMatrix*vec4(w+c,1.); gl_Position=projectionMatrix*p; gl_PointSize=min(9.,46./-p.z)*1.6; }`, fragmentShader: 'uniform vec3 col; void main(){ float d=length(gl_PointCoord-.5); if(d>.5) discard; gl_FragColor=vec4(vec3(.55)+col*.5,.85*smoothstep(.5,.2,d)); }' }));
    this.group = new THREE.Group(); for (const o of [this.rain, this.snow]) { o.frustumCulled = false; o.visible = false; o.renderOrder = 1002; this.group.add(o); }
  }
  update(dt, at, kind, light) { this.u.t.value = (this.u.t.value + dt) % 3600; this.u.c.value.copy(at); this.u.col.value.setRGB(.55, .66, .78).multiplyScalar(.15 + .85 * light); this.rain.visible = kind === 'rain' || kind === 'storm'; this.snow.visible = kind === 'snow'; }
}
