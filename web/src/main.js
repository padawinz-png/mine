import * as THREE from 'three';
import { World, L, V, CH, ZE, TEND, CHAMBER, tunnelX, NX, NY, NZ, OX, OY, OZ } from './world.js';
import { makeMaterial, loadTextures, shared } from './material.js';
import { buildEntrance, buildPlants, buildFar, buildSky, buildGeo } from './props.js';
import { initAudio, play, ambience, setVolume, suspend } from './audio.js';
import { initDebug } from './debug.js';
import { ss } from './noise.js';

const $ = id => document.getElementById(id), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const native = window.Android || null;
export const DEFAULTS = { speed: 3.6, jump: 4.6, gravity: 12, reach: 3, fov: 62, sens: 1, invert: false, fly: false, power: .5, swing: 1, autoMine: false, xray: false, lamp: true, lampPower: 1, tod: 10.2, cycle: false, fog: 1, fullbright: false, wire: false, scale: 1, autoScale: true, shadows: 2, grass: 1, stats: false, volume: .8, vibrate: true, colliders: false, dist: 1 };
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { log('Save failed: ' + e.message); return false; } }, del(k) { try { localStorage.removeItem(k); } catch { } } };
export const logs = []; export function log(m) { logs.push(new Date().toTimeString().slice(0, 8) + '  ' + m); if (logs.length > 200) logs.shift(); }
window.addEventListener('error', e => log('ERROR ' + e.message + ' @' + (e.lineno || '?'))); window.addEventListener('unhandledrejection', e => log('ERROR ' + (e.reason && e.reason.message || e.reason)));

const S = { ...DEFAULTS, ...(store.get('mine.settings') || {}) };
const saved = store.get('mine.save') || {};
const inv = { coal: 0, gold: 0, gem: 0, hits: 0, ...(saved.inv || {}) };
let digs = Array.isArray(saved.digs) ? saved.digs : [];
const P = { x: 0, y: .05, z: ZE + 6.4, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: .02, ground: false, bob: 0, step: 0 };
if (Array.isArray(saved.pos) && saved.pos.length === 5 && saved.pos.every(Number.isFinite)) [P.x, P.y, P.z, P.yaw, P.pitch] = saved.pos;

let renderer, scene, cam, vm, vmCam, tool, world, sky, sun, hemi, lamp, lantern, vSun, vHemi, vLamp, mat, matGrass, matDS, matTool, entrance, plants, far, pm, envRT, xr, boxes;
const chunks = new Map(), dirtyQ = new Set(); let ready = false, paused = false, time = 0, shadowDirty = true, lastShadow = new THREE.Vector3(1e9), open = 1, sunVis = 1, dynScale = 1;
const input = { mx: 0, my: 0, mine: false, jump: false, up: false, down: false, keys: {} };

function setLoad(p, t) { $('bar').style.width = Math.round(p * 100) + '%'; if (t) $('loadt').textContent = t; }
const tick = () => new Promise(r => setTimeout(r, 0));

async function init() {
  const canvas = $('c');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); renderer.autoClear = false; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.info.autoReset = false;
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); log('Graphics context lost, reloading'); save(); setTimeout(() => location.reload(), 300); });
  scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xa9bfd6, 30, 620); cam = new THREE.PerspectiveCamera(S.fov, 1, .06, 1000); cam.rotation.order = 'YXZ';
  vm = new THREE.Scene(); vmCam = new THREE.PerspectiveCamera(44, 1, .02, 10);
  setLoad(.02, 'Loading textures'); await tick(); await loadTextures(renderer, window.ASSETS.albedo, window.ASSETS.normal);
  mat = makeMaterial(); matGrass = makeMaterial({ side: THREE.DoubleSide }, { wind: true }); matDS = makeMaterial({ side: THREE.DoubleSide }); matTool = makeMaterial({ fog: false, envMapIntensity: 1 });
  world = new World(); setLoad(.06, 'Raising the mountain'); let t0 = performance.now(), last = t0;
  for (const p of world.generate()) if (performance.now() - last > 60) { setLoad(.06 + p * .8, null); await tick(); last = performance.now(); }
  for (const q of digs) world.dig(q, q[3]);
  log('World generated in ' + Math.round(performance.now() - t0) + ' ms'); t0 = performance.now(); setLoad(.62, 'Carving the rock');
  const total = world.cx * world.cy * world.cz; for (let i = 0; i < total; i++) { remesh(i); if (performance.now() - last > 60) { setLoad(.62 + .28 * i / total); await tick(); last = performance.now(); } }
  log('Meshed ' + chunks.size + ' chunks in ' + Math.round(performance.now() - t0) + ' ms');
  setLoad(.92, 'Building the mine entrance'); await tick(); entrance = buildEntrance(world, mat, matDS); scene.add(entrance.group);
  plants = buildPlants(world, mat, matGrass); scene.add(plants.group); far = buildFar(mat); scene.add(far); for (const q of digs) pruneDecor(q, q[3]);
  sky = buildSky(); scene.add(sky);
  sun = new THREE.DirectionalLight(0xffffff, 3); const sc = sun.shadow.camera; sc.left = sc.bottom = -26; sc.right = sc.top = 26; sc.near = 1; sc.far = 150; sun.shadow.bias = -.0004; sun.shadow.normalBias = .05; scene.add(sun, sun.target);
  hemi = new THREE.HemisphereLight(0xffffff, 0x777766, 1); scene.add(hemi); lamp = new THREE.SpotLight(0xffe2b8, 0, 28, 1.0, .85, .65); scene.add(lamp, lamp.target); lantern = new THREE.PointLight(0xffa24a, 0, 11, 1.6); scene.add(lantern);
  vSun = new THREE.DirectionalLight(0xffffff, 3); vHemi = new THREE.HemisphereLight(0xffffff, 0x777766, 1); vLamp = new THREE.PointLight(0xffe2b8, 0, 6, 1); vLamp.position.set(0, .15, .1); vm.add(vSun, vSun.target, vHemi, vLamp);
  buildTool(); buildParticles(); pm = new THREE.PMREMGenerator(renderer); applyTime(true); applySettings();
  addEventListener('resize', resize); resize(); setupInput(); hud();
  window.__game = { S, P, inv, world, scene, cam, vmCam, renderer, input, THREE, hit, step, render, api, chunks, entrance, tool: () => tool, digs: () => digs, setTool(t) { swingT = t; }, stats };
  setLoad(.97, 'Lighting the lanterns'); await tick(); renderer.compile(scene, cam); step(1 / 60); render();
  initDebug(api); ready = true; $('load').classList.add('gone'); setTimeout(() => $('load').remove(), 700); log('Ready. Version ' + api.version());
  requestAnimationFrame(loop);
}

