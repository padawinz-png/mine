// The woman who works at the sawmill. The model, its skeleton and its pictures come from tools/npc.
// She can walk, run, turn, wave, look at the player and blink. In the game she stays at SPOT_HER; the debug menu can send her about.
// Her own space: y up, she faces +z, her right side is -x. Every bone has no rotation when she stands as she was modelled.
import * as THREE from 'three';
import { groundH, EDGE } from './world.js';
import { shared, arrayTexture } from './material.js';
import { ss } from './noise.js';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, norm = a => Math.atan2(Math.sin(a), Math.cos(a)), near = (v, to, step) => v + cl(to - v, -step, step);
const X = V3(1, 0, 0), Y = V3(0, 1, 0), Z = V3(0, 0, 1), rot = (ax, a) => new THREE.Quaternion().setFromAxisAngle(ax, a), euler = (x, y, z, o = 'YXZ') => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, o));
export const HOME = { x: 2.6, z: 1.9, h: Math.atan2(-2.0, 3.3) }, WALK = 1.25, RUN = 3.3;
const OUT = 44 * PI / 180, BEND = 10 * PI / 180, SHUT = [.3164, .7070];      // how the arms were modelled; the strip of the face that has a picture with closed eyes

function material() {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, vertexColors: true, side: THREE.DoubleSide, envMapIntensity: .5 }), u = m.userData = { tCloth: { value: null }, tClothN: { value: null }, tFace: { value: null }, tShut: { value: null }, uBlink: { value: 0 } };
  const swap = (s, a, b) => { if (!s.includes(a)) throw new Error('shader: ' + a); return s.replace(a, b); };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u, { uFull: shared.uFull, uCave: shared.uCave, uDay: shared.uDay });
    s.vertexShader = swap(swap(s.vertexShader, '#include <common>', '#include <common>\nattribute vec2 auv; attribute vec3 adat; varying vec2 vAuv; varying vec3 vDat;'), '#include <begin_vertex>', '#include <begin_vertex>\nvAuv=auv; vDat=adat;');
    s.fragmentShader = [['#include <common>', '#include <common>\nprecision highp sampler2DArray; uniform sampler2DArray tCloth,tClothN; uniform sampler2D tFace,tShut; uniform float uBlink,uFull,uCave,uDay; varying vec2 vAuv; varying vec3 vDat;'],
      ['#include <map_fragment>', `float lay=floor(vDat.x+.5); vec3 tA=texture(tCloth,vec3(vAuv,min(lay,6.))).rgb,tF=texture(tFace,vAuv).rgb; float sy=(vAuv.y-${SHUT[0].toFixed(4)})/${(SHUT[1] - SHUT[0]).toFixed(4)}; vec3 tS=texture(tShut,vec2(vAuv.x,clamp(sy,.01,.99))).rgb;
 if(lay>6.5) tA=(uBlink>.5&&sy>.02&&sy<.98)?tS:tF; diffuseColor.rgb*=tA;`],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor=vDat.z;'],
      ['#include <normal_fragment_maps>', `{ vec3 mN=texture(tClothN,vec3(vAuv,min(lay,6.))).xyz*2.-1.; if(lay>5.5) mN=vec3(0.,0.,1.); vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition); vec2 s0=dFdx(vAuv),s1=dFdy(vAuv);
 vec3 q1p=cross(q1,normal),q0p=cross(normal,q0); vec3 T=q1p*s0.x+q0p*s1.x,B=q1p*s0.y+q0p*s1.y; float dt=max(dot(T,T),dot(B,B)); float sc=dt==0.?0.:inversesqrt(dt); normal=normalize(T*sc*mN.x+B*sc*mN.y+normal*max(.2,mN.z)); }`],
      ['#include <aomap_fragment>', `float occ=mix(uCave+(1.-uCave)*vDat.y*vDat.y*(1.6-.6*vDat.y),1.,uFull); reflectedLight.indirectDiffuse*=occ; reflectedLight.indirectSpecular*=occ; reflectedLight.indirectDiffuse+=uDay*diffuseColor.rgb*.11+uFull*diffuseColor.rgb*.35;`]].reduce((t, [a, b]) => swap(t, a, b), s.fragmentShader);
  };
  m.customProgramCacheKey = () => 'npc'; return m;
}
const picture = (src, r) => new Promise((ok, no) => new THREE.TextureLoader().load(src, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(4, r.capabilities.getMaxAnisotropy()); ok(t); }, undefined, () => no(new Error('Could not load ' + src))));

