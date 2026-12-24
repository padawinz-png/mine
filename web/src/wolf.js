// The shadow wolf. At night it follows the player from tree to tree, comes closer while nobody looks, stares, and runs off when it is looked at for long.
// It never attacks. The model and its skeleton come from tools/wolf.
// Its own space: y up, it faces +z, its right side is -x. Every bone has no rotation when it stands as it was modelled.
import * as THREE from 'three';
import { groundH, EDGE } from './world.js';
import { basis } from './npc.js';
import { shared } from './material.js';
import { ss } from './noise.js';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, norm = a => Math.atan2(Math.sin(a), Math.cos(a)), near = (v, to, step) => v + cl(to - v, -step, step);
const X = V3(1, 0, 0), euler = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ')), rotX = a => new THREE.Quaternion().setFromAxisAngle(X, a), rnd = (a, b) => a + Math.random() * (b - a);
const CREEP = 1.1, TROT = 3.4, RUN = 7.5, NEAREST = 7.5, PUFFS = 90, LEGS = ['FR', 'FL', 'HR', 'HL'];
const inYard = (x, z) => x > -14 && x < 17 && z > -25 && z < 10;          // it keeps away from the lights of the sawmill and the hut

function furMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .62, metalness: 0, side: THREE.DoubleSide }), u = m.userData = { uRim: { value: .05 }, uFade: { value: 0 }, uEye: { value: 1 } };
  const swap = (s, [a, b]) => { if (!s.includes(a)) throw new Error('shader: ' + a); return s.replace(a, b); };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u, { uFull: shared.uFull });
    s.vertexShader = [['#include <common>', '#include <common>\nattribute vec3 kds; varying vec3 vK; varying vec3 vO;'], ['#include <begin_vertex>', '#include <begin_vertex>\nvK=kds; vO=position;']].reduce(swap, s.vertexShader);
    // vK: kind (0 skin, 1 fur, 2 claw, 3 tooth, 4 ear, 5 eye), how far along the blade of fur, shade of the blade
    s.fragmentShader = [['#include <common>', `#include <common>
varying vec3 vK; varying vec3 vO; uniform float uRim,uFade,uEye,uFull;
float h3(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }`],
    ['#include <map_fragment>', `float kn=floor(vK.x+.5),st=n3(vO*vec3(95.,95.,24.)+40.); if(uFade>0.&&n3(vO*9.+20.)<uFade*1.05) discard;
vec3 ca=mix(vec3(.006,.007,.010),vec3(.024,.027,.036),kn==1.?vK.z*.6+st*.4:st);
if(kn==1.){ ca=mix(ca*.8,vec3(.030,.034,.048),vK.y); if(vK.y>.35&&st<(vK.y-.35)*.75) discard; }
if(kn==2.) ca=vec3(.05,.052,.06); if(kn==3.) ca=vec3(.42,.40,.35); if(kn==4.) ca=vec3(.030,.034,.046); diffuseColor.rgb=ca;`],
    ['#include <normal_fragment_maps>', 'if(kn<1.5) normal=normalize(normal+vec3(st-.5,vK.z-.5,0.)*.8);'], ['#include <roughnessmap_fragment>', 'float roughnessFactor=kn==2.?.25:kn==3.?.35:.62;'],
    ['#include <emissivemap_fragment>', `float nv=abs(dot(normal,normalize(vViewPosition))); vec3 upv=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);
totalEmissiveRadiance+=vec3(.36,.52,1.)*uRim*pow(1.-nv,2.6)*(.35+.65*saturate(dot(normal,upv)+.4))*(kn==4.?2.2:kn<1.5?1.:.4)+uFull*ca*.5; if(kn==3.) totalEmissiveRadiance+=vec3(.030,.034,.045)*uRim*9.;
if(kn==5.) totalEmissiveRadiance=mix(vec3(.45,0.,0.),vec3(.72,.004,.004),nv)*uEye;`]].reduce(swap, s.fragmentShader);
  };
  m.customProgramCacheKey = () => 'wolf'; return m;
}
// a small cloud picture that repeats, for the smoke
function cloudTexture() {
  const S = 128, d = new Uint8Array(S * S * 4), oct = [4, 8, 16, 32].map(n => ({ n, g: Float32Array.from({ length: n * n }, Math.random) })), f = t => t * t * (3 - 2 * t);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let v = 0, a = .5; for (const { n, g } of oct) { const u = x / S * n, w = y / S * n, i = Math.floor(u), j = Math.floor(w), p = f(u - i), q = f(w - j), G = (i, j) => g[(j % n) * n + i % n]; v += a * lerp(lerp(G(i, j), G(i + 1, j), p), lerp(G(i, j + 1), G(i + 1, j + 1), p), q); a /= 2; } d.fill(v / .9375 * 255, (y * S + x) * 4, (y * S + x) * 4 + 4); }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