function remesh(id) {
  const ci = id % world.cx, cj = Math.floor(id / world.cx) % world.cy, ck = Math.floor(id / world.cx / world.cy); if (id < 0 || ck >= world.cz) return;
  const m = world.mesh(ci, cj, ck), old = chunks.get(id); if (old) { old.geometry.dispose(); if (!m) { scene.remove(old); chunks.delete(id); return; } }
  if (!m) return; const g = buildGeo(m.pos, m.nor, m.uv, m.dat); if (old) old.geometry = g; else { const o = new THREE.Mesh(g, mat); o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false; scene.add(o); chunks.set(id, o); }
}
const M0 = new THREE.Matrix4().makeScale(0, 0, 0);
function pruneDecor(p, r) { for (const d of plants.decor) if (!d.gone && Math.hypot(d.x - p[0], d.y - p[1], d.z - p[2]) < r + .35) { d.gone = true; d.m.setMatrixAt(d.i, M0); d.m.instanceMatrix.needsUpdate = true; } }

// ---------- pickaxe in hand
const pivot = new THREE.Vector3(0.37, -.31, -.62); let swingT = -1, struck = false, queued = false;
function buildTool() {
  const a = window.ASSETS.tool, n = a.length / 6, p = new Float32Array(n * 3), u = new Float32Array(n * 2), d = new Float32Array(n * 3), no = new Float32Array(n * 3), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  for (let i = 0; i < n; i++) { p.set([a[i * 6] - pivot.x, a[i * 6 + 1] - pivot.y, a[i * 6 + 2] - pivot.z], i * 3); u.set([a[i * 6 + 3], a[i * 6 + 4]], i * 2); d.set([a[i * 6 + 5], 1, 1], i * 3); }
  for (let i = 0; i < n; i += 3) { A.fromArray(p, i * 3); B.fromArray(p, i * 3 + 3).sub(A); C.fromArray(p, i * 3 + 6).sub(A); B.cross(C).normalize(); for (let k = 0; k < 3; k++) B.toArray(no, (i + k) * 3); const t = .9 + Math.random() * .2; for (let k = 0; k < 3; k++) d[(i + k) * 3 + 2] = t; }
  tool = new THREE.Mesh(buildGeo(p, no, u, d), matTool); tool.frustumCulled = false; tool.rotation.order = 'YXZ'; vm.add(tool);
}
const key = (t, K) => { for (let i = 1; i < K.length; i++) if (t <= K[i][0]) { let q = (t - K[i - 1][0]) / (K[i][0] - K[i - 1][0]); q = K[i][2] === 'in' ? q * q * q : q * q * (3 - 2 * q); return K[i - 1][1] + (K[i][1] - K[i - 1][1]) * q; } return K[K.length - 1][1]; };
const HIT = .42;
function animTool(dt) {
  const dur = .62 / S.swing; if (swingT < 0 && (input.mine || S.autoMine || queued)) { swingT = 0; struck = false; queued = false; setTimeout(() => play('swing'), dur * 220); }
  let rx = 0, ry = 0, rz = 0, tz = 0, ty = 0, tx = 0;
  if (swingT >= 0) {
    swingT += dt / dur; if (!struck && swingT >= HIT) { struck = true; hit(); }
    const t = Math.min(1, swingT); rx = key(t, [[0, 0], [.24, .30], [HIT, -.80, 'in'], [.50, -.74], [1, 0]]); ry = key(t, [[0, 0], [.24, -.10], [HIT, .22, 'in'], [.5, .20], [1, 0]]); rz = key(t, [[0, 0], [.24, -.10], [HIT, .16, 'in'], [1, 0]]); tz = key(t, [[0, 0], [.24, .05], [HIT, -.16, 'in'], [.5, -.13], [1, 0]]); ty = key(t, [[0, 0], [.24, .05], [HIT, .10, 'in'], [1, 0]]);
    if (swingT >= 1) swingT = -1;
  }
  const b = P.bob; tool.rotation.set(rx + Math.sin(time * 1.3) * .006, ry + Math.sin(b * .5) * .012, rz); tool.position.set(pivot.x + tx + Math.sin(b * .5) * .010, pivot.y + ty - Math.abs(Math.cos(b * .5)) * .012 + Math.sin(time * 1.3) * .003, pivot.z + tz);
}