// arms. An arm that hangs straight down with the palm towards the body has all angles 0.
const REST = { fwd: 0, out: .25, bend: .28, tw: 0, pron: .15, flex: 0, curl: .38 };          // forward, sideways, elbow, turned round itself, wrist turned, wrist bent, fingers
const HIP = { fwd: -.42, out: .80, bend: 1.66, tw: -1.0, pron: .75, flex: -.25, curl: .30 }, WAVE = { fwd: .20, out: 1.12, bend: 2.02, tw: 1.42, pron: .10, flex: 0, curl: .06 };
const mixArm = (a, b, t) => { const o = {}; for (const k in a) o[k] = lerp(a[k], b[k], t); return o; };

export class Npc {
  // world: solids, forest, dirty()
  constructor(world) {
    Object.assign(this, { world, x: HOME.x, z: HOME.z, h: HOME.h, v: 0, om: 0, phase: 0, t: 0, m: 0, path: [], follow: false, wave: 0, waveT: 0, greeted: false, look: [0, 0], hip: 0, blink: 2, away: 0, stuck: 0, slow: 0, sway: [0, 0], shown: true, group: new THREE.Group() });
    const info = window.ASSETS.npcInfo, s = atob(window.ASSETS.npc), D = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) D[i] = s.charCodeAt(i); const V = new DataView(D.buffer);
    const geo = ([at, n, ai, ni]) => {
      const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), no = new Float32Array(n * 3), u = new Float32Array(n * 2), c = new Float32Array(n * 3), d = new Float32Array(n * 3), b = new Uint8Array(n * 4), w = new Uint8Array(n * 4);
      for (let i = 0; i < n; i++) { const o = at + i * 28, l = D[o + 13]; for (let k = 0; k < 3; k++) { p[i * 3 + k] = V.getInt16(o + k * 2, true) / 16000; no[i * 3 + k] = V.getInt8(o + 10 + k) / 127; c[i * 3 + k] = (D[o + 14 + k] / 255) ** 2; } for (let k = 0; k < 2; k++) u[i * 2 + k] = V.getInt16(o + 6 + k * 2, true) / (l === 7 ? 16000 : 2048); d.set([l, D[o + 17] / 255, D[o + 18] / 255], i * 3); for (let k = 0; k < 4; k++) { b[i * 4 + k] = D[o + 19 + k]; w[i * 4 + k] = D[o + 23 + k]; } }
      for (const [k, a, q, nrm] of [['position', p, 3], ['normal', no, 3], ['auv', u, 2], ['color', c, 3], ['adat', d, 3], ['skinIndex', b, 4], ['skinWeight', w, 4, true]]) g.setAttribute(k, new THREE.BufferAttribute(a, q, !!nrm)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(D.buffer.slice(ai, ai + ni * 2)), 1)); return g;
    };
    this.near = geo(info.near); this.far = geo(info.far); this.mat = material(); this.at = {}; const list = [], B = this.B = {};
    for (const [name, up, x, y, z] of info.bones) { const b = B[name] = new THREE.Bone(), p = this.at[name] = V3(x, y, z); b.position.copy(p); if (up >= 0) { b.position.sub(this.at[info.bones[up][0]]); list[up].add(b); } list.push(b); }
    const m = this.mesh = new THREE.SkinnedMesh(this.near, this.mat); m.castShadow = m.receiveShadow = true; m.boundingSphere = new THREE.Sphere(V3(0, .9, 0), 1.3); this.group.add(B.hips, m); this.group.updateMatrixWorld(true); m.bind(new THREE.Skeleton(list));
    // legs: lengths, and how each bone points in the model
    const A = this.at; this.legs = ['R', 'L'].map((n, i) => { const h = A['leg' + n], k = A['shin' + n], a = A['foot' + n], u = k.clone().sub(h), l = a.clone().sub(k); return { n, s: i * 2 - 1, l1: u.length(), l2: l.length(), q1: basis(u.normalize(), X).invert(), q2: basis(l.normalize(), X).invert(), a }; });
    this.arms = ['R', 'L'].map((n, i) => { const s = i * 2 - 1, up = rot(Z, s * OUT), fo = up.clone().multiply(rot(X, -BEND)); return { n, s, up: up.clone().invert(), fo: fo.clone().invert(), curl: Z.clone().applyQuaternion(fo) }; });
    this.pose(0); this.put();
  }
  async load(r) { const A = window.ASSETS, u = this.mat.userData; [u.tCloth.value, u.tClothN.value, u.tFace.value, u.tShut.value] = await Promise.all([arrayTexture(r, A.npcCloth, THREE.SRGBColorSpace), arrayTexture(r, A.npcNormal, THREE.NoColorSpace), picture(A.npcFace, r), picture(A.npcShut, r)]); }
  shade(on) { this.mesh.geometry = on || this.isFar ? this.far : this.near; }
  put() { this.group.position.set(this.x, groundH(this.x, this.z), this.z); this.group.rotation.y = this.h; }
  show(v) { this.shown = this.group.visible = v; this.world.dirty(); }

  // ---- what she can be told to do
  hello() { this.waveT = 2.6; }
  goTo(points, run = false) { this.path = points.map(p => ({ x: p.x, z: p.z })); this.run = run; this.follow = false; this.stuck = 0; }
  stay() { this.path = []; this.follow = false; }
  home() { this.goTo([HOME]); this.end = HOME.h; }

  update(dt, P) {
    if (!this.shown) return; this.t += dt; const dx = P.x - this.x, dz = P.z - this.z, dist = Math.hypot(dx, dz), far = dist > (this.isFar ? 11 : 12.5); if (far !== this.isFar) { this.isFar = far; this.shade(false); }
    // where to go
    if (this.follow) { if (dist > 2.6 || this.path.length && dist > 1.7) { this.path = [{ x: P.x, z: P.z }]; this.run = dist > 6; } else this.path = []; }
    const g = this.path[0]; let want = 0, face = null;
    if (g) {
      const ex = g.x - this.x, ez = g.z - this.z, e = Math.hypot(ex, ez), last = this.path.length === 1; face = Math.atan2(ex, ez); const off = Math.abs(norm(face - this.h)); want = (this.run ? RUN : WALK) * (off > 1.2 ? 0 : 1 - .5 * off / 1.2); if (last) want = Math.min(want, .25 + e * 1.8);
      if (e < (last ? .12 : .5)) { this.path.shift(); this.stuck = 0; if (!this.path.length && this.end !== undefined) { this.goal = this.end; this.end = undefined; } }
    } else if (dist < 7 && P.y < this.group.position.y + 2) { this.away = 0; this.goal = undefined; const f = Math.atan2(dx, dz), off = Math.abs(norm(f - this.h)); if (off > .95) this.turning = true; if (off < .12) this.turning = false; if (this.turning) face = f; }
    else { this.turning = false; if ((this.away += dt) > 6 && Math.hypot(this.x - HOME.x, this.z - HOME.z) < .3) this.goal = HOME.h; }
    if (!g && this.goal !== undefined) { face = this.goal; if (Math.abs(norm(face - this.h)) < .03) this.goal = undefined; }
    const turn = face === null ? 0 : cl(norm(face - this.h) * 4, -2.6, 2.6) * (g ? 1.3 : 1); this.om = near(this.om, turn, dt * 14); this.h = norm(this.h + this.om * dt); this.v = near(this.v, want, dt * (want > this.v ? 3.2 : 5));
    if (this.v > .01) { const x = this.x, z = this.z; this.x += Math.sin(this.h) * this.v * dt; this.z += Math.cos(this.h) * this.v * dt; this.bump(); const r = Math.hypot(this.x, this.z); if (r > EDGE) { this.x *= EDGE / r; this.z *= EDGE / r; }
      if (Math.hypot(this.x - x, this.z - z) < this.v * dt * .3) this.stuck += dt; else this.stuck = Math.max(0, this.stuck - dt * .5); if (this.stuck > 1.5) { this.stuck = 0; this.path.shift(); } }
    // she waves when the player comes near for the first time
    if (dist > 15) this.greeted = false; else if (dist < 6 && !this.greeted && !this.path.length) { this.greeted = true; this.hello(); }
    this.waveT = Math.max(0, this.waveT - dt); this.wave = near(this.wave, this.waveT > 0 ? 1 : 0, dt * 2.6);
    const see = dist < 9 && !(this.run && this.v > 1), a = see ? norm(Math.atan2(dx, dz) - this.h) : 0, seen = Math.abs(a) < 1.9, ya = see && seen ? cl(a, -1.05, 1.05) : .10 * Math.sin(this.t * .37) + .08 * Math.sin(this.t * .23), pi = see && seen ? cl(-Math.atan2(P.y + (P.eye || 1.55) - this.group.position.y - 1.46, Math.max(.6, dist)), -.40, .45) : .03 * Math.sin(this.t * .31), k = Math.min(1, dt * 5); this.look[0] += (ya - this.look[0]) * k; this.look[1] += (pi - this.look[1]) * k;
    if ((this.blink -= dt) < -.13) this.blink = 1.6 + Math.random() * 3.6; this.mat.userData.uBlink.value = this.blink < 0 ? 1 : 0;
    const busy = this.v > .02 || Math.abs(this.om) > .05 || this.wave > 0; if (busy && dist < 26 && (this.slow -= dt) < 0) { this.slow = .12; this.world.dirty(); }
    this.put(); if (dist < 45) this.pose(dt);
  }
  bump() {
    this.world.forest.push(this.probe = Object.assign(this.probe || {}, { x: this.x, y: this.group.position.y, z: this.z })); this.x = this.probe.x; this.z = this.probe.z; const y = this.group.position.y, R = .24;
    for (const b of this.world.solids) { if (y + .3 > b.max[1] || y + 1.6 < b.min[1]) continue; const cx = cl(this.x, b.min[0], b.max[0]), cz = cl(this.z, b.min[2], b.max[2]), dx = this.x - cx, dz = this.z - cz, d = Math.hypot(dx, dz); if (d < R && d > 1e-4) { this.x += dx / d * (R - d); this.z += dz / d * (R - d); } }
  }
  push(P, rad) { if (!this.shown || P.y > this.group.position.y + 1.6) return; const dx = P.x - this.x, dz = P.z - this.z, d = Math.hypot(dx, dz) || .01, r = rad + .22; if (d < r) { P.x += dx / d * (r - d); P.z += dz / d * (r - d); } }

  // ---- the whole body for this moment
  pose(dt) {
    const B = this.B, t = this.t, v = this.v; this.m = near(this.m, Math.max(cl(v / 1.0), cl(Math.abs(this.om) * .35, 0, .6)), dt * 5); const m = this.m, r = ss(1.7, 2.8, v), T = lerp(lerp(1.20, .98, cl(v / WALK)), .64, r), duty = lerp(.62, .36, r), S = v * T * duty; this.phase = (this.phase + dt / T * (m > .02 ? 1 : 0)) % 1; if (m <= .02) this.phase = 0;
    const f = this.phase, wave2 = Math.cos(4 * PI * (f - duty / 2)), wave1 = Math.cos(2 * PI * (f - duty / 2)), swing = Math.cos(2 * PI * f), idle = 1 - m, breathe = Math.sin(t * 1.7), lean = Math.sin(t * .42) * idle;
    // hips and back
    const hp = V3(-.022 * m * (1 - r) * wave1 + .014 * lean, this.at.hips.y - .012 * idle - .026 * m + .008 * r + (.013 * m * (1 - r) - .022 * r) * wave2, .02 * r), hq = euler(.03 * m + .10 * r, .11 * m * swing, (.035 * m * wave1 - .02 * lean)); B.hips.position.copy(hp); B.hips.quaternion.copy(hq);
    B.spine.quaternion.copy(euler(.02 * m + .06 * r, -.10 * m * swing, -.02 * m * wave1 + .012 * lean)); B.chest.quaternion.copy(euler(.012 * breathe * idle + .05 * r - .02 * this.wave, -.12 * m * swing + this.look[0] * .12, .012 * lean + .03 * this.wave));
    const [ly, lp] = this.look; B.neck.quaternion.copy(euler(lp * .35 - .08 * r, ly * .36 + .04 * m * swing, 0)); B.head.quaternion.copy(euler(lp * .65 - .05 * r - .012 * breathe * idle, ly * .52 + .05 * m * swing, .07 * this.wave + .02 * lean));
    // legs: where each foot should be, then hip and knee to match
    const lift = lerp(.065 * m, .17, r), heel = lerp(.62 * cl(v / .8), 1.05, r), toe = lerp(.30 * cl(v / .8), .08, r);
    for (const L of this.legs) {
      const p = (f + (L.s > 0 ? .5 : 0)) % 1; let z, y = 0, a, plant = 1; if (p < duty) { const u = p / duty; z = S * (.5 - u); a = heel * ss(.60, 1, u) - toe * (1 - ss(0, .20, u)); } else { const u = (p - duty) / (1 - duty); z = S * (ss(0, 1, u) * .92 + u * .08 - .5); y = lift * Math.sin(PI * u) ** 1.2; a = lerp(heel, -toe, ss(0, .75, u)); plant = 0; }
      const bz = a > 0 ? .080 : -.055, by = -.085, c = Math.cos(a), s = Math.sin(a), foot = V3(lerp(L.a.x, L.s * .078, m * .8), L.a.y + y + by - (by * c - bz * s), L.a.z + z * 1 + bz - (by * s + bz * c)), H = this.at['leg' + L.n].clone().sub(this.at.hips).applyQuaternion(hq).add(hp);
      const d = foot.clone().sub(H), D = Math.min(d.length(), (L.l1 + L.l2) * .9985); d.normalize(); const side = X.clone().addScaledVector(d, -d.x).normalize(), fw = d.clone().cross(side), al = (L.l1 ** 2 - L.l2 ** 2 + D * D) / (2 * D), up = Math.sqrt(Math.max(0, L.l1 ** 2 - al * al)), K = d.clone().multiplyScalar(al).addScaledVector(fw, up), Q1 = basis(K.clone().normalize(), side).multiply(L.q1), Q2 = basis(d.clone().multiplyScalar(D).sub(K).normalize(), side).multiply(L.q2), Q3 = rot(X, a);
      B['leg' + L.n].quaternion.copy(hq).invert().multiply(Q1); B['shin' + L.n].quaternion.copy(Q1).invert().multiply(Q2); B['foot' + L.n].quaternion.copy(Q2).invert().multiply(Q3); B['toe' + L.n].quaternion.setFromAxisAngle(X, plant ? -Math.max(0, a) * .85 : -Math.max(0, a) * .4);
    }
    // arms: hanging or swinging, a hand on the hip now and then, and the right hand waving
    const sit = idle > .95 && this.wave === 0 && Math.sin(t * .19 + 1) > .1 || this.wave > 0 && idle > .9; this.hip = near(this.hip, sit ? 1 : 0, dt * 1.3);
    for (const A of this.arms) {
      const R = A.s < 0, sw = swing * (R ? -1 : 1); let a = { ...REST, fwd: .04 * idle + sw * lerp(.42 * cl(v / WALK), .62, r) - .06 * r, bend: REST.bend + m * .10 + 1.12 * r + sw * .14 * m, out: REST.out - .05 * m, curl: lerp(REST.curl, 1.25, r), pron: REST.pron * (1 - r), tw: .22 * r };
      if (!R && this.hip > 0) a = mixArm(a, HIP, ss(0, 1, this.hip) * (1 - m)); if (R && this.wave > 0) { a = mixArm(a, WAVE, ss(0, 1, this.wave)); a.bend += .30 * Math.sin(t * 9) * this.wave; a.flex += .18 * Math.sin(t * 9 - .8) * this.wave; }
      const s = A.s, E = rot(Z, s * a.out).multiply(rot(X, -a.fwd)).multiply(rot(Y, s * a.tw)), F = E.clone().multiply(rot(X, -a.bend)), H = F.clone().multiply(rot(Y, s * a.pron)).multiply(rot(Z, -s * a.flex)), Q1 = E.clone().multiply(A.up), Q2 = F.multiply(A.fo), Q3 = H.multiply(A.fo);
      B['arm' + A.n].quaternion.copy(Q1); B['fore' + A.n].quaternion.copy(Q1).invert().multiply(Q2); B['hand' + A.n].quaternion.copy(Q2).invert().multiply(Q3); B['fingA' + A.n].quaternion.setFromAxisAngle(A.curl, -s * a.curl); B['fingB' + A.n].quaternion.setFromAxisAngle(A.curl, -s * a.curl * 1.2);
    }
    // the braids swing a little behind the body
    const b = this.sway, bx = (.10 * swing * m + .02 * breathe * idle), bz = -(.05 + .10 * wave2) * m * (.5 + r) - .06 * r; b[0] += (bx - b[0]) * Math.min(1, dt * 9); b[1] += (bz - b[1]) * Math.min(1, dt * 9); for (const n of 'RL') B['braid' + n].quaternion.copy(euler(b[1], 0, b[0]));
  }
}
// turns "down" into dir while x stays as close to side as it can
export function basis(dir, side) { const y = dir.clone().negate(), x = side.clone().addScaledVector(y, -side.dot(y)).normalize(), z = V3(0, 0, 0).crossVectors(x, y); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); }