function buildSmoke() {
  const g = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1), A = n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }; g.index = pl.index; g.setAttribute('position', pl.attributes.position); const pp = A('pp'), pq = A('pq');
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { tC: { value: cloudTexture() }, uLit: { value: 0 } }, vertexShader: 'attribute vec4 pp,pq; varying vec2 v; varying vec4 w; void main(){ v=position.xy*2.; w=pq; vec4 c=viewMatrix*vec4(pp.xyz,1.); float a=pq.x; vec2 q=vec2(position.x*pq.y,position.y); c.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*q*pp.w; gl_Position=projectionMatrix*c; }',
    fragmentShader: 'uniform sampler2D tC; uniform float uLit; varying vec2 v; varying vec4 w; void main(){ float r=length(v); vec2 q=v*.17+vec2(w.w*.37,w.w*.71); float n=texture2D(tC,q+vec2(texture2D(tC,q*.6+w.w*.013).r*.35)).r; float a=smoothstep(1.,.15,r)*smoothstep(.34,.64,n)*w.z; gl_FragColor=vec4(mix(vec3(.0012,.0015,.003),vec3(.007,.010,.020),smoothstep(.55,.75,n))+vec3(.8,.9,1.15)*uLit*(.25+n*n*1.6),a); }' });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 1005; o.puffs = Array.from({ length: PUFFS }, () => ({ age: 9, life: 1, p: V3(0, 0, 0), v: V3(0, 0, 0) })); o.pp = pp; o.pq = pq; return o;
}
function glowPicture() { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), r = x.createRadialGradient(32, 32, 0, 32, 32, 32); for (const [k, v] of [[0, 'rgba(255,10,6,.45)'], [.12, 'rgba(255,22,12,.36)'], [.4, 'rgba(255,10,5,.08)'], [1, 'rgba(255,0,0,0)']]) r.addColorStop(k, v); x.fillStyle = r; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