// ---------- mining
const O = [0, 0, 0], D = new THREE.Vector3(), shake = { t: 0 };
const NAMES = ['rock', 'coal', 'gold', 'gem'];
function rayBox(o, d, b, max) { let a = 0, z = max; for (let i = 0; i < 3; i++) { if (Math.abs(d[i]) < 1e-6) { if (o[i] < b.min[i] || o[i] > b.max[i]) return -1; continue; } let p = (b.min[i] - o[i]) / d[i], q = (b.max[i] - o[i]) / d[i]; if (p > q) [p, q] = [q, p]; a = Math.max(a, p); z = Math.min(z, q); if (a > z) return -1; } return a > 0 ? a : -1; }
function aim(max) { cam.getWorldDirection(D); const o = cam.position.toArray(), d = D.toArray(); let t = world.raycast(o, d, max), k = null; for (const b of entrance.colliders) { const q = rayBox(o, d, b, t > 0 ? t : max); if (q > 0) { t = q; k = b.kind; } } return t > 0 ? { t, kind: k, p: [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t], d } : null; }
function hit(power = S.power) {
  const h = aim(S.reach); if (!h) return false; inv.hits++; shake.t = 1; if (S.vibrate && native) try { native.vibrate(18); } catch { }
  const n = world.grad(...h.p, [0, 0, 0]);
  if (h.kind) { play(h.kind); chips(h.p, [-h.d[0], .3, -h.d[2]], h.kind === 'wood' ? L.TIMBER : L.ROCK, 5, .6); return true; }
  const c = [h.p[0] + h.d[0] * power * .32, h.p[1] + h.d[1] * power * .32, h.p[2] + h.d[2] * power * .32], face = world.ore(h.p[0] + h.d[0] * .1, h.p[1] + h.d[1] * .1, h.p[2] + h.d[2] * .1);
  const r = digAt(c, power); if (!r.removed && !r.dirty.size) { play('stone'); chips(h.p, n, L.ROCK, 4, .6); return true; }
  if (face && !r.got[face]) r.got[face] = 1; const best = r.got[3] ? 3 : r.got[2] ? 2 : r.got[1] ? 1 : 0; play(NAMES[best]);
  chips(h.p, n, L.FRESH, best ? 7 : 13, 1); if (best) chips(h.p, n, best, 9, 1); dust(h.p, n, 5);
  for (let i = 1; i < 4; i++) if (r.got[i]) { inv[NAMES[i]] += r.got[i]; float('+' + r.got[i] + ' ' + (i === 3 ? 'gem' : NAMES[i]), NAMES[i]); } hud(); return true;
}
function digAt(c, r) { const q = [...c.map(v => Math.round(v * 100) / 100), Math.round(r * 100) / 100], o = world.dig(q, q[3]); for (const i of o.dirty) dirtyQ.add(i); if (o.dirty.size) { digs.push(q); pruneDecor(q, q[3]); saveSoon(); } flush(); return o; }
function flush() { for (const i of dirtyQ) remesh(i); if (dirtyQ.size) shadowDirty = true; dirtyQ.clear(); }
function blast(r = 3) { const h = aim(40) || { p: [P.x, P.y + 1, P.z - 3], d: [0, 0, -1] }; if (h.kind) h.kind = null; const o = digAt(h.p, r); for (let i = 1; i < 4; i++) inv[NAMES[i]] += o.got[i]; const n = world.grad(...h.p, [0, 0, 0]); chips(h.p, n, L.FRESH, 40, 2.4); chips(h.p, n, L.COAL, 12, 2.2); dust(h.p, n, 24, 2.2); play('boom'); shake.t = 3; hud(); }

// ---------- debris
const pools = {}, bits = []; let puff, puffs = [];
function buildParticles() {
  for (const l of [L.FRESH, L.COAL, L.GOLD, L.GEM, L.TIMBER, L.ROCK]) { let g = new THREE.IcosahedronGeometry(1, 0); const q = g.attributes.position, j = {}; for (let i = 0; i < q.count; i++) { const k = [q.getX(i), q.getY(i), q.getZ(i)].map(v => v.toFixed(2)).join(); j[k] = j[k] || .65 + Math.random() * .7; q.setXYZ(i, q.getX(i) * j[k] * 1.2, q.getY(i) * j[k] * .8, q.getZ(i) * j[k]); } g.computeVertexNormals(); const n = q.count, u = new Float32Array(n * 2), d = new Float32Array(n * 3); for (let i = 0; i < n; i++) { u[i * 2] = q.getX(i) * .25; u[i * 2 + 1] = (q.getY(i) + q.getZ(i)) * .25; d.set([l, 1, 1.05], i * 3); } const m = new THREE.InstancedMesh(buildGeo(q.array, g.attributes.normal.array, u, d), mat, 70); m.count = 0; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; scene.add(m); pools[l] = m; }
  const n = 90, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('a', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  puff = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { col: { value: new THREE.Color() }, H: { value: 500 } }, vertexShader: 'attribute vec2 a; varying float o; uniform float H; void main(){ o=a.y; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=min(400.,a.x*H/max(.2,-p.z)); }', fragmentShader: 'varying float o; uniform vec3 col; void main(){ float d=length(gl_PointCoord-.5)*2.; float k=smoothstep(1.,.0,d); if(o*k<.004) discard; gl_FragColor=vec4(col,o*k*k);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); puff.frustumCulled = false; scene.add(puff);
}
const rnd = a => (Math.random() - .5) * 2 * a;
function chips(p, n, l, c, f) { for (let i = 0; i < c; i++) bits.push({ l, x: p[0] + n[0] * .12 + rnd(.1), y: p[1] + n[1] * .12 + rnd(.1), z: p[2] + n[2] * .12 + rnd(.1), vx: n[0] * 2.2 * f * Math.random() + rnd(1.5) * f, vy: n[1] * 1.5 + 1 + Math.random() * 1.8 * f, vz: n[2] * 2.2 * f * Math.random() + rnd(1.5) * f, s: .014 + Math.random() ** 2 * .055, r: Math.random() * 6, w: rnd(12), t: 1.6 + Math.random() * 2.2 }); while (bits.length > 260) bits.shift(); }
function dust(p, n, c, f = 1) { for (let i = 0; i < c; i++) puffs.push({ x: p[0] + n[0] * .15 + rnd(.12 * f), y: p[1] + n[1] * .15 + rnd(.12 * f), z: p[2] + n[2] * .15 + rnd(.12 * f), vx: n[0] * .5 * f + rnd(.3 * f), vy: .15 + Math.random() * .3, vz: n[2] * .5 * f + rnd(.3 * f), s: (.22 + Math.random() * .25) * f, t: 0, l: .8 + Math.random() * .9 }); while (puffs.length > 90) puffs.shift(); }
const mm = new THREE.Matrix4(), qq = new THREE.Quaternion(), pp = new THREE.Vector3(), sv = new THREE.Vector3(), ax = new THREE.Vector3(.5, .7, .5).normalize();
function animBits(dt) {
  const c = {}; for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.t -= dt; if (b.t <= 0) { bits.splice(i, 1); continue; } b.vy -= 9.8 * dt; const nx = b.x + b.vx * dt, ny = b.y + b.vy * dt, nz = b.z + b.vz * dt; if (world.at(nx, ny - b.s, nz) > 0) { b.vx *= .45; b.vz *= .45; b.vy = Math.abs(b.vy) > .8 ? -b.vy * .3 : 0; b.w *= .4; } else { b.x = nx; b.y = ny; b.z = nz; b.r += b.w * dt; } }
  for (const l in pools) pools[l].count = 0; for (const b of bits) { const m = pools[b.l], i = m.count; if (i >= 70) continue; m.setMatrixAt(i, mm.compose(pp.set(b.x, b.y, b.z), qq.setFromAxisAngle(ax, b.r), sv.setScalar(b.s * Math.min(1, b.t * 3)))); m.count++; } for (const l in pools) if (pools[l].count) pools[l].instanceMatrix.needsUpdate = true;
  const q = puff.geometry.attributes.position, a = puff.geometry.attributes.a; puffs = puffs.filter(d => (d.t += dt) < d.l); puffs.forEach((d, i) => { d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.vx *= 1 - 1.5 * dt; d.vz *= 1 - 1.5 * dt; q.setXYZ(i, d.x, d.y, d.z); a.setXY(i, d.s * (1 + d.t * 2.2), .26 * (1 - d.t / d.l)); }); puff.geometry.setDrawRange(0, puffs.length); q.needsUpdate = a.needsUpdate = true;
}