export class Wolf {
  // world: solids, forest, howl(loudness, side), growl(loudness, side)
  constructor(world) {
    Object.assign(this, { world, x: 60, z: 40, h: 0, v: 0, t: 0, m: 0, phase: 0, state: 'gone', wait: 12, want: 16, fade: 1, low: 0, snarl: 0, look: [0, 0], eyed: 0, seen: false, scan: 0, stuck: 0, trees: [], blink: 3, slope: 0, force: false, wasNight: false, group: new THREE.Group() });
    const info = window.ASSETS.wolfInfo, s = atob(window.ASSETS.wolf), D = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) D[i] = s.charCodeAt(i); const V = new DataView(D.buffer);
    const geo = ([at, n, ai, ni]) => {
      const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), no = new Float32Array(n * 3), k = new Float32Array(n * 3), b = new Uint8Array(n * 4), w = new Uint8Array(n * 4);
      for (let i = 0; i < n; i++) { const o = at + i * 20; for (let j = 0; j < 3; j++) { p[i * 3 + j] = V.getInt16(o + j * 2, true) / 16000; no[i * 3 + j] = V.getInt8(o + 6 + j) / 127; } k.set([D[o + 9], D[o + 10] / 255, D[o + 11] / 255], i * 3); for (let j = 0; j < 4; j++) { b[i * 4 + j] = D[o + 12 + j]; w[i * 4 + j] = D[o + 16 + j]; } }
      for (const [name, a, q, nrm] of [['position', p, 3], ['normal', no, 3], ['kds', k, 3], ['skinIndex', b, 4], ['skinWeight', w, 4, true]]) g.setAttribute(name, new THREE.BufferAttribute(a, q, !!nrm)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(D.buffer.slice(ai, ai + ni * 2)), 1)); return g;
    };
    this.near = geo(info.near); this.far = geo(info.far); this.mat = furMaterial(); this.at = {}; const list = [], B = this.B = {};
    for (const [name, up, x, y, z] of info.bones) { const b = B[name] = new THREE.Bone(), p = this.at[name] = V3(x, y, z); b.position.copy(p); if (up >= 0) { b.position.sub(this.at[info.bones[up][0]]); list[up].add(b); } list.push(b); }
    const m = this.mesh = new THREE.SkinnedMesh(this.near, this.mat); m.receiveShadow = true; m.boundingSphere = new THREE.Sphere(V3(0, .9, -.1), 2.2); this.group.add(B.hips, m); this.group.updateMatrixWorld(true); m.bind(new THREE.Skeleton(list));
    const A = this.at; this.legs = LEGS.map((n, i) => { const p = 'abcd'.split('').map(k => A[n + k]), q = [0, 1, 2].map(j => p[j + 1].clone().sub(p[j])), l = q.map(d => d.length()); return { n, hind: i > 1, p, l, q: q.map(d => basis(d.normalize(), X).invert()), tilt: Math.atan2(q[2].z, -q[2].y) }; });
    const gm = new THREE.SpriteMaterial({ map: glowPicture(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }); this.glow = info.eyes.map(e => { const s = new THREE.Sprite(gm); s.renderOrder = 1006; s.at = V3(...e); return s; });
    this.smoke = buildSmoke(); this.root = new THREE.Group(); this.root.add(this.group, this.smoke, ...this.glow); this.root.visible = false; this.pose(0);
  }
  get here() { return this.state !== 'gone'; }

  // ---- where to go
  spot(P, d, pick) {          // a tree to stand behind, about d metres from the player
    let best = null, score = 1e9; const ahead = [-Math.sin(P.yaw), -Math.cos(P.yaw)];
    for (const t of this.world.forest.trees) {
      const dx = t.x - P.x, dz = t.z - P.z, r = Math.hypot(dx, dz); if (r < Math.max(NEAREST - .5, d - 3) || r > d + 26 || t.bodies) continue; const ux = dx / r, uz = dz / r, side = (t.x * 7.3 + t.z * 3.1) % 1 > .5 ? 1 : -1, back = t.R * .4 + .55, out = side * (t.R + .25), x = t.x + ux * back - uz * out, z = t.z + uz * back + ux * out;
      if (inYard(x, z) || Math.hypot(x, z) > EDGE - 4 || Math.hypot(x - this.x, z - this.z) < 1.5) continue;
      const front = ux * ahead[0] + uz * ahead[1], s = Math.abs(r - d) * 1.2 + (pick ? Math.max(0, front) * 14 : Math.hypot(x - this.x, z - this.z) * .45 + Math.max(0, front) * 2) + Math.random() * 6; if (s < score) { score = s; best = { x, z }; }
    }
    return best;
  }
  appear(x, z, P, state) { Object.assign(this, { x, z, h: Math.atan2(P.x - x, P.z - z), v: 0, state, eyed: 0, fade: 1, going: null, stuck: 0, stay: rnd(4, 8), scan: 0 }); this.root.visible = true; for (const p of this.smoke.puffs) p.age = 9; }
  // for the debug menu
  come(P) { const s = this.spot(P, 15, true); this.force = true; this.want = 13; if (s) this.appear(s.x, s.z, P, 'stalk'); }
  show(P) { const a = P.yaw + .12; this.force = true; this.appear(P.x - Math.sin(a) * 6, P.z - Math.cos(a) * 6, P, 'still'); }
  leave() { if (this.here) this.state = 'flee'; }

  update(dt, P, night, on, lamp) {
    this.t += dt; if (night && !this.wasNight) { this.wait = rnd(8, 20); this.first = true; } this.wasNight = night;
    if (!this.here) {
      if (!on || !night || (this.wait -= dt) > 0) return; const s = this.spot(P, rnd(26, 32), true); if (!s) { this.wait = 5; return; }
      this.force = false; this.want = 16; this.appear(s.x, s.z, P, 'stalk'); if (this.first || Math.random() < .35) this.sound('howl', P, 1); this.first = false;
    }
    const dx = P.x - this.x, dz = P.z - this.z, dist = Math.hypot(dx, dz), to = Math.atan2(dx, dz), wanted = on && night || this.force; let goal = 0, face = null, low = 0;
    if ((this.scan -= dt) < 0) {          // now and then: the trees around it, and whether the player sees it
      this.scan = .2; this.trees = this.world.forest.trees.filter(t => Math.abs(t.x - this.x) < 7 && Math.abs(t.z - this.z) < 7 && (!t.bodies || t.bodies.some(b => b.state === 'stand')));
      const a = Math.abs(norm(Math.atan2(-dx, -dz) - (P.yaw + PI))); this.seen = dist < 32 && a < .62 && !this.world.forest.trees.some(t => { if (t.bodies) return false; const ex = t.x - P.x, ez = t.z - P.z, k = -(ex * dx + ez * dz) / (dist * dist); return k > .03 && k < .97 && Math.abs(ex * dz - ez * dx) / dist < t.R - .12; });
    }
    if (this.fade > 0 && this.state !== 'fade') this.fade = Math.max(0, this.fade - dt * .9);
    if (this.state === 'fade') { this.fade += dt * 1.3; goal = this.v; face = this.h; if (this.fade >= 1) { this.fade = 1; this.state = 'gone'; this.force = false; this.wait = rnd(20, 45); this.ending = 2.5; } }
    else if (!wanted || dist > 75) this.state = 'fade';
    else if (this.state === 'still') { low = .75; if (dist > 25) this.state = 'stalk'; }
    else if (this.state === 'flee') { goal = RUN; if (!this.away || (this.turn = (this.turn || 0) - dt) < 0) { this.turn = .7; this.away = to + PI + rnd(-.35, .35); } face = this.away; low = .4; this.fled = (this.fled || 0) + dt; if (dist > 34 || this.fled > 5) { this.fled = 0; this.away = 0; this.state = 'fade'; } }
    else {
      this.eyed = Math.max(0, this.eyed + dt * (this.seen ? (lamp && dist < 18 ? 2.2 : dist < 14 ? 1 : .45) : -.35));
      if (dist < (this.seen ? 6 : 4) || this.eyed > 4) { this.state = 'flee'; this.eyed = this.fled = this.away = 0; this.going = null; if (dist < 16) this.sound('growl', P, 1); }
      else if (this.going) {
        const ex = this.going.x - this.x, ez = this.going.z - this.z, e = Math.hypot(ex, ez); face = Math.atan2(ex, ez); low = 1; goal = dist > this.want + 16 ? RUN * .8 : e > 9 && dist > 15 && !this.seen ? TROT : CREEP; if (e < 4) goal = Math.min(goal, .35 + e * .7); this.going.t = (this.going.t || 0) + dt; this.left = e;
        if (this.seen && dist < 20) { goal = 0; face = null; low = .8; if (this.eyed > 2.2) goal = CREEP, face = Math.atan2(ex, ez); }          // it freezes while it is looked at
        if (e < .45 || this.going.t > 25) { this.going = null; this.stay = rnd(4, 8); if (dist < 13 && Math.random() < .6) this.sound('growl', P, .7); }
      } else { this.stay -= dt; low = dist < 11 ? .7 : 0; if (this.stay < 0 && !this.seen || dist > this.want + 12) { this.want = Math.max(NEAREST, Math.min(this.want, dist) - rnd(2, 5)); this.going = this.spot(P, this.want, false); this.stay = 3; } }
    }
    // moving
    if (this.state === 'stalk' && face !== null && dist < NEAREST + 1 && Math.abs(norm(to - face)) < 1.3) face = to - (Math.sign(norm(to - face)) || 1) * 1.5;          // round the player, not past
    const left = this.going && this.state === 'stalk' ? this.left : 99; if (face !== null && goal > .1) for (const t of this.trees) { const ex = t.x - this.x, ez = t.z - this.z, s = Math.sin(this.h), c = Math.cos(this.h), f = ex * s + ez * c, l = ex * c - ez * s, w = t.R + .55; if (f > 0 && f < left - .3 && f < 1.5 + this.v * .5 && Math.abs(l) < w) face = this.h + norm(face - this.h) * .4 - Math.sign(l || 1) * .8 * (1 - f / 6); }
    if (face === null && Math.abs(norm(to - this.h)) > (this.turning ? .1 : .7)) { face = to; this.turning = true; } else if (face === null) this.turning = false;
    const off = face === null ? 0 : norm(face - this.h), rate = this.state === 'flee' ? 6 : goal > 4 ? 3.2 : goal > 0 ? 2.4 : 1.7; this.om = face === null ? 0 : cl(off * (rate > 4 ? 6 : 3), -rate, rate); this.h = norm(this.h + this.om * dt); goal *= Math.abs(off) > 1.2 ? .3 : Math.abs(off) > .5 && left < 5 ? .5 : 1; this.v = near(this.v, goal, dt * (this.state === 'flee' ? 14 : goal > this.v ? 6 : 5));
    if (this.v > .01) {
      const x = this.x, z = this.z; this.x += Math.sin(this.h) * this.v * dt; this.z += Math.cos(this.h) * this.v * dt; this.bump(); const r = Math.hypot(this.x, this.z); if (r > EDGE + 6) { this.x *= (EDGE + 6) / r; this.z *= (EDGE + 6) / r; }
      if (Math.hypot(this.x - x, this.z - z) < this.v * dt * .35) this.stuck += dt; else this.stuck = Math.max(0, this.stuck - dt); if (this.stuck > 1.2) { this.stuck = 0; this.going = null; this.stay = 1; if (this.state === 'flee') this.state = 'fade'; }
    }
    const y = groundH(this.x, this.z), s = Math.sin(this.h) * .7, c = Math.cos(this.h) * .7; this.slope = Math.atan2(groundH(this.x - s, this.z - c) - groundH(this.x + s, this.z + c), 1.4); this.group.position.set(this.x, y, this.z); this.group.rotation.set(this.slope, this.h, 0, 'YXZ');
    this.low = near(this.low, low, dt * 1.1); this.snarl = near(this.snarl, dist < 12 && this.state !== 'flee' ? 1 : .15, dt * 1.5); const k = Math.min(1, dt * 4), a = norm(to - this.h), stare = this.state !== 'flee' && this.state !== 'fade' && Math.abs(a) < 2.4; this.look[0] += ((stare ? cl(a, -1.25, 1.25) : 0) - this.look[0]) * k; this.look[1] += ((stare ? cl(Math.atan2(y + 1.25 - P.y - (P.eye || 1.55), Math.max(1.5, dist)), -.35, .35) : 0) - this.slope - this.look[1]) * k;
    if ((this.blink -= dt) < -.12) this.blink = rnd(3, 8); this.mat.userData.uFade.value = this.fade; this.mesh.geometry = dist > 13 ? this.far : this.near; this.pose(dt); this.breathe(dt);
  }
  // the parts that depend on where the picture is taken from. dark: 0 by day, 1 at night
  view(cam, dt, dark, lamp) {
    if (!this.here && this.ending > 0) { this.ending -= dt; this.breathe(dt); } this.root.visible = this.here || this.ending > 0; this.group.visible = this.here; if (!this.root.visible) return;
    const eye = this.blink < 0 ? .04 : 1, u = this.mat.userData, w = V3(0, 0, 0), d = V3(0, 0, 0), f = V3(0, 0, 0); u.uEye.value = eye; this.smoke.material.uniforms.uLit.value = dark * (.0035 + (lamp ? .022 * ss(16, 3, cam.position.distanceTo(this.group.position)) : 0)); u.uRim.value = .012 + .04 * dark; this.group.updateMatrixWorld(true); this.B.head.getWorldDirection(f);
    for (const s of this.glow) { w.copy(s.at).applyMatrix4(this.B.head.matrixWorld); d.copy(cam.position).sub(w); const D = d.length(); d.divideScalar(D); s.position.copy(w).addScaledVector(d, Math.min(.35, D * .3)); s.scale.setScalar(Math.max(.26, D * .021)); s.visible = this.here; s.material.opacity = .5 * eye * (1 - this.fade) * ss(-.1, .45, d.dot(f)) * (.35 + .65 * dark); }
  }
  sound(k, P, g) { const dx = this.x - P.x, dz = this.z - P.z, d = Math.hypot(dx, dz) || 1; this.world[k](g * (k === 'howl' ? .8 : cl(9 / d, 0, 1)), (dx * Math.cos(P.yaw) - dz * Math.sin(P.yaw)) / d); }
  bump() {
    for (let i = 0; i < 2; i++) for (const t of this.trees) { const dx = this.x - t.x, dz = this.z - t.z, d = Math.hypot(dx, dz) || .01, r = t.R + .42; if (d < r) { this.x = t.x + dx / d * r; this.z = t.z + dz / d * r; } }
    if (this.state === 'stalk' && inYard(this.x, this.z)) { const e = [this.x + 14, 17 - this.x, this.z + 25, 10 - this.z], k = e.indexOf(Math.min(...e)); if (k === 0) this.x = -14; else if (k === 1) this.x = 17; else if (k === 2) this.z = -25; else this.z = 10; }
    const y = groundH(this.x, this.z), R = .5; for (const b of this.world.solids) { if (y + .3 > b.max[1] || y + 1.4 < b.min[1]) continue; const cx = cl(this.x, b.min[0], b.max[0]), cz = cl(this.z, b.min[2], b.max[2]), dx = this.x - cx, dz = this.z - cz, d = Math.hypot(dx, dz); if (d < R && d > 1e-4) { this.x += dx / d * (R - d); this.z += dz / d * (R - d); } }
  }
  // smoke that rises from its back, tail and feet and stays behind when it moves
  breathe(dt) {
    const S = this.smoke, a = S.pp.array, b = S.pq.array; let fresh = this.here && this.fade < .98 ? (this.due = (this.due || 0) + dt * PUFFS / 2.3) : 0; if (fresh) this.group.updateMatrixWorld(true);
    S.puffs.forEach((p, i) => {
      p.age += dt;
      if (p.age > p.life && fresh >= 1) {
        fresh--; this.due--; const k = Math.random(), [n, x, y, z, s] = k < .55 ? [['hips', 'spine', 'chest', 'neck'][Math.floor(Math.random() * 4)], .22, .12, .3, .5] : k < .78 ? ['tail' + Math.floor(Math.random() * 4), .12, .05, .2, .38] : [LEGS[Math.floor(Math.random() * 4)] + 'd', .5, .05, .6, .5];
        p.p.setFromMatrixPosition(this.B[n].matrixWorld); p.p.x += rnd(-x, x); p.p.z += rnd(-z, z); p.p.y += rnd(0, y); p.low = k >= .78; p.v.set(rnd(-.06, .06) + Math.sin(this.h) * this.v * .6, p.low ? .03 : rnd(.18, .52), rnd(-.06, .06) + Math.cos(this.h) * this.v * .6); p.s = s * rnd(.8, 1.3); p.r = p.low ? PI / 2 + rnd(-.3, .3) : rnd(-.7, .7); p.life = rnd(1.5, 3); p.age = 0; p.seed = Math.random() * 40;
      }
      const u = p.age / p.life, o = i * 4; if (u >= 1) { b[o + 2] = 0; a[o + 3] = 0; return; }
      p.v.multiplyScalar(1 - dt * .5); p.p.addScaledVector(p.v, dt); a[o] = p.p.x; a[o + 1] = p.p.y; a[o + 2] = p.p.z; a[o + 3] = p.s * (1 + u * 1.4); b[o] = p.r; b[o + 1] = p.low ? .5 : .7; b[o + 2] = .85 * ss(0, .15, u) * (1 - u) ** .8; b[o + 3] = p.seed + this.t * .05;
    }); this.due = Math.min(this.due || 0, 6); S.pp.needsUpdate = S.pq.needsUpdate = true;
  }

  // ---- the whole body for this moment
  pose(dt) {
    const B = this.B, A = this.at, t = this.t, v = this.v; this.m = near(this.m, Math.max(cl(v / .7), cl(Math.abs(this.om || 0) * .4, 0, .5)), dt * 4); const m = this.m, r = ss(3, 6, v), tr = cl((v - 1) / 2.2), T = lerp(lerp(1.15, .62, tr), .44, r), duty = lerp(lerp(.68, .48, tr), .30, r), S = v * T * duty; this.phase = (this.phase + dt / T * (m > .02 ? 1 : 0)) % 1; if (m <= .02) this.phase = 0;
    const f = this.phase, w = 2 * PI, idle = 1 - m, low = this.low, air = Math.sin(t * 1.9), hop = Math.sin(w * (f - .12)) * r;
    const hp = V3(.012 * m * (1 - r) * Math.sin(w * f), A.hips.y - .05 * low - .045 * m + .012 * m * Math.cos(2 * w * f) * (1 - r) + .05 * hop, A.hips.z), hq = euler(.13 * hop + .02 * low, .05 * m * (1 - r) * Math.sin(w * f), .03 * m * (1 - r) * Math.sin(w * f)); B.hips.position.copy(hp); B.hips.quaternion.copy(hq);
    const sq = euler(-.16 * hop + .03 * low, -.05 * m * (1 - r) * Math.sin(w * f), 0), cq = euler(-.14 * hop + .008 * air * idle + .02 * low, -.05 * m * (1 - r) * Math.sin(w * f) + this.look[0] * .10, -.03 * m * (1 - r) * Math.sin(w * f)); B.spine.quaternion.copy(sq); B.chest.quaternion.copy(cq);
    const Qs = hq.clone().multiply(sq), Qc = Qs.clone().multiply(cq), at = (p, q, a, b) => p.clone().add(A[b].clone().sub(A[a]).applyQuaternion(q)), ps = at(hp, hq, 'hips', 'spine'), pc = at(ps, Qs, 'spine', 'chest');
    // neck and head: high when it stands and watches, low when it creeps
    const nod = lerp(-.68, .46, low) + .10 * r + .02 * Math.sin(t * .8) * idle + .03 * m * Math.cos(2 * w * f), bodyPitch = .13 * hop - .30 * hop + .07 * low, [ly, lp] = this.look; B.neck.quaternion.copy(euler(nod * .55, ly * .30, 0)); B.neck2.quaternion.copy(euler(nod * .45, ly * .28, 0)); B.head.quaternion.copy(euler(-nod - bodyPitch + lp - .06 + .10 * low, ly * .32, .05 * Math.sin(t * .37) * idle)); B.jaw.quaternion.copy(rotX(lerp(-.20, .03, this.snarl) + .02 * air));
    // legs: where each foot should be, then the joints to match
    for (const [i, L] of this.legs.entries()) {
      const shift = lerp([.75, .25, .5, 0][i], [.62, .5, .10, 0][i], r), p = (f + shift) % 1, base = L.tilt, back = .42 * m, ahead = .24 * m; let z, y = 0, b, a = 0;
      if (p < duty) { const u = p / duty; z = S * (.5 - u); b = base + lerp(ahead, -back, u); a = .5 * m * ss(.7, 1, u); } else { const u = (p - duty) / (1 - duty), q = Math.sin(PI * u); z = S * (ss(0, 1, u) * .92 + u * .08 - .5); y = lerp(.09 * m, .22, r) * q ** 1.2; b = base + lerp(-back, ahead, ss(0, 1, u)) - (L.hind ? .35 : .85) * m * q * (1 - .5 * u); a = lerp(.5 * m, 0, ss(.3, 1, u)) + .5 * m * q; }
      const foot = V3(lerp(L.p[3].x, L.p[3].x * .72, m), L.p[3].y + y + a * .03, L.p[3].z + z + (L.hind ? .06 * m : 0)), wd = V3(0, -Math.cos(b), Math.sin(b)), wrist = foot.clone().addScaledVector(wd, -L.l[2]), pq = L.hind ? hq : Qc, H = L.hind ? at(hp, hq, 'hips', L.n + 'a') : at(pc, Qc, 'chest', L.n + 'a');
      const d = wrist.clone().sub(H), l1 = L.l[0], l2 = L.l[1], D = cl(d.length(), .25, (l1 + l2) * .997); d.normalize(); const side = X.clone().addScaledVector(d, -d.x).normalize(), fw = d.clone().cross(side).multiplyScalar(L.hind ? 1 : -1), al = (l1 * l1 - l2 * l2 + D * D) / (2 * D), up = Math.sqrt(Math.max(0, l1 * l1 - al * al)), K = d.clone().multiplyScalar(al).addScaledVector(fw, up), W = d.clone().multiplyScalar(D);
      const Q1 = basis(K.clone().normalize(), side).multiply(L.q[0]), Q2 = basis(W.sub(K).normalize(), side).multiply(L.q[1]), Q3 = basis(wd, X).multiply(L.q[2]), Q4 = rotX(a);
      B[L.n + 'a'].quaternion.copy(pq).invert().multiply(Q1); B[L.n + 'b'].quaternion.copy(Q1).invert().multiply(Q2); B[L.n + 'c'].quaternion.copy(Q2).invert().multiply(Q3); B[L.n + 'd'].quaternion.copy(Q3).invert().multiply(Q4);
    }
    for (let i = 0; i < 4; i++) B['tail' + i].quaternion.copy(euler((i ? .06 : .42) * r + .02 * Math.sin(t * 1.3 - i * .7) + (i ? .10 * r * Math.sin(w * f - i) : 0), (.05 + .03 * i) * Math.sin(t * .9 - i * .8) * (1 + m), 0));
  }
}