// ---------- player
const G3 = [0, 0, 0], RAD = .22; let rad = RAD;     // rad shrinks a little so the player can squeeze through freshly dug gaps
function collide() {
  let ground = false; for (let it = 0; it < 3; it++) for (const h of [.24, .8, 1.42]) { const y = P.y + h, d = world.at(P.x, y, P.z), rd = h < .5 && rad < RAD ? Math.max(.03, rad - .08) : rad; if (d > -rd) { world.grad(P.x, y, P.z, G3); const push = Math.min(.25, rd + d); if (h < .4 && G3[1] > .55) { P.y += push / G3[1] * .98; ground = true; if (P.vy < 0) P.vy = 0; } else { P.x += G3[0] * push; P.y += G3[1] * push; P.z += G3[2] * push; const v = P.vx * G3[0] + P.vy * G3[1] + P.vz * G3[2]; if (v < 0) { P.vx -= G3[0] * v; P.vy -= G3[1] * v; P.vz -= G3[2] * v; } } } }
  for (const b of entrance.colliders) { if (P.y > b.max[1] - .05 || P.y + 1.7 < b.min[1]) { continue; } const cx = clamp(P.x, b.min[0], b.max[0]), cz = clamp(P.z, b.min[2], b.max[2]), dx = P.x - cx, dz = P.z - cz, d = Math.hypot(dx, dz), R = .27; if (d < R) { if (d > 1e-4) { P.x += dx / d * (R - d); P.z += dz / d * (R - d); } else { const e = [P.x - b.min[0], b.max[0] - P.x, P.z - b.min[2], b.max[2] - P.z], i = e.indexOf(Math.min(...e)); if (i === 0) P.x = b.min[0] - R; if (i === 1) P.x = b.max[0] + R; if (i === 2) P.z = b.min[2] - R; if (i === 3) P.z = b.max[2] + R; } } }
  return ground;
}
const free = (x, y, z) => { for (const h of [.24, .8, 1.42]) if (world.at(x, y + h, z) > -rad * .8) return false; return true; };
function move(dt) {
  const k = input.keys; let mx = input.mx + ((k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0)), my = input.my + ((k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0)); const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
  const s = Math.sin(P.yaw), c = Math.cos(P.yaw), sp = S.speed * (S.fly ? 2.6 : 1);
  if (S.fly) { const cp = Math.cos(P.pitch), sp2 = Math.sin(P.pitch); P.x += (c * mx - s * my * cp) * sp * dt; P.z += (-s * mx - c * my * cp) * sp * dt; P.y += (my * sp2 + (input.jump || k.Space ? 1 : 0) - (input.down || k.ShiftLeft ? 1 : 0)) * sp * dt; P.vx = P.vy = P.vz = 0; P.ground = false; }
  else {
    const tx = (c * mx - s * my) * sp, tz = (-s * mx - c * my) * sp, a = Math.min(1, dt * (P.ground ? 12 : 3)); P.vx += (tx - P.vx) * a; P.vz += (tz - P.vz) * a; if (P.ground && (input.jump || k.Space)) { P.vy = S.jump; P.ground = false; } P.vy = Math.max(-25, P.vy - S.gravity * dt);
    const n = Math.max(1, Math.ceil(Math.hypot(P.vx, P.vy, P.vz) * dt / .15)); let g = false; const x0 = P.x, z0 = P.z; for (let i = 0; i < n; i++) { P.x += P.vx * dt / n; P.y += P.vy * dt / n; P.z += P.vz * dt / n; g = collide() || g; } P.ground = g;
    const want = Math.hypot(tx, tz) * dt; if (want > .004 && P.vy <= .1 && (g || P.climb > 0) && Math.hypot(P.x - x0, P.z - z0) < want * .5) { const ux = tx * dt / want * .3, uz = tz * dt / want * .3; P.climb = 0; for (let u = .15; u <= .8; u += .13) if (free(P.x, P.y + u, P.z) && free(P.x + ux, P.y + u, P.z + uz)) { P.climb = u; break; } if (P.climb) { P.y += Math.min(P.climb, dt * 3.2); P.vy = 0; P.ground = true; } else rad = Math.max(.06, rad - dt * .5); } else { P.climb = 0; if (rad < RAD && world.at(P.x, P.y + .8, P.z) < -rad - .05 && world.at(P.x, P.y + 1.42, P.z) < -rad - .05 && world.at(P.x, P.y + .3, P.z) < -rad) rad = Math.min(RAD, rad + dt * .25); }   // step up onto rubble
    const v = Math.hypot(P.vx, P.vz); if (g && v > .4) { P.bob += v * dt * 3.4; P.step += v * dt; if (P.step > 1.75) { P.step = 0; play('step'); } }
  }
  const r = Math.hypot(P.x, P.z); if (r > 150) { P.x *= 150 / r; P.z *= 150 / r; } if (P.y < -14 || !Number.isFinite(P.x + P.y + P.z)) { log('Fell out of the world, returned to the entrance'); teleport('entrance'); }
}
function teleport(w) { const t = { entrance: [0, .05, ZE + 6.4, 0, .02], tunnel: [tunnelX(TEND + 2), .1, TEND - .2, 0, 0], cliff: [0, world.height(0, ZE - 4) + .3, ZE - 4, Math.PI, -.1] }; if (w === 'summit') { let b = [0, -99, 0]; for (let x = -30; x < 30; x += .6) for (let z = -40; z < 25; z += .6) { const h = world.height(x, z); if (h > b[1]) b = [x, h, z]; } t.summit = [b[0], b[1] + 1.2, b[2], Math.PI, -.25]; } [P.x, P.y, P.z, P.yaw, P.pitch] = t[w]; P.vx = P.vy = P.vz = 0; shadowDirty = true; }

// ---------- time of day
const C = h => new THREE.Color(h), mixC = (a, b, t) => C(a).lerp(C(b), t), sunDir = new THREE.Vector3();
function applyTime(env) {
  const a = (S.tod - 6) / 12 * Math.PI, el = Math.sin(a); sunDir.set(-Math.cos(a) * -.75, Math.max(el, .02) * .9 + .04, .62).normalize(); if (el < 0) sunDir.set(.35, .6, .5).normalize();
  const day = ss(-.08, .22, el), gold = ss(.55, .05, Math.abs(el)) * ss(-.15, .02, el);
  sun.color.copy(el < 0 ? C(0x8fa8d8) : mixC(0xfff0da, 0xff9a52, gold)); sun.intensity = el < 0 ? .35 * ss(0, -.12, el) : 3.7 * ss(0, .18, el); hemi.color.copy(mixC(0x35486e, 0xbdd3ee, day)); hemi.groundColor.copy(mixC(0x0c0f16, 0x8b7d66, day)); hemi.intensity = 1.5 + .25 * day;
  const u = sky.material.uniforms; u.top.value.copy(mixC(0x050a18, 0x2f6fb5, day)); u.hor.value.copy(mixC(0x101a30, 0xb4cbe0, day).lerp(C(0xf0a878), gold * .75)); u.cloud.value.copy(mixC(0x141d30, 0xf4f1ec, day).lerp(C(0xffb98f), gold * .7)); u.sunC.value.copy(el < 0 ? C(0x9db4e0).multiplyScalar(.35) : sun.color); u.sun.value.copy(sunDir); u.star.value = 1 - day;
  scene.fog.color.copy(u.hor.value).multiplyScalar(.94); vSun.color.copy(sun.color); vHemi.color.copy(hemi.color).lerp(C(0xb9b4aa).multiplyScalar(.15 + .85 * day), .7); vHemi.groundColor.copy(hemi.groundColor); shadowDirty = true;
  if (env) { const tc = u.top.value.clone(), g = tc.getHSL({}); u.top.value.lerp(C(0x8d9096).multiplyScalar(g.l * 1.6), .75); const s = new THREE.Scene(), m = new THREE.Mesh(new THREE.SphereGeometry(5, 16, 12), sky.material); s.add(m); const o = envRT; envRT = pm.fromScene(s, 0, .1, 20); matTool.envMap = envRT.texture; if (o) o.dispose(); m.geometry.dispose(); u.top.value.copy(tc); }
}
function applySettings() {
  cam.fov = S.fov; cam.updateProjectionMatrix(); scene.fog.near = 30 / S.fog; scene.fog.far = S.fog < .05 ? 1e6 : 620 / S.fog; shared.uFull.value = S.fullbright ? 1 : 0; for (const m of [mat, matGrass, matDS]) m.wireframe = S.wire; setVolume(S.volume);
  const ms = [0, 1024, 2048][S.shadows]; sun.castShadow = ms > 0; if (ms && sun.shadow.mapSize.x !== ms) { sun.shadow.mapSize.set(ms, ms); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } shadowDirty = true;
  for (const m of plants.grass) m.count = Math.round(m.userData.full * S.grass); $('stats').style.display = S.stats ? 'block' : 'none'; $('down').style.display = S.fly ? 'flex' : 'none'; $('lamp').classList.toggle('on', S.lamp); setXray(); setBoxes(); resize(); store.set('mine.settings', S);
}
function setXray() {
  if (xr) { scene.remove(xr); xr.geometry.dispose(); xr.material.dispose(); xr = null; } if (!S.xray) return; const p = [], c = [], col = [null, C(0x9aa4ff), C(0xffc233), C(0x37ffe8)], R = 14; for (let x = -R; x <= R; x += .9) for (let y = -8; y <= 8; y += .9) for (let z = -R; z <= R; z += .9) { const a = P.x + x, b = P.y + 1 + y, d = P.z + z; if (Math.abs(a) > 59 || Math.abs(d) > 59 || world.at(a, b, d) <= 0) continue; const o = world.ore(a, b, d); if (o) { p.push(a, b, d); c.push(...col[o].toArray()); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); xr = new THREE.Points(g, new THREE.PointsMaterial({ size: .28, vertexColors: true, depthTest: false, transparent: true, opacity: .8, fog: false })); xr.userData.at = [P.x, P.y, P.z]; xr.renderOrder = 5; scene.add(xr);
}
function setBoxes() { if (boxes) { scene.remove(boxes); boxes = null; } if (!S.colliders) return; boxes = new THREE.Group(); for (const b of entrance.colliders) boxes.add(new THREE.Box3Helper(new THREE.Box3(new THREE.Vector3(...b.min), new THREE.Vector3(...b.max)), b.kind === 'wood' ? 0xffaa33 : 0x55ccff)); scene.add(boxes); }
function resize() { const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, 2) * S.scale * dynScale; renderer.setPixelRatio(pr); renderer.setSize(w, h, false); cam.aspect = vmCam.aspect = w / h; cam.updateProjectionMatrix(); vmCam.updateProjectionMatrix(); if (puff) puff.material.uniforms.H.value = h * pr / (2 * Math.tan(S.fov * Math.PI / 360)); }

// ---------- frame
const stats = { fps: 60, ms: 16, calls: 0, tris: 0 }; let envT = 0, dynT = 0, near = 1;
function step(dt) {
  time += dt; shared.uWind.value = time; sky.material.uniforms.t.value = time; if (S.cycle) { S.tod = (S.tod + dt * 24 / 480) % 24; envT += dt; applyTime(envT > 5); if (envT > 5) envT = 0; }
  move(dt); shake.t = Math.max(0, shake.t - dt * 5); const sh = Math.min(shake.t, 1.5);
  cam.position.set(P.x + Math.cos(P.yaw) * Math.sin(P.bob * .5) * .02, P.y + 1.58 + Math.abs(Math.sin(P.bob * .5)) * .035, P.z); cam.rotation.set(P.pitch + Math.sin(time * 71) * .007 * sh, P.yaw + Math.sin(time * 83) * .006 * sh, Math.sin(time * 59) * .005 * sh); cam.updateMatrixWorld();
  animTool(dt); animBits(dt);
  const q = cam.position, o = S.fullbright ? 1 : world.sky(q.x, q.y, q.z, 0, .6, 0); open += (o - open) * Math.min(1, dt * 5); let lit = 1; for (let t = .4; t < 20; t += .5) if (world.at(q.x + sunDir.x * t, q.y + sunDir.y * t, q.z + sunDir.z * t) > 0) { lit = 0; break; } sunVis += (lit - sunVis) * Math.min(1, dt * 8); ambience(open, time);
  const dark = 1 - open * open * ss(4, 8, S.tod) * ss(20.5, 17.5, S.tod); renderer.toneMappingExposure = 1.02 + .35 * (1 - open);
  cam.getWorldDirection(D); const nd = world.raycast(q.toArray(), D.toArray(), 5); near += (clamp(Math.min((nd < 0 ? 5 : nd) / 3.6, (.12 - world.at(q.x, q.y, q.z)) / 1.1), .16, 1) - near) * Math.min(1, dt * 9); lamp.position.set(q.x, q.y + .12, q.z); lamp.target.position.set(q.x + D.x * 5, q.y + D.y * 5, q.z + D.z * 5); lamp.intensity = S.lamp ? 9.5 * S.lampPower * (.06 + .94 * dark) * near : 0;
  let bl = null, bd = 1e9; for (const l of entrance.lamps) { const d = l.distanceToSquared(q); if (d < bd) { bd = d; bl = l; } } lantern.position.set(bl.x, bl.y - .02, bl.z + .02); lantern.intensity = bd < 900 ? 5.5 * (1 + .08 * Math.sin(time * 11) + .06 * Math.sin(time * 17.3)) * ss(30, 14, Math.sqrt(bd)) : 0;
  const inv_ = cam.matrixWorld.clone().invert(); vSun.position.copy(sunDir).transformDirection(inv_).multiplyScalar(5); vSun.intensity = sun.intensity * sunVis * .7; const am = .05 + .95 * open; vHemi.intensity = hemi.intensity * am; vHemi.position.set(0, 1, 0).transformDirection(inv_); matTool.envMapIntensity = .5 * am; vLamp.intensity = (S.lamp ? 1.9 * dark * S.lampPower : 0) + .5 * ss(5, 1, Math.sqrt(bd)) + (S.fullbright ? 1 : 0);
  puff.material.uniforms.col.value.setRGB(.62, .57, .50).multiplyScalar(.10 + .75 * open * Math.max(.1, ss(5, 9, S.tod) * ss(20, 17, S.tod)) + (S.lamp ? .22 * dark : 0));
  if (S.xray && xr && Math.hypot(P.x - xr.userData.at[0], P.y - xr.userData.at[1], P.z - xr.userData.at[2]) > 4) setXray(); if (sky) sky.position.copy(q);
}
function render() {
  const q = cam.position; if (sun.castShadow && (shadowDirty || lastShadow.distanceToSquared(q) > 4)) { lastShadow.copy(q); cam.getWorldDirection(D); const cx = q.x + D.x * 9, cz = q.z + D.z * 9; sun.target.position.set(cx, q.y, cz); sun.position.set(cx, q.y, cz).addScaledVector(sunDir, 75); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; shadowDirty = false; }
  if (!sun.castShadow) { sun.position.copy(q).addScaledVector(sunDir, 75); sun.target.position.copy(q); }
  renderer.info.reset(); renderer.clear(); renderer.render(scene, cam); renderer.clearDepth(); renderer.render(vm, vmCam); stats.calls = renderer.info.render.calls; stats.tris = renderer.info.render.triangles;
}
let lt = 0, acc = 0, fr = 0;
function loop(t) {
  requestAnimationFrame(loop); if (paused || !ready) { lt = t; return; } const raw = (t - lt) / 1000; lt = t; if (raw <= 0) return; const dt = Math.min(.05, raw);
  step(dt); render(); acc += raw; fr++; if (acc >= .5) { stats.fps = fr / acc; stats.ms = acc / fr * 1000; acc = fr = 0; if (S.stats) $('stats').textContent = `${stats.fps.toFixed(0)} fps  ${stats.ms.toFixed(1)} ms\n${(stats.tris / 1000).toFixed(0)}k tris  ${stats.calls} draws\n${P.x.toFixed(1)}, ${P.y.toFixed(1)}, ${P.z.toFixed(1)}\nres ${(renderer.getPixelRatio() * innerHeight).toFixed(0)}p`;
    if (S.autoScale && time > 4) { dynT += .5; if (dynT >= 2) { const o = dynScale; if (stats.fps < 38) dynScale = Math.max(.45, dynScale - .1); else if (stats.fps > 57 && dynScale < 1) dynScale = Math.min(1, dynScale + .05); if (o !== dynScale) resize(); dynT = 0; } } else if (!S.autoScale && dynScale !== 1) { dynScale = 1; resize(); } }
}

// ---------- controls
function setupInput() {
  const stick = $('stick'), nub = $('nub'); let sid = null, sx = 0, sy = 0; const look = new Map(), LS = () => .0046 * S.sens * (S.fov / 62);
  const turn = (dx, dy) => { P.yaw -= dx * LS(); P.pitch = clamp(P.pitch - dy * LS() * (S.invert ? -1 : 1), -1.5, 1.5); };
  const area = $('touch'); area.addEventListener('pointerdown', e => { initAudio(); if (e.pointerType === 'mouse') { look.set(e.pointerId, [e.clientX, e.clientY]); if (e.button === 0 && document.pointerLockElement) input.mine = true; return; } if (e.clientX < innerWidth * .42 && sid === null) { sid = e.pointerId; sx = e.clientX; sy = e.clientY; stick.style.left = sx + 'px'; stick.style.top = sy + 'px'; stick.classList.add('on'); } else look.set(e.pointerId, [e.clientX, e.clientY]); });
  const pm = e => { if (e.pointerId === sid) { let dx = e.clientX - sx, dy = e.clientY - sy; const l = Math.hypot(dx, dy), m = 52; if (l > m) { dx *= m / l; dy *= m / l; } nub.style.transform = `translate(${dx}px,${dy}px)`; const v = Math.min(1, l / m), k = v < .12 ? 0 : v / (l || 1); input.mx = (e.clientX - sx) * k; input.my = -(e.clientY - sy) * k; return; } const q = look.get(e.pointerId); if (q) { turn(e.clientX - q[0], e.clientY - q[1]); q[0] = e.clientX; q[1] = e.clientY; } };
  const pu = e => { if (e.pointerId === sid) { sid = null; input.mx = input.my = 0; nub.style.transform = ''; stick.classList.remove('on'); stick.style.left = stick.style.top = ''; } look.delete(e.pointerId); if (e.pointerType === 'mouse') input.mine = false; };
  addEventListener('pointermove', pm); addEventListener('pointerup', pu); addEventListener('pointercancel', pu); addEventListener('contextmenu', e => e.preventDefault());
  const hold = (id, on, off) => { const b = $(id), ids = new Set(); b.addEventListener('pointerdown', e => { e.preventDefault(); initAudio(); ids.add(e.pointerId); look.set(e.pointerId, [e.clientX, e.clientY]); b.classList.add('press'); on(); }); const u = e => { if (ids.delete(e.pointerId) && !ids.size) { b.classList.remove('press'); off && off(); } }; addEventListener('pointerup', u); addEventListener('pointercancel', u); };
  hold('mine', () => { input.mine = true; queued = true; }, () => input.mine = false); hold('jump', () => input.jump = true, () => input.jump = false); hold('down', () => input.down = true, () => input.down = false); hold('lamp', () => { S.lamp = !S.lamp; applySettings(); play('click'); });
  addEventListener('keydown', e => { input.keys[e.code] = true; if (e.code === 'KeyF') { S.lamp = !S.lamp; applySettings(); } if (e.code === 'KeyE') input.mine = true; }); addEventListener('keyup', e => { input.keys[e.code] = false; if (e.code === 'KeyE') input.mine = false; });
  const stop = () => { input.mx = input.my = 0; input.mine = input.jump = input.down = false; input.keys = {}; }; document.addEventListener('visibilitychange', () => { if (document.hidden) { stop(); save(); suspend(true); } else suspend(false); }); addEventListener('blur', stop);
  window.onAppPause = () => { stop(); save(); paused = true; suspend(true); }; window.onAppResume = () => { paused = false; suspend(false); };
}
function hud() { $('coal').textContent = inv.coal; $('gold').textContent = inv.gold; $('gem').textContent = inv.gem; }
function float(t, k) { const e = document.createElement('div'); e.className = 'float ' + k; e.textContent = t; e.style.marginLeft = rnd(40) + 'px'; $('floats').appendChild(e); setTimeout(() => e.remove(), 1000); }
let sv_ = 0; function saveSoon() { if (!sv_) sv_ = setTimeout(() => { sv_ = 0; save(); }, 4000); }
let noSave = false; function save() { if (!ready || noSave) return false; return store.set('mine.save', { v: 1, inv, digs, pos: [P.x, P.y, P.z, P.yaw, P.pitch] }); }

export const api = {
  S, P, inv, logs, stats, native, store, log, save, teleport, applySettings, applyTime, blast, hud, digs: () => digs, world: () => world, play, pause: v => paused = v, isPaused: () => paused, renderer: () => renderer,
  version: () => { try { return native ? native.version() : (window.BUILD || 'dev'); } catch { return 'dev'; } },
  give(k, n) { inv[k] = Math.max(0, inv[k] + n); hud(); save(); }, clearInv() { inv.coal = inv.gold = inv.gem = inv.hits = 0; hud(); save(); },
  resetWorld() { noSave = true; store.set('mine.save', { v: 1, inv, digs: [] }); location.reload(); }, resetAll() { noSave = true; store.del('mine.save'); store.del('mine.settings'); location.reload(); },
  resetSettings() { Object.assign(S, DEFAULTS); applyTime(true); applySettings(); },
};
init().catch(e => { log('ERROR ' + e.message); $('loadt').textContent = 'Could not start: ' + e.message; console.error(e); });
