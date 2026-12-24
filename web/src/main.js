import * as THREE from 'three';
import { L, SPOT, BAY, SHED, EDGE, groundH, groundLayer, inShed, inPlant, PLANT, pathX, HUT } from './world.js';
import { Forest, SPECIES } from './trees.js';
import { makeHands } from './hands.js';
import { Mill } from './mill.js';
import { Pellets } from './pellets.js';
import { Npc, HOME } from './npc.js';
import { Wolf } from './wolf.js';
import { Atv, ATV_PRICE, PARK, HOLD, sort } from './atv.js';
import { Yard, PALLET, RACK_MAX, BUNK_MAX, ARMFUL, BAGS } from './yard.js';
import { onPallet, MACHINES, PELLET_LINE, BAG, BARK_SACK, DUST_SACK, BEAM, loose, ALL, KINDS, WOODS, LOG_K, PLANK, ROUGH, nameOf, cap, flat, worth, makeOrder, goodOrder, unpack, pack } from './goods.js';
import { buildDesk, initOffice } from './office.js';
import { buildHut } from './hut.js';
import { buildSaw } from './saw.js';
import { makeMaterial, leafDepth, loadTextures, shared } from './material.js';
import { buildShed, buildPlants, buildGround, buildSky, buildGeo } from './props.js';
import { initAudio, play, ambience, setVolume, suspend, machines, plantSound, sawSound, atvSound, howl, growl } from './audio.js';
import { initDebug } from './debug.js';
import { ss } from './noise.js';

const $ = id => document.getElementById(id), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const native = window.Android || null;
export const DEFAULTS = { speed: 3.8, jump: 4.6, gravity: 12, reach: 2.5, fov: 62, tall: 1.7, sens: 1, invert: false, fly: false, power: .09, swing: 1, autoMine: false, oneHit: false, mark: false, lamp: false, lampPower: 1, tod: 10.2, night: 1, cycle: false, fog: 1, fullbright: false, wire: false, scale: 1, autoScale: true, shadows: 2, grass: 1, treeQ: 1, stats: false, volume: .8, vibrate: true, colliders: false, millSpeed: 1, truckSpeed: 1, atvSpeed: 1, npc: true, wolf: true, autoLoad: false, pallet: 40 };
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { log('Save failed: ' + e.message); return false; } }, del(k) { try { localStorage.removeItem(k); } catch { } } };
export const logs = []; export function log(m) { logs.push(new Date().toTimeString().slice(0, 8) + '  ' + m); if (logs.length > 200) logs.shift(); }
window.addEventListener('error', e => log('ERROR ' + e.message + ' @' + (e.lineno || '?'))); window.addEventListener('unhandledrejection', e => log('ERROR ' + (e.reason && e.reason.message || e.reason)));

store.del('mine.save'); store.del('mine.settings');      // left over from the mining version
const S = { ...DEFAULTS, ...(store.get('lumber.settings') || {}) };
const saved = store.get('lumber.save') || {};
const inv = { money: 0, felled: 0, hits: 0, axe: 1, sawn: 0, saw: false, tool: 'axe', carry: null, own: 0, plant: 0, atv: false, orders: [], offers: [], ...(saved.inv || {}) };
// A game saved before the machines were for sale already had the whole mill. true: it keeps every machine. false: it starts without them.
const KEEP_OLD_MILL = true;
export const COST = [0, 60, 150, 300], SAW_PRICE = 400;       // money for axe level 2, 3, 4 and for the chainsaw
const START = [.6, 0, 5.2, .06, .02];
const P = { x: START[0], y: 0, z: START[2], vx: 0, vy: 0, vz: 0, yaw: START[3], pitch: START[4], ground: false, bob: 0, step: 0 };
if (saved.v >= 2 && Array.isArray(saved.pos) && saved.pos.length === 5 && saved.pos.every(Number.isFinite)) [P.x, P.y, P.z, P.yaw, P.pitch] = saved.pos;

let renderer, scene, cam, vm, vmCam, tool, forest, sky, sun, hemi, lamp, lantern, vSun, vHemi, vLamp, mat, matGrass, matDS, matLeaf, matTool, shed, hut, mill, pel, atv, npc, wolf, yard, hands, saw, shoulder, plants, office, pm, envRT, marks, boxes;
let ready = false, paused = false, time = 0, shadowDirty = true, lastShadow = new THREE.Vector3(1e9), sunVis = 1, dynScale = 1;
const input = { mx: 0, my: 0, mine: false, jump: false, up: false, down: false, keys: {} };

function setLoad(p, t) { $('bar').style.width = Math.round(p * 100) + '%'; if (t) $('loadt').textContent = t; }
const tick = () => new Promise(r => setTimeout(r, 0));

async function init() {
  const canvas = $('c');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); renderer.autoClear = false; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.localClippingEnabled = true; renderer.shadowMap.autoUpdate = false; renderer.info.autoReset = false;
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); log('Graphics context lost, reloading'); save(); setTimeout(() => location.reload(), 300); });
  scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xa9bfd6, 30, 620); cam = new THREE.PerspectiveCamera(S.fov, 1, .06, 1000); cam.rotation.order = 'YXZ';
  vm = new THREE.Scene(); vmCam = new THREE.PerspectiveCamera(44, 1, .02, 10);
  setLoad(.02, 'Loading textures'); await tick(); await loadTextures(renderer, window.ASSETS.albedo, window.ASSETS.normal, window.ASSETS.foliage);
  mat = makeMaterial(); matGrass = makeMaterial({ side: THREE.DoubleSide }, { wind: true }); matDS = makeMaterial({ side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }); matLeaf = makeMaterial({ side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }, { leafy: true }); matTool = makeMaterial({ fog: false, envMapIntensity: 1 });
  let t0 = performance.now(); setLoad(.35, 'Shaping the valley'); await tick(); scene.add(buildGround(mat));
  setLoad(.55, 'Growing the forest'); await tick(); forest = new Forest(scene, matDS, matLeaf, leafDepth(), { leaves, thud, settled() { shadowDirty = true; }, cut: cutDone, scrap(c, sp) { chips([c.x, c.y, c.z], [0, .4, 0], SPECIES[sp].wood, 14, .8); chips([c.x, c.y, c.z], [0, .4, 0], SPECIES[sp].bark, 8, .8); shadowDirty = true; saveSoon(); } });
  try { if (saved.v >= 2) forest.load(saved.trees, saved.v); } catch (e) { log('ERROR Saved trees could not be read: ' + e.message); }
  setLoad(.75, 'Building the sawmill shed'); await tick(); shed = buildShed(mat, matDS); scene.add(shed.group); mill = new Mill(mat, matDS, o => makeMaterial({ side: THREE.DoubleSide, ...o }), millEvents); mill.solids = shed.colliders; hut = buildHut(matDS, shed.colliders); shed.lamps.push(hut.lamp); { const b = buildShed(mat, matDS, PLANT, true); shed.colliders.push(...b.colliders); shed.lamps.push(...b.lamps); scene.add(b.group); } pel = new Pellets(mat, o => makeMaterial({ side: THREE.DoubleSide, ...o }), millEvents); pel.solids = shed.colliders; pel.geoOf = (k, sp) => mill.geo(k, sp); scene.add(pel.group); scene.add(hut.group, mill.group, buildDesk(mat, shed.colliders)); setupYard(); plants = buildPlants(mat, matGrass, forest.trees, matLeaf); scene.add(plants.group);
  log('World built in ' + Math.round(performance.now() - t0) + ' ms, ' + forest.left() + ' trees left');
  sky = buildSky(); sky.renderOrder = 1000; scene.add(sky);      // last, so that only the sky that shows is painted
 
  sun = new THREE.DirectionalLight(0xffffff, 3); const sc = sun.shadow.camera; sc.left = sc.bottom = -26; sc.right = sc.top = 26; sc.near = 1; sc.far = 150; sun.shadow.bias = -.0004; sun.shadow.normalBias = .05; scene.add(sun, sun.target); const up = sun.shadow.updateMatrices; sun.shadow.updateMatrices = function (l) { forest.shade(true); mill.shade(true); pel.shade(true); atv.shade(true); npc.shade(true); up.call(this, l); };
  hemi = new THREE.HemisphereLight(0xffffff, 0x777766, 1); scene.add(hemi); lamp = new THREE.SpotLight(0xffe2b8, 0, 28, 1.0, .85, .65); scene.add(lamp, lamp.target); lantern = new THREE.PointLight(0xffa24a, 0, 11, 1.6); scene.add(lantern);
  vSun = new THREE.DirectionalLight(0xffffff, 3); vHemi = new THREE.HemisphereLight(0xffffff, 0x777766, 1); vLamp = new THREE.PointLight(0xffe2b8, 0, 6, 1); vLamp.position.set(0, .15, .1); vm.add(vSun, vSun.target, vHemi, vLamp);
  buildTool(); buildHands(); setupAtv(); npc = new Npc({ solids: shed.colliders, forest, dirty() { shadowDirty = true; } }); await npc.load(renderer); atv.npc = npc; scene.add(npc.group); wolf = new Wolf({ solids: shed.colliders, forest, howl, growl }); scene.add(wolf.root); npc.push(P, RAD); buildParticles(); pm = new THREE.PMREMGenerator(renderer); applyTime(true); applySettings();
  addEventListener('resize', resize); resize(); setupInput(); hud();
  window.__game = { S, P, inv, forest, mill, pel, atv, npc, wolf, yard, scene, cam, vmCam, renderer, input, THREE, hit, step, render, api, shed, tool: () => tool, setTool(t) { swingT = t; struck = false; }, stats };
  setLoad(.97, 'Sharpening the axe'); await tick(); renderer.compile(scene, cam); step(1 / 60); render();
  office = initOffice({ inv, own: () => mill.own, plant: () => inv.plant, buyPlant, buyAtv, callAtv, have: o => yard.forOrder(o).length, buy: buyMachine, accept: takeOrder, cancel(i) { inv.orders.splice(i, 1); play('click'); hud(); save(); }, refresh() { inv.offers = []; stockOffers(); nextOffers = Date.now() + 90000; play('click'); save(); }, wait: () => Math.max(0, Math.ceil((nextOffers - Date.now()) / 1000)), make: () => mill.last, setMake, closed() { paused = false; play('click'); } });
  initDebug(api); ready = true; $('load').classList.add('gone'); setTimeout(() => $('load').remove(), 700); log('Ready. Version ' + api.version());
  requestAnimationFrame(loop);
}

// ---------- axe in hand
const pivot = new THREE.Vector3(0.37, -.31, -.62); let swingT = -1, struck = false, queued = false;
function buildTool() {
  const a = window.ASSETS.tool, n = a.length / 6, p = new Float32Array(n * 3), u = new Float32Array(n * 2), d = new Float32Array(n * 3), no = new Float32Array(n * 3), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  for (let i = 0; i < n; i++) { p.set([a[i * 6] - pivot.x, a[i * 6 + 1] - pivot.y, a[i * 6 + 2] - pivot.z], i * 3); u.set([a[i * 6 + 3], a[i * 6 + 4]], i * 2); d.set([a[i * 6 + 5], 1, 1], i * 3); }
  for (let i = 0; i < n; i += 3) { A.fromArray(p, i * 3); B.fromArray(p, i * 3 + 3).sub(A); C.fromArray(p, i * 3 + 6).sub(A); B.cross(C).normalize(); for (let k = 0; k < 3; k++) B.toArray(no, (i + k) * 3); const t = .9 + Math.random() * .2; for (let k = 0; k < 3; k++) d[(i + k) * 3 + 2] = t; }
  tool = new THREE.Mesh(buildGeo(p, no, u, d), matTool); tool.frustumCulled = false; tool.rotation.order = 'YXZ'; vm.add(tool);
}
const key = (t, K) => { for (let i = 1; i < K.length; i++) if (t <= K[i][0]) { let q = (t - K[i - 1][0]) / (K[i][0] - K[i - 1][0]); q = K[i][2] === 'in' ? q * q * q : q * q * (3 - 2 * q); return K[i - 1][1] + (K[i][1] - K[i - 1][1]) * q; } return K[K.length - 1][1]; };
const HIT = .42, GRIP = { x: -.03, y: .05, z: -.02 };        // keeps the glove in view
function buildHands() {
  const V = (x, y, z) => new THREE.Vector3(x, y, z), H = makeHands(matTool); hands = H;
  tool.add(H.mesh('grip', V(.95193, .28256, -.11828), V(0, -.38614, -.92244), V(-.30631, .87810, -.36758), V(-.04, .095, -.10)));
  saw = buildSaw(matTool, o => makeMaterial({ fog: false, side: THREE.DoubleSide, ...o }), H); vm.add(saw.group);
  shoulder = new THREE.Group(); shoulder.items = [...Array(ARMFUL)].map(() => { const m = new THREE.Mesh(mill.S.bark, matTool); m.rotation.y = Math.PI / 2; m.scale.setScalar(.62); m.frustumCulled = false; shoulder.add(m); return m; });
  const x = V(-.97, -.22, 0).normalize(), z = V(0, 0, -1); shoulder.add(H.mesh('open', x, z.clone().cross(x), z, V(0, 0, -.38))); vm.add(shoulder);
}
const busy = () => atv && atv.riding || inv.carry !== null || !!(yard && yard.push);
function animHeld(dt) {          // decides what is in the player's hands and moves it
  const b = P.bob, usesSaw = inv.saw && inv.tool === 'saw', free = !busy(); tool.visible = free && !usesSaw; saw.group.visible = free && usesSaw; shoulder.visible = inv.carry !== null;
  if (!free) { queued = false; swingT = -1; if (input.mine && !told) { told = true; if (atv.riding) play('horn'); else float(inv.carry !== null ? 'Put down what you carry first' : 'Put the pallet down first', 'wood'); } if (!input.mine) told = false; }
  if (tool.visible) animTool(dt);
  if (shoulder.visible) { { const c = inv.carry, f = flat(c.k); shoulder.items.forEach((m, i) => { if (!(m.visible = i < c.sp.length)) return; const g = mill.geo(c.k, c.sp[i]); if (m.geometry !== g) m.geometry = g; m.position.set(f ? .03 * (i % 2) : 0, f ? .02 + i * .034 : c.k === 0 ? 0 : -.012, f ? -.05 * (i % 3) : 0); }); } lift = Math.min(1, lift + dt * 2.6); const k = 1 - lift * lift * (3 - 2 * lift); shoulder.position.set(.44 + Math.sin(b * .5) * .012, .10 - k * .75 - Math.abs(Math.cos(b * .5)) * .018 + Math.sin(time * 1.3) * .004, -.42); shoulder.rotation.set(.07 - k * .5, .10, Math.sin(b * .5) * .015); } else lift = 0;
  const on = saw.group.visible && (input.mine || S.autoMine); let cutting = 0;
  rev += ((on ? 1 : 0) - rev) * Math.min(1, dt * 7);
  if (on) { sawT -= dt * S.swing; while (sawT <= 0) { sawT += .1; const r = hit(true); if (r) bite = .22; } } else sawT = 0; bite = Math.max(0, bite - dt); if (bite > 0) cutting = 1; push_ += (cutting - push_) * Math.min(1, dt * 9);
  frameHands(); if (saw.group.visible) saw.pose(time, dt, rev, push_, b); sawSound(saw.group.visible ? 1 : 0, rev, cutting);
}
// on an upright screen the hands are moved in from the right edge, and the axe comes to the middle when it lands
function frameHands() {
  if (!upright()) { vmCam.position.set(0, 0, 0); return; }
  if (shoulder.visible) vmCam.position.set(.07, .03, .10); else if (saw.group.visible) vmCam.position.set(.10, .05, .24);
  else vmCam.position.set(.17 - .17 * (swingT < 0 ? 0 : key(Math.min(1, swingT), [[0, 0], [.2, 0], [HIT, 1], [.52, 1], [1, 0]])), -.02, .16);
}
let told = false, lift = 0, rev = 0, sawT = 0, bite = 0, push_ = 0;
function animTool(dt) {
  const dur = .66 / (S.swing * (1 + .10 * (inv.axe - 1))); if (swingT < 0 && (input.mine || S.autoMine || queued)) { swingT = 0; struck = false; queued = false; setTimeout(() => play('swing'), dur * 220); }
  let rx = 0, ry = 0, rz = 0, tz = 0, ty = 0, tx = 0;
  if (swingT >= 0) {
    swingT += dt / dur; if (!struck && swingT >= HIT) { struck = true; hit(); }
    const t = Math.min(1, swingT); rx = key(t, [[0, 0], [.26, .16], [HIT, -.30, 'in'], [.52, -.29], [1, 0]]); ry = key(t, [[0, 0], [.26, -.55], [HIT, .10, 'in'], [.52, .09], [1, 0]]); rz = key(t, [[0, 0], [.26, -.30], [HIT, .46, 'in'], [.52, .43], [1, 0]]); tx = key(t, [[0, 0], [.26, .10], [HIT, -.10, 'in'], [.52, -.09], [1, 0]]); tz = key(t, [[0, 0], [.26, .04], [HIT, -.16, 'in'], [.52, -.15], [1, 0]]); ty = key(t, [[0, 0], [.26, .02], [HIT, .12, 'in'], [.52, .12], [1, 0]]);
    if (swingT >= 1) swingT = -1;
  }
  const b = P.bob; tool.rotation.set(rx + Math.sin(time * 1.3) * .006, ry + Math.sin(b * .5) * .012, rz); tool.position.set(pivot.x + GRIP.x + tx + Math.sin(b * .5) * .010, pivot.y + GRIP.y + ty - Math.abs(Math.cos(b * .5)) * .012 + Math.sin(time * 1.3) * .003, pivot.z + GRIP.z + tz);
}

// ---------- chopping
const D = new THREE.Vector3(), shake = { t: 0 };
function rayBox(o, d, b, max) { let a = 0, z = max; for (let i = 0; i < 3; i++) { if (Math.abs(d[i]) < 1e-6) { if (o[i] < b.min[i] || o[i] > b.max[i]) return -1; continue; } let p = (b.min[i] - o[i]) / d[i], q = (b.max[i] - o[i]) / d[i]; if (p > q) [p, q] = [q, p]; a = Math.max(a, p); z = Math.min(z, q); if (a > z) return -1; } return a > 0 ? a : -1; }
function aim(max) {
  cam.getWorldDirection(D); const o = cam.position.toArray(), d = D.toArray(); let best = forest.raycast(o, d, max), t = best ? best.t : max, kind = best ? 'tree' : null;
  for (let s = .2; s < t; s += .08) if (o[1] + d[1] * s < groundH(o[0] + d[0] * s, o[2] + d[2] * s)) { t = s; kind = 'ground'; break; }
  for (const b of shed.colliders) { const q = rayBox(o, d, b, t); if (q > 0) { t = q; kind = b.kind; } }
  return kind ? { t, kind, tree: best, p: [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t], d } : null;
}
const chipSize = () => S.power * (1 + .20 * (inv.axe - 1));
function hit(chain) {
  const h = aim(S.reach); if (!h) return false; inv.hits++; shake.t = Math.max(shake.t, chain ? .35 : 1); if (S.vibrate && native) try { native.vibrate(chain ? 8 : 18); } catch { }
  const back = [-h.d[0], .25, -h.d[2]];
  if (h.kind === 'ground') { if (!chain) play('dirt'); chips(h.p, [0, 1, 0], L.GRAVEL, chain ? 1 : 5, .6); return true; }
  if (h.kind !== 'tree') { if (!chain) play(h.kind); chips(h.p, back, L.TIMBER, chain ? 1 : 4, .6); return true; }
  const sp = h.tree.tree.sp, r = forest.chop(h.tree, chain ? .085 * S.power / DEFAULTS.power : chipSize(), P, S.oneHit, chain);
  if (r.leaf) { play('leaf'); if (r.leaf === 1) leaves(new THREE.Vector3(...h.p), .4, sp, 10); return true; }
  if (chain) { chips(h.p, [back[0], -.2, back[2]], SPECIES[sp].wood, 5, .8); if (Math.random() < .3) dust(h.p, back, 1, .6); } else { play('chop'); chips(h.p, back, SPECIES[sp].wood, 11, 1); chips(h.p, back, SPECIES[sp].bark, 5, 1); dust(h.p, back, 2, .7); } shadowDirty = true; saveSoon();
  if (r.broke === 'fall') { inv.felled++; play('crack'); setTimeout(() => play('creak'), 250); float('Timber!', 'big'); } else if (r.broke === 'log') play('split'); return true;
}
function leaves(c, r, sp, n = 26) { const l = SPECIES[sp].leaf; for (let i = 0; i < n; i++) chips([c.x + rnd(r * .7), c.y + rnd(r * .5), c.z + rnd(r * .7)], [0, .3, 0], l, 1, .8); }
function thud(c, t, b) { play('thud'); const d = Math.hypot(c.x - P.x, c.z - P.z); shake.t = Math.max(shake.t, 4.5 * Math.max(.15, 1 - d / 30)); for (let y = 1; y < t.H; y += 1.1) { const p = new THREE.Vector3(0, y, 0).applyMatrix4(b.g.matrixWorld); dust([p.x, groundH(p.x, p.z) + .1, p.z], [rnd(1), .3, rnd(1)], 3, 2.2); } if (S.vibrate && native) try { native.vibrate(90); } catch { } shadowDirty = true; saveSoon(); }
function cutDone(good, short) { if (good) { float(good > 1 ? good + ' logs cut' : 'Log cut', 'big'); play('pick'); } else if (short) float('Too short to count (' + short.toFixed(1) + ' m)', 'wood'); }
function buy(price, f) { if (inv.money < price) { float('You need $' + price, 'wood'); play('click'); return; } inv.money -= price; f(); hud(); save(); }
const sharpen = () => { const c = COST[inv.axe]; if (c) buy(c, () => { inv.axe++; play('sharpen'); float('Axe level ' + inv.axe, 'big'); }); };
const buySaw = () => { if (!inv.saw) buy(SAW_PRICE, () => { inv.saw = true; inv.tool = 'saw'; play('cash'); float('You bought the chainsaw', 'big'); }); };
const swapTool = () => { inv.tool = inv.tool === 'saw' ? 'axe' : 'saw'; swingT = -1; play('click'); hud(); saveSoon(); };

// ---------- the sawmill
const far = (x = P.x) => 1 / (1 + Math.hypot(Math.max(0, Math.abs(P.x - x) - 1), P.z + 6.7) * .16), millEvents = { chips, dust, dirty() { shadowDirty = true; }, play(k) { if (!ready || Math.hypot(P.x, P.z) < 35) play(k); }, smoke(p) { puffs.push({ x: p.x, y: p.y, z: p.z, vx: .35 + rnd(.15), vy: 1.0 + Math.random() * .3, vz: rnd(.2), s: .5, t: 0, l: 3.4, g: 1.1 }); while (puffs.length > 90) puffs.shift(); }, blocked() { play('alarm'); float('No room beside the machine. Take the goods away.', 'wood'); }, made(k) { if (flat(k)) inv.sawn += 5; hud(); saveSoon(); shadowDirty = true; }, bark() { pel.addBark(1 / 8); }, bag() { hud(); saveSoon(); shadowDirty = true; }, board() { inv.sawn++; if (mill.full) { play('alarm'); float('The pallet is full. Move it to go on.', 'wood'); } hud(); saveSoon(); shadowDirty = true; } };
const anyWood = () => [0, 0, 1, 1, 2, 3][Math.floor(Math.random() * 6)];
const loadLog = (sp = anyWood()) => { if (!mill.own) { float('Buy the debarker at the computer first', 'wood'); return false; } if (mill.queued() < 4 && !mill.topClear()) { float('Let the log roll down first', 'wood'); return false; } if (!mill.load(sp)) { float('The log deck is full', 'wood'); play('click'); return false; } if (!mill.on) float('Start the mill at the lever', 'wood'); hud(); saveSoon(); return true; };
function setupYard() {
  yard = new Yard(mat, mill.green, mill.red, mill, shed.colliders, { play: millEvents.play, arrived() { shadowDirty = true; hud(); }, gone() { shadowDirty = true; hud(); }, paid }); mill.yard = pel.yard = yard; scene.add(yard.group); let old = 0;
  if (saved.inv && !(saved.v >= 5)) inv.own = KEEP_OLD_MILL ? ALL : 0; inv.own = clamp(Math.round(inv.own) || 0, 0, ALL); inv.orders = (Array.isArray(inv.orders) ? inv.orders : []).filter(goodOrder); inv.offers = (Array.isArray(inv.offers) ? inv.offers : []).filter(goodOrder);
  try {
    inv.plant = inv.plant & 63; if (saved.v >= 3) { yard.load(saved.yard, saved.v); old = saved.pal; }
    else { const i = saved.inv || {}, b = (saved.mill && saved.mill.boards) || 0; old = Math.min(PALLET.size - 1, b); inv.money = Math.max(0, b - old) * 6; for (let k = 0; k < Math.min(RACK_MAX, Math.floor((i.wood || 0) / 3)); k++) yard.store([LOG_K, k % 3 === 2 ? 1 : 0]); }      // wood and boards from before logs and money existed
    if (inv.own >= ALL) mill.setPallet(yard.pallet(unpack(old))); mill.setOwn(inv.own); mill.restore(saved.mill); pel.setOwn(inv.plant, inv.own); if (pel.next) { const l = unpack(saved.bags).filter(q => q[0] === BAG).slice(0, BAGS), p = pel.next.p; p.list = l; pel.setPallet(p); } pel.restore(saved.pellets);
    if (saved.v < 7 && inPlant(P.x, P.z, .4)) P.z = -13.5;      // the second shed is new here
  } catch (e) { log('ERROR Saved sawmill could not be read: ' + e.message); mill.setOwn(inv.own); }
  delete inv.wood; const c = inv.carry; if (c === 0 || c === 1) inv.carry = { k: LOG_K, sp: [c] }; else if (!c || !KINDS[c.k] || !Array.isArray(c.sp) || !c.sp.length || !c.sp.every(s => WOODS[s])) inv.carry = null; stockOffers();
}
// ---------- the ATV and its wagon
function setupAtv() {
  atv = new Atv(mat, (k, sp) => mill.geo(k, sp), shed.colliders, forest, yard, hands, { play: millEvents.play, dust, dirty() { shadowDirty = true; }, changed() { hud(); saveSoon(); } }); scene.add(atv.group);
  try { atv.restore(saved.atv); } catch (e) { log('ERROR Saved ATV could not be read: ' + e.message); } atv.setOwn(!!inv.atv); if (inv.atv) for (let i = 0; i < 4; i++) atv.push(P, RAD);
}
function setAtv(v) { inv.atv = v; if (v) { atv.load = []; atv.draw(); atv.setOwn(true); atv.place(PARK.x, PARK.z, PARK.h); } else { if (atv.riding) getOff(); atv.setOwn(false); } hud(); save(); }
function buyAtv() { if (!inv.atv) buy(ATV_PRICE, () => { setAtv(true); play('cash'); }); }
function callAtv() { if (!inv.atv) return; if (atv.riding) getOff(); atv.place(PARK.x, PARK.z, PARK.h); play('pick'); save(); }
function getOn() { atv.ride(true); P.yaw = atv.h - Math.PI / 2; P.pitch = -.12; P.vx = P.vy = P.vz = 0; input.mine = false; play('truck'); hud(); saveSoon(); }
function getOff() {        // to the left if there is room, otherwise to the right
  atv.ride(false); let best = null; for (const s of [-1.0, 1.0, -1.25, 1.25]) { const q = atv.beside(s); Object.assign(P, q); for (let i = 0; i < 6; i++) collide(); const d = Math.hypot(P.x - q.x, P.z - q.z); if (!best || d < best.d - .1) best = { d, x: P.x, z: P.z }; } P.x = best.x; P.z = best.z; P.y = floorAt(P.x, P.z) + .05; P.vx = P.vy = P.vz = 0; play('step'); hud(); saveSoon();
}
// what can be moved between the wagon and the place it stands at, all in one go
function wagonJob() {
  if (atv.job) return ['Wait a moment', '', false, () => play('click')]; const C = atv.cart_, d = q => Math.hypot(q.x - C.x, q.z - C.z), names = { log: 'logs', plank: 'planks', bag: 'bags' }, go = (sound, f) => () => { play('pick'); atv.start(() => { const r = f(); if (r) { play(sound); shadowDirty = true; } return r; }); };
  if (atv.n) {
    const q = atv.load[0], s = atv.sort, money = '$' + worth(atv.load), all = 'Unload the ' + names[s] + ' in the selling bay';
    if (s !== 'log' && d(BAY.pal) < 4.8) return yard.locked ? ['Wait for the crane', '', false, () => play('click')] : !yard.fitsOn(yard.bpal, [q]) ? ['Bags and planks do not go on one pallet', '', false, () => play('click')] : !yard.room(yard.bpal, [q]) ? ['The bay is full', '', false, () => play('click')] : [all, money, true, go(s === 'bag' ? 'thunk' : 'plank', () => { if (!atv.n || yard.locked || !yard.room(yard.bpal, [atv.load[atv.n - 1]])) return false; yard.add(yard.bpal, atv.pop()); return true; })];
    if (s === 'log' && d(BAY.bunk) < 4.8) return yard.locked ? ['Wait for the crane', '', false, () => play('click')] : yard.bunk.length >= BUNK_MAX ? ['The bay is full', '', false, () => play('click')] : [all, money, true, go('wood', () => { if (!atv.n || yard.locked || yard.bunk.length >= BUNK_MAX) return false; yard.bunk.push(atv.pop()); yard.drawBunk(); return true; })];
    if (s === 'log' && d(SPOT.rack) < 4.6 && yard.rack.length < RACK_MAX) return ['Unload the logs on the rack', yard.rack.length + '/' + RACK_MAX, true, go('wood', () => atv.n > 0 && yard.rack.length < RACK_MAX && yard.store(atv.pop()))];
  }
  let best = 4.8, r = null; const from = (at, l, take) => { const k = d(at); if (k < best && l.length && atv.space(l[l.length - 1][0]) > 0) { best = k; const s = sort(l[l.length - 1][0]); r = ['Load the ' + names[s] + ' on the wagon', Math.min(l.length, atv.space(l[0][0])) + '', true, go(s === 'plank' ? 'plank' : s === 'bag' ? 'thunk' : 'wood', () => l.length > 0 && atv.space(l[l.length - 1][0]) > 0 && atv.add(take()))]; } };
  for (const p of [...yard.pallets, mill.pal, pel.pal]) if (p) from(p.g.position, p.list, () => { const q = p.list.pop(); yard.fill(p); return q; }); for (const o of mill.outs) from(o, o.list, () => mill.take(o)); return r;
}
// ---------- buying machines, and orders
let nextOffers = 0;
function stockOffers() { while (inv.offers.length < 4) inv.offers.push(makeOrder(inv.own, [...inv.offers, ...inv.orders], pel.ready)); }
function setOwn(n) { inv.own = n; mill.setOwn(n); if (n) mill.pose(); pel.setOwn(inv.plant, n); shadowDirty = true; hud(); save(); }
function buyMachine(i) { const m = MACHINES[i]; if (i !== mill.own) return; buy(m.price, () => { setOwn(i + 1); inv.offers = []; stockOffers(); play('cash'); }); }
function setPlant(v) { inv.plant = v; pel.setOwn(v); shadowDirty = true; hud(); save(); }
function buyPlant(i) { if (inv.plant >> i & 1) return; buy(PELLET_LINE[i].price, () => { setPlant(inv.plant | 1 << i); if (pel.ready) { inv.offers = []; stockOffers(); } play('cash'); }); }
function togglePlant() { if (!pel.own) return; pel.setOn(!pel.on); saveSoon(); }
function setMake(k) { mill.make = k; play('click'); hud(); saveSoon(); }
function takeOrder(i) { if (inv.orders.length >= 3) return; inv.orders.push(...inv.offers.splice(i, 1)); stockOffers(); play('pick'); hud(); save(); }
function callTruck(pieces, order) { if (!yard.roadClear() || atv.onRoad) { float('Move the ' + (atv.onRoad ? 'ATV' : 'pallet') + ' off the road first', 'wood'); play('click'); return; } play('bell'); yard.sell(pieces, order, P); float('The truck is on its way', 'big'); shadowDirty = true; hud(); save(); }
function paid(v) { inv.money += v.pay; if (v.order) { const i = inv.orders.findIndex(o => o.id === v.order.id); if (i >= 0) inv.orders.splice(i, 1); } millEvents.play('cash'); float('+$' + v.pay, 'big'); hud(); save(); }
function toggleMill() { mill.setOn(!mill.on); hud(); saveSoon(); }
const wood = (k, sp) => loose(k) ? '' : WOODS[sp], single = c => [c.k, c.sp[0]], what = c => cap(nameOf(c.k, c.sp.every(s => s === c.sp[0]) ? c.sp[0] : -1, c.sp.length)), lifted = c => { inv.carry = c; lift = 0; play('wood'); shadowDirty = true; hud(); saveSoon(); }, emptied = () => { inv.carry = null; play('thunk'); shadowDirty = true; hud(); saveSoon(); };
function dropLog() { const x = P.x - Math.sin(P.yaw) * 1.1, z = P.z - Math.cos(P.yaw) * 1.1; yard.drop(inv.carry, x, z, P.yaw); emptied(); }
function grabPallet(p) { if (p === pel.pal) pel.newPallet(); if (p === mill.pal) { mill.newPallet(yard.pallet()); } yard.grab(p, P); play('wood'); hud(); saveSoon(); }
// what the action button does right now: [name, text, price or detail, allowed, action, second action]
function actions() {
  const d = (a, r) => { const q = Math.hypot(P.x - a.x, P.z - a.z); return q < r ? q * (1.35 + (Math.sin(P.yaw) * (a.x - P.x) + Math.cos(P.yaw) * (a.z - P.z)) / (q || 1)) : 1e9; };       // near things win, and things in front win over things behind
  let best = 1e8, r = null; const c = (a, rad, f) => { const q = d(a, rad); if (q < best) { const v = f(); if (v) { best = q; r = v; } } }, no = t => [t, '', false, () => play('click')];
  if (atv.riding) { if (Math.abs(atv.v) > .7) return null; const j = wagonJob(), off = ['Get off the ATV', '', true, getOff]; return j ? [...j, off] : off; }
  if (inv.carry !== null) {
    const C = inv.carry, one = C.sp.length === 1, pals = [...yard.pallets, ...[mill.pal, pel.pal].filter(Boolean)], it = one ? 'the ' + KINDS[C.k][0] : 'the planks', down = ['Put ' + it + ' down', '', true, dropLog];
    if (inv.atv && !atv.job && sort(C.k)) c(atv.cart_, 2.7, () => atv.n && atv.sort !== sort(C.k) ? no('Only one kind of goods on the wagon') : atv.space(C.k) < C.sp.length ? no('The wagon is full') : ['Put ' + it + ' on the wagon', atv.n + '/' + HOLD[sort(C.k)], true, () => { for (const s of C.sp) atv.add([C.k, s]); emptied(); }, flat(C.k) && atv.n && atv.load[atv.n - 1][0] === C.k && C.sp.length < ARMFUL ? ['Take one more', C.sp.length + '/' + ARMFUL, true, () => { C.sp.push(atv.pop()[1]); play('plank'); hud(); saveSoon(); }] : down]);
    if (loose(C.k) || C.k <= BEAM) {
      if (C.k !== BAG && C.k !== DUST_SACK) c(SPOT.feed, 2.4, () => !pel.has(0) ? pel.own ? no('Buy the wood chipper at the computer first') : null : pel.room() ? ['Put ' + it + ' in the chipper', '', true, () => { if (pel.put(C.k, C.sp[0])) emptied(); if (!pel.on) float('Start the pellet line at the cabinet', 'wood'); }, down] : no('The feed belt is full'));
      if (C.k === DUST_SACK) c(SPOT.tip, 2.5, () => !pel.has(2) ? pel.own ? no('Buy the dryer at the computer first') : null : pel.meal <= 6 ? ['Tip the sawdust in the dryer', '', true, () => { if (pel.tip()) { dust([SPOT.tip.x, 1.0, SPOT.tip.z], [0, .4, .3], 5, 1.4); emptied(); } if (!pel.on) float('Start the pellet line at the cabinet', 'wood'); }, down] : no('The dryer hopper is full'));
    }
    if (onPallet(C.k)) {
      const onto = (p, name) => () => !yard.fitsOn(p, C.sp.map(s => [C.k, s])) ? no('Bags and planks do not go on one pallet') : !yard.room(p, C.sp.map(s => [C.k, s])) ? no('The pallet is full') : ['Put ' + it + ' ' + name, p.n + '/' + (C.k === BAG ? BAGS : PALLET.max), true, () => { yard.add(p, ...C.sp.map(s => [C.k, s])); emptied(); }, more(p.list, () => { p.list.pop(); yard.fill(p); }) || down];
      // take more planks of the same finish until the arms are full
      const more = (l, f) => { const q = l[l.length - 1]; return q && C.k !== BAG && q[0] === C.k && C.sp.length < ARMFUL ? ['Take one more', C.sp.length + '/' + ARMFUL, true, () => { C.sp.push(q[1]); f(); play('plank'); hud(); saveSoon(); }] : null; };
      c(BAY.pal, 2.9, () => yard.locked ? no('Wait for the crane') : onto(yard.bpal, 'in the selling bay')());
      for (const p of pals) if (p !== mill.pal || p.n) c(p.g.position, p === pel.pal ? 3.1 : 2.4, p === mill.pal ? () => { const m = more(p.list, () => { p.list.pop(); yard.fill(p); }); return m && [...m, down]; } : onto(p, 'on the pallet'));
      for (const o of mill.outs) if (!o.logs && o.list.length) c(o, 2.4, () => { const m = more(o.list, () => mill.take(o)); return m && [...m, down]; });
    } else if (C.k <= BEAM) {
      if (C.k === LOG_K) c(SPOT.deck, 2.7, () => !mill.own ? no('Buy the debarker at the computer first') : mill.queued() < 4 ? ['Put the log on the log deck', '', true, () => { if (loadLog(C.sp[0])) emptied(); }, down] : no('The log deck is full'));
      c(SPOT.rack, 2.6, () => yard.rack.length < RACK_MAX ? ['Put ' + it + ' on the rack', yard.rack.length + '/' + RACK_MAX, true, () => { yard.store(single(C)); emptied(); }, down] : no('The rack is full'));
      c(BAY.bunk, 2.9, () => yard.locked ? no('Wait for the crane') : yard.bunk.length < BUNK_MAX ? ['Put ' + it + ' in the selling bay', yard.bunk.length + '/' + BUNK_MAX, true, () => { yard.bunk.push(single(C)); yard.drawBunk(); emptied(); }, down] : no('The selling bay is full'));
    }
    return r || down;
  }
  if (yard.push) return !yard.nearBay() ? ['Put the pallet down', '', true, () => { yard.release(); play('thunk'); hud(); saveSoon(); }] : yard.locked ? no('Wait for the crane') : !yard.room(yard.bpal, yard.push.list) ? no('The bay already has ' + yard.bpal.n + (yard.bpal.bags ? ' bags' : ' planks')) : ['Put the pallet in the selling bay', '$' + worth(yard.push.list), true, () => { yard.deliver(); play('thunk'); hud(); save(); }];
  if (inv.atv) { c(atv.seat, 2.0, () => ['Drive the ATV', '', true, getOn]); if (!atv.job) c(atv.cart_, 2.7, () => { const j = wagonJob(), q = atv.load[atv.n - 1], t = q && ['Take a ' + (q[0] === BAG ? 'bag' : KINDS[q[0]][0]) + ' off the wagon', wood(...q), true, () => { const g = atv.pop(); lifted({ k: g[0], sp: [g[1]] }); }]; return j ? [...j, t] : t; }); }
  for (const o of yard.loose) c(o, 2.3, () => ['Pick up ' + (o.c.sp.length > 1 ? 'the planks' : 'the ' + KINDS[o.c.k][0]), wood(o.c.k, o.c.sp[0]), true, () => lifted(yard.take(o))]); if (forest.active.length) for (const o of logsNow) if (o.b.t.bodies && o.b.t.bodies.includes(o.b)) c(o.p, 2.3, () => ['Pick up the log', WOODS[o.sp], true, () => { forest.remove(o.b); logsNow = forest.logs(); lifted({ k: LOG_K, sp: [o.sp] }); }]);
  const plank = (l, f) => { const q = l[l.length - 1]; return ['Take a ' + (q[0] === BAG ? 'bag' : 'plank'), wood(...q), true, () => { f(); lifted({ k: q[0], sp: [q[1]] }); }]; };
  for (const p of [...yard.pallets, ...[mill.pal, pel.pal].filter(p => p && p.n)]) c(p.g.position, 3.1, () => { const m = ['Move the pallet', p.n + (p === mill.pal ? '/' + PALLET.size : p === pel.pal ? '/' + BAGS : '') + (p.bags ? ' bags' : ' planks'), true, () => grabPallet(p)]; return p.n ? [...m, plank(p.list, () => { p.list.pop(); yard.fill(p); })] : m; });
  for (const o of mill.outs) if (o.list.length) c(o, 2.5, () => { const q = o.logs ? o.list[0] : o.list[o.list.length - 1]; return o.logs ? ['Take the ' + KINDS[q[0]][0], WOODS[q[1]], true, () => { const [k, sp] = mill.take(o); lifted({ k, sp: [sp] }); }] : plank(o.list, () => mill.take(o)); });
  if (yard.rack.length) c(SPOT.rack, 2.4, () => { const [k, sp] = yard.rack[yard.rack.length - 1]; return ['Take a ' + KINDS[k][0] + ' from the rack', WOODS[sp], true, () => { yard.unstore(); lifted({ k, sp: [sp] }); }]; });
  if (yard.bunk.length && !yard.locked) c(BAY.bunk, 2.4, () => { const [k, sp] = yard.bunk[yard.bunk.length - 1]; return ['Take a ' + KINDS[k][0] + ' back', WOODS[sp], true, () => { yard.bunk.pop(); yard.drawBunk(); lifted({ k, sp: [sp] }); }]; });
  if (yard.bpal.n && !yard.locked) c(BAY.pal, 2.4, () => { const [n, w, y, f] = plank(yard.bpal.list, () => { yard.bpal.list.pop(); yard.fill(yard.bpal); }); return [n + ' back', w, y, f]; });
  if (mill.own && pel.bark >= .25) c(SPOT.bark, 2.0, () => ['Take a sack of bark', Math.floor(pel.bark * 4 + .01) + ' left', true, () => { pel.addBark(-.25); lifted({ k: BARK_SACK, sp: [0] }); }]);
  if (mill.own >= 5 && mill.sawdust >= .25) c(SPOT.dust, 2.0, () => ['Take a sack of sawdust', Math.floor(mill.sawdust * 4 + .01) + ' left', true, () => { mill.fill(mill.sawdust - .25); lifted({ k: DUST_SACK, sp: [0] }); }]);
  c(SPOT.pellets, 2.0, () => !pel.own ? no('Buy pellet machines at the computer first') : [pel.on ? 'Stop the pellet line' : 'Start the pellet line', '', true, togglePlant]);
  c(SPOT.call, 2.2, bell);
  c(SPOT.pc, 1.9, () => ['Use the computer', '', true, () => { office.open(); paused = true; input.mine = false; play('click'); }]);
  c(SPOT.lever, 2.2, () => !mill.own ? no('Buy the debarker at the computer first') : [mill.on ? 'Stop the sawmill' : 'Start the sawmill', '', true, toggleMill, mill.own > 1 ? ['Making ' + KINDS[mill.last][1], 'Change', true, () => setMake(mill.last % Math.min(5, mill.own) + 1)] : null]);
  c(shed.bench, 2.7, () => { const k = COST[inv.axe]; return [k ? 'Sharpen axe to level ' + (inv.axe + 1) : 'Axe is as sharp as it gets', k ? '$' + k : '', !!k && inv.money >= k, sharpen, inv.saw ? null : ['Buy chainsaw', '$' + SAW_PRICE, inv.money >= SAW_PRICE, buySaw]]; });
  return r;
}
// at the bell: send a finished order, or sell what no order needs
function bell() {
  if (yard.truck.busy) return ['The truck is here', '', false, () => play('click')]; const g = yard.goods(); if (!g.length) return ['Put goods in the bay to sell them', '', false, () => play('click')];
  const o = inv.orders.find(o => yard.forOrder(o).length >= o.n), rest = yard.spare(inv.orders), all = rest.length ? rest : g, sell = ['Sell ' + (rest.length && rest.length < g.length ? 'the rest' : 'everything') + ' (' + all.length + ')', '$' + worth(all.map(q => q.q)), true, () => callTruck(all)];
  return o ? ['Send the order: ' + nameOf(o.k, o.sp, o.n), '$' + o.pay, true, () => callTruck(yard.forOrder(o), o), sell] : rest.length || !inv.orders.length ? sell : ['Order not complete yet', '', false, () => play('click'), sell];
}
let act = null, actKey = '', logsNow = [], scanT = 0; const useNow = () => { if (act) act[3](); }, useTwo = () => { if (act && act[4]) act[4][3](); };
function scan(dt) {        // a few times a second: refresh the action button and colour the cutting line you aim at
  if ((scanT -= dt) > 0) return; scanT = .09; logsNow = forest.active.length ? forest.logs() : []; if (forest.lying) { const h = !busy() && aim(S.reach); h && h.tree && h.tree.body && h.tree.body.lines.length ? forest.highlight(h.tree.body, h.tree.l.y) : forest.highlight(null, 0); }
  act = actions(); const k = act ? act.slice(0, 3).join('|') + (act[4] ? act[4].slice(0, 3).join('|') : '') : ''; if (k !== actKey) { actKey = k; const f = (id, a) => { $(id).style.display = a ? 'flex' : 'none'; if (a) { $(id + 't').textContent = a[0]; $(id + 'c').textContent = a[1]; $(id).classList.toggle('no', !a[2]); } }; f('use', act); f('buy', act && act[4]); }
}

// ---------- debris
const pools = {}, bits = []; let puff, puffs = [];
function buildParticles() {
  for (const l of [L.WOOD, L.BARK, L.BIRCH, L.TIMBER, L.GRAVEL, L.PINE, L.LEAVES, L.OBARK, L.LBARK, L.OWOOD, L.LWOOD, L.OLEAF, L.LNEEDLE]) { let g = new THREE.IcosahedronGeometry(1, 0); const q = g.attributes.position, j = {}; for (let i = 0; i < q.count; i++) { const k = [q.getX(i), q.getY(i), q.getZ(i)].map(v => v.toFixed(2)).join(); j[k] = j[k] || .65 + Math.random() * .7; q.setXYZ(i, q.getX(i) * j[k] * 1.2, q.getY(i) * j[k] * .8, q.getZ(i) * j[k]); } g.computeVertexNormals(); const n = q.count, u = new Float32Array(n * 2), d = new Float32Array(n * 3); for (let i = 0; i < n; i++) { u[i * 2] = q.getX(i) * .25; u[i * 2 + 1] = (q.getY(i) + q.getZ(i)) * .25; d.set([l, 1, 1.05], i * 3); } const m = new THREE.InstancedMesh(buildGeo(q.array, g.attributes.normal.array, u, d), mat, 150); m.count = 0; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; scene.add(m); pools[l] = m; }
  const n = 90, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('a', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  puff = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { col: { value: new THREE.Color() }, H: { value: 500 } }, vertexShader: 'attribute vec2 a; varying float o; uniform float H; void main(){ o=a.y; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=min(400.,a.x*H/max(.2,-p.z)); }', fragmentShader: 'varying float o; uniform vec3 col; void main(){ float d=length(gl_PointCoord-.5)*2.; float k=smoothstep(1.,.0,d); if(o*k<.004) discard; gl_FragColor=vec4(col,o*k*k);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); puff.frustumCulled = false; scene.add(puff);
}
const rnd = a => (Math.random() - .5) * 2 * a;
function chips(p, n, l, c, f) { for (let i = 0; i < c; i++) bits.push({ l, x: p[0] + n[0] * .12 + rnd(.1), y: p[1] + n[1] * .12 + rnd(.1), z: p[2] + n[2] * .12 + rnd(.1), lf: l === L.PINE || l === L.LEAVES || l === L.OLEAF || l === L.LNEEDLE, vx: n[0] * 2.2 * f * Math.random() + rnd(1.5) * f, vy: n[1] * 1.5 + 1 + Math.random() * 1.8 * f, vz: n[2] * 2.2 * f * Math.random() + rnd(1.5) * f, s: .014 + Math.random() ** 2 * .055, r: Math.random() * 6, w: rnd(12), t: 1.6 + Math.random() * 2.2 }); while (bits.length > 420) bits.shift(); }
function dust(p, n, c, f = 1) { for (let i = 0; i < c; i++) puffs.push({ x: p[0] + n[0] * .15 + rnd(.12 * f), y: p[1] + n[1] * .15 + rnd(.12 * f), z: p[2] + n[2] * .15 + rnd(.12 * f), vx: n[0] * .5 * f + rnd(.3 * f), vy: .15 + Math.random() * .3, vz: n[2] * .5 * f + rnd(.3 * f), s: (.22 + Math.random() * .25) * f, t: 0, l: .8 + Math.random() * .9 }); while (puffs.length > 90) puffs.shift(); }
const mm = new THREE.Matrix4(), qq = new THREE.Quaternion(), pp = new THREE.Vector3(), sv = new THREE.Vector3(), ax = new THREE.Vector3(.5, .7, .5).normalize();
function animBits(dt) {
  const c = {}; for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.t -= dt; if (b.t <= 0) { bits.splice(i, 1); continue; } if (b.lf) { b.vy = Math.max(-1.3, b.vy - 4 * dt); b.vx += Math.sin(time * 3 + b.w) * dt * 1.5; } else b.vy -= 9.8 * dt; const nx = b.x + b.vx * dt, ny = b.y + b.vy * dt, nz = b.z + b.vz * dt; if (ny - b.s * .5 < groundH(nx, nz)) { b.vx *= .45; b.vz *= .45; b.vy = Math.abs(b.vy) > .8 ? -b.vy * .3 : 0; b.w *= .4; } else { b.x = nx; b.y = ny; b.z = nz; b.r += b.w * dt; } }
  for (const l in pools) pools[l].count = 0; for (const b of bits) { const m = pools[b.l], i = m.count; if (i >= 150) continue; m.setMatrixAt(i, mm.compose(pp.set(b.x, b.y, b.z), qq.setFromAxisAngle(ax, b.r), sv.setScalar(b.s * Math.min(1, b.t * 3)))); m.count++; } for (const l in pools) if (pools[l].visible = pools[l].count > 0) pools[l].instanceMatrix.needsUpdate = true;
  const q = puff.geometry.attributes.position, a = puff.geometry.attributes.a; puffs = puffs.filter(d => (d.t += dt) < d.l); puffs.forEach((d, i) => { d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.vx *= 1 - 1.5 * dt; d.vz *= 1 - 1.5 * dt; q.setXYZ(i, d.x, d.y, d.z); a.setXY(i, d.s * (1 + d.t * (d.g || 2.2)), (d.g ? .34 : .26) * (1 - d.t / d.l)); }); puff.geometry.setDrawRange(0, puffs.length); q.needsUpdate = a.needsUpdate = true;
}

// ---------- player
const RAD = .27, STEP = .62;
function floorAt(x, z) { let h = groundH(x, z); const l = Math.max(forest.floor(x, z, P.y), yard.floor(x, z, P.y)); if (l > h && l < P.y + STEP + .15) h = l; for (const b of shed.colliders) if (x > b.min[0] - .1 && x < b.max[0] + .1 && z > b.min[2] - .1 && z < b.max[2] + .1 && b.max[1] < P.y + STEP && b.max[1] > h) h = b.max[1]; return h; }
function collide() {
  forest.push(P); atv.push(P, RAD); npc.push(P, RAD);
  if (yard.push && yard.push.lag >= 1) { const cx = P.x - Math.sin(P.yaw) * 1.95, cz = P.z - Math.cos(P.yaw) * 1.95; for (const b of shed.colliders) { if (b.max[1] < .3 || b.min[1] > 1) continue; const dx = cx - clamp(cx, b.min[0], b.max[0]), dz = cz - clamp(cz, b.min[2], b.max[2]), d = Math.hypot(dx, dz); if (d < .7 && d > 1e-4) { P.x += dx / d * (.7 - d); P.z += dz / d * (.7 - d); } } }      // the pallet in front bumps into things too
  for (const b of shed.colliders) { if (P.y + STEP > b.max[1] || P.y + 1.7 < b.min[1]) continue; const cx = clamp(P.x, b.min[0], b.max[0]), cz = clamp(P.z, b.min[2], b.max[2]), dx = P.x - cx, dz = P.z - cz, d = Math.hypot(dx, dz); if (d < RAD) { if (d > 1e-4) { P.x += dx / d * (RAD - d); P.z += dz / d * (RAD - d); } else { const e = [P.x - b.min[0], b.max[0] - P.x, P.z - b.min[2], b.max[2] - P.z], i = e.indexOf(Math.min(...e)); if (i === 0) P.x = b.min[0] - RAD; if (i === 1) P.x = b.max[0] + RAD; if (i === 2) P.z = b.min[2] - RAD; if (i === 3) P.z = b.max[2] + RAD; } } }
}
function move(dt) {
  if (atv.riding && S.fly) getOff();
  if (atv.riding) { const k = input.keys, mx = clamp(input.mx + ((k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0)), -1, 1), my = clamp(input.my + ((k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0)), -1, 1); if (atv.v || mx || my) saveSoon(); P.yaw += atv.drive(dt, mx, my, S.atvSpeed); atv.update(dt, P); Object.assign(P, atv.seat, { y: atv.car.position.y, vx: 0, vy: 0, vz: 0, ground: true }); return; }
  atv.update(dt, P);
  const k = input.keys; let mx = input.mx + ((k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0)), my = input.my + ((k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0)); const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
  const s = Math.sin(P.yaw), c = Math.cos(P.yaw), sp = S.speed * (S.fly ? 2.6 : inv.carry !== null ? .72 : yard.push ? .62 : 1);
  if (S.fly) { const cp = Math.cos(P.pitch), sp2 = Math.sin(P.pitch); P.x += (c * mx - s * my * cp) * sp * dt; P.z += (-s * mx - c * my * cp) * sp * dt; P.y += (my * sp2 + (input.jump || k.Space ? 1 : 0) - (input.down || k.ShiftLeft ? 1 : 0)) * sp * dt; P.vx = P.vy = P.vz = 0; P.ground = false; P.y = Math.max(P.y, groundH(P.x, P.z) - .5); }
  else {
    const tx = (c * mx - s * my) * sp, tz = (-s * mx - c * my) * sp, a = Math.min(1, dt * (P.ground ? 12 : 3)); P.vx += (tx - P.vx) * a; P.vz += (tz - P.vz) * a; if (P.ground && (input.jump || k.Space)) { P.vy = S.jump; P.ground = false; }
    const n = Math.max(1, Math.ceil(Math.hypot(P.vx, P.vz) * dt / .15)); for (let i = 0; i < n; i++) { P.x += P.vx * dt / n; P.z += P.vz * dt / n; collide(); }
    const f = floorAt(P.x, P.z); P.vy = Math.max(-25, P.vy - S.gravity * dt); P.y += P.vy * dt; if (P.y <= f || (P.ground && P.vy <= 0 && P.y - f < .3)) { P.y += clamp(f - P.y, -dt * 5, dt * 5); if (P.y < f - .7) P.y = f; P.vy = 0; P.ground = true; } else P.ground = false;
    const v = Math.hypot(P.vx, P.vz); if (P.ground && v > .4) { P.bob += v * dt * 3.4; P.step += v * dt; if (P.step > 1.75) { P.step = 0; play('step'); } }
  }
  const r = Math.hypot(P.x, P.z); if (r > EDGE) { P.x *= EDGE / r; P.z *= EDGE / r; } if (!Number.isFinite(P.x + P.y + P.z)) { log('Position was lost, returned to the start'); teleport('start'); }
}
function teleport(w) { if (atv.riding) getOff(); const n = forest.near({ x: 40, z: -30 }, 1)[0], t = { start: START, bench: [shed.bench.x, 0, shed.bench.z + 1.5, 0, -.35], saw: [-6.2, 0, -3.0, .1, -.25], deck: [SPOT.deck.x, 0, SPOT.deck.z + 1.1, 0, -.15], rack: [SPOT.rack.x, 0, SPOT.rack.z + 1, 0, -.1], bay: [10.6, 0, 3.6, 3.14, -.05], office: [SPOT.pc.x - 1.0, 0, SPOT.pc.z, -1.57, -.25], truck: [3.6, 0, 6.4, -2.1, .02], hut: [HUT.x + 1.9, 0, HUT.door, 1.35, -.12], lever: [1.6, 0, -2.6, 0, -.2], pellets: [-1.0, 0, -13.6, 0, -.08], stacker: [11.2, 0, -5.4, 1.2, -.25], npc: [npc.x + Math.sin(npc.h) * 2.2, 0, npc.z + Math.cos(npc.h) * 2.2, npc.h, -.05], atv: [atv.seat.x - .2, 0, atv.seat.z + 1.5, 0, -.3], forest: n ? [n.x + 1.7, 0, n.z + 1.7, .785, 0] : [40, 0, -30, 0, 0] }; [P.x, P.y, P.z, P.yaw, P.pitch] = t[w]; P.y = groundH(P.x, P.z) + .05; P.vx = P.vy = P.vz = 0; shadowDirty = true; }

// ---------- time of day
const C = h => new THREE.Color(h), mixC = (a, b, t) => C(a).lerp(C(b), t), sunDir = new THREE.Vector3();
function applyTime(env) {
  const a = (S.tod - 6) / 12 * Math.PI, el = Math.sin(a); sunDir.set(-Math.cos(a) * -.75, Math.max(el, .02) * .9 + .04, .62).normalize(); if (el < 0) sunDir.set(.35, .6, .5).normalize();
  const day = ss(-.08, .22, el), gold = ss(.55, .05, Math.abs(el)) * ss(-.15, .02, el);
  sun.color.copy(el < 0 ? C(0x8fa8d8) : mixC(0xfff0da, 0xff9a52, gold)); sun.intensity = el < 0 ? .065 * S.night * ss(0, -.12, el) : 3.7 * ss(0, .18, el); hemi.color.copy(mixC(0x35486e, 0xbdd3ee, day)); hemi.groundColor.copy(mixC(0x0c0f16, 0x8b7d66, day)); hemi.intensity = .13 * S.night * (1 - day) + 1.75 * day;
  const u = sky.material.uniforms; u.top.value.copy(mixC(0x010205, 0x2f6fb5, day)); u.hor.value.copy(mixC(0x03050a, 0xb4cbe0, day).lerp(C(0xf0a878), gold * .75)); u.cloud.value.copy(mixC(0x04060b, 0xf4f1ec, day).lerp(C(0xffb98f), gold * .7)); u.sunC.value.copy(el < 0 ? C(0x9db4e0).multiplyScalar(.26) : sun.color); u.sun.value.copy(sunDir); u.star.value = 1 - day;
  scene.fog.color.copy(u.hor.value).multiplyScalar(.94); vSun.color.copy(sun.color); vHemi.color.copy(hemi.color).lerp(C(0xb9b4aa).multiplyScalar(.06 + .94 * day), .7); vHemi.groundColor.copy(hemi.groundColor); shadowDirty = true;
  if (env) { const tc = u.top.value.clone(), g = tc.getHSL({}); u.top.value.lerp(C(0x8d9096).multiplyScalar(g.l * 1.6), .75); const s = new THREE.Scene(), m = new THREE.Mesh(new THREE.SphereGeometry(5, 16, 12), sky.material); s.add(m); const o = envRT; envRT = pm.fromScene(s, 0, .1, 20); matTool.envMap = envRT.texture; if (o) o.dispose(); m.geometry.dispose(); u.top.value.copy(tc); shineEnv(day); }
}
// what the truck's paint and chrome mirror: the sky, a row of trees and the gravel
let shineRT;
function shineEnv(day) {
  const s = new THREE.Scene(), l = .04 + .96 * day, col = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r * l, g * l, b * l), side: THREE.DoubleSide, fog: false }), own = [], add = (g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); s.add(o); own.push(g, m); };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(9, 24, 16), sky.material); s.add(dome); own.push(dome.geometry); add(new THREE.CircleGeometry(8.5, 24).rotateX(-Math.PI / 2), col(.17, .14, .105), 0, -.9, 0);
  for (let i = 0; i < 40; i++) { const a = i / 40 * 2 * Math.PI, h = 2.3 + 1.1 * Math.sin(i * 7.3), k = .7 + .5 * Math.sin(i * 3.1) ** 2; add(new THREE.ConeGeometry(.75, h, 5), col(.045 * k, .085 * k, .030 * k), Math.cos(a) * 7, h / 2 - .9, Math.sin(a) * 7); }
  const o = shineRT; shineRT = pm.fromScene(s, 0, .1, 20); yard.truck.shine(shineRT.texture); mill.shine(shineRT.texture); hut.shine(shineRT.texture); pel.shine(shineRT.texture); atv.shine(shineRT.texture); npc.mat.envMap = shineRT.texture; if (o) o.dispose(); for (const g of own) g.dispose();
}
function applySettings() {
PALLET.size = S.pallet; if (mill && yard) hud(); scene.fog.near = 30 / S.fog; scene.fog.far = S.fog < .05 ? 1e6 : 620 / S.fog; shared.uFull.value = S.fullbright ? 1 : 0; for (const m of [mat, matGrass, matDS, matLeaf]) m.wireframe = S.wire; setVolume(S.volume);
  const ms = [0, 1024, 2048][S.shadows]; sun.castShadow = ms > 0; if (ms && sun.shadow.mapSize.x !== ms) { sun.shadow.mapSize.set(ms, ms); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } shadowDirty = true;
  for (const m of plants.grass) m.count = Math.round(m.userData.full * S.grass); $('stats').style.display = S.stats ? 'block' : 'none'; $('down').style.display = S.fly ? 'flex' : 'none'; $('lamp').classList.toggle('on', S.lamp); setMarks(); setBoxes(); if (npc.shown !== S.npc) npc.show(S.npc); resize(); store.set('lumber.settings', S);
}
function setMarks() { if (marks) { scene.remove(marks); marks.geometry.dispose(); marks.material.dispose(); marks = null; } if (!S.mark) return; const p = []; for (const t of forest.trees) if (!t.bodies) p.push(t.x, t.y + 1.6, t.z); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); marks = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffc233, size: 9, sizeAttenuation: false, depthTest: false, transparent: true, fog: false })); marks.renderOrder = 5; scene.add(marks); }
function setBoxes() { if (boxes) { scene.remove(boxes); boxes = null; } if (!S.colliders) return; boxes = new THREE.Group(); for (const b of shed.colliders) boxes.add(new THREE.Box3Helper(new THREE.Box3(new THREE.Vector3(...b.min), new THREE.Vector3(...b.max)), b.kind === 'wood' ? 0xffaa33 : 0x55ccff)); scene.add(boxes); }
// the setting is the view angle across the short side of a wide screen; an upright screen sees further up and down so that it isn't too narrow
const upright = () => innerHeight > innerWidth, viewFov = () => upright() ? Math.atan(Math.tan(S.fov * Math.PI / 360) * 1.42) * 360 / Math.PI : S.fov;
function resize() { cam.fov = viewFov(); vmCam.fov = upright() ? 62 : 44;
  const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, 2) * S.scale * dynScale; renderer.setPixelRatio(pr); renderer.setSize(w, h, false); cam.aspect = vmCam.aspect = w / h; cam.updateProjectionMatrix(); vmCam.updateProjectionMatrix(); if (puff) puff.material.uniforms.H.value = h * pr / (2 * Math.tan(cam.fov * Math.PI / 360)); }

// ---------- frame
const stats = { fps: 60, ms: 16, calls: 0, tris: 0 }; let envT = 0, dynT = 0, near = 1, millShadow = 0;
function step(dt) {
  time += dt; shared.uWind.value = time; sky.material.uniforms.t.value = time; if (S.cycle) { S.tod = (S.tod + dt * 24 / 480) % 24; envT += dt; applyTime(envT > 5); if (envT > 5) envT = 0; }
  move(dt); if (forest.update(dt, P)) shadowDirty = true; if (forest.detail(P, S.treeQ)) shadowDirty = true; mill.detail(P); if (mill.update(dt, S.millSpeed, P) && P.x * P.x + P.z * P.z < 2500 && (millShadow -= dt) < 0) { millShadow = .15; shadowDirty = true; } pel.detail(P); if (pel.update(dt, S.millSpeed, P) && (millShadow -= dt) < 0) { millShadow = .15; shadowDirty = true; } plantSound(pel.pow, pel.load, 1 / (1 + Math.hypot(Math.max(0, Math.abs(P.x) - 8), P.z - PLANT.line) * .16)); if (S.autoLoad && mill.on && mill.queued() < 2) mill.load(); if (yard.update(dt, P, S.truckSpeed) && (millShadow -= dt) < 0) { millShadow = .1; shadowDirty = true; } machines(mill.pow, mill.pow * mill.cutting, far(), far(-2), mill.ang * 6.2); shake.t = Math.max(0, shake.t - dt * 5); const sh = Math.min(shake.t, 1.5);
  cam.position.set(P.x + Math.cos(P.yaw) * Math.sin(P.bob * .5) * .02, P.y + S.tall - .12 + Math.abs(Math.sin(P.bob * .5)) * .035, P.z); cam.rotation.set(P.pitch + Math.sin(time * 71) * .007 * sh, P.yaw + Math.sin(time * 83) * .006 * sh, Math.sin(time * 59) * .005 * sh); cam.updateMatrixWorld();
  if (atv.riding) { const e = atv.eye(S.tall, P.yaw); cam.position.copy(e.p); cam.rotation.x += e.pitch; cam.rotation.z += e.roll; cam.updateMatrixWorld(); } P.eye = S.tall - .12; npc.update(dt, P); atv.detail(P); atvSound(atv.rev, atv.thr);
  animHeld(dt); animBits(dt);
  hut.update(dt, P, millEvents.smoke, play); const q = cam.position, home = hut.inside(q.x, q.z), roof = inPlant(q.x, q.z, .2) ? PLANT : SHED, under = home || (roof === PLANT || inShed(q.x, q.z, .2)) && q.y < 4, lit = home ? .1 : under && !(q.z + sunDir.z / sunDir.y * 1.6 > roof.z + roof.d / 2 + .6) ? .1 : 1; sunVis += (lit - sunVis) * Math.min(1, dt * 8); ambience(time, ss(5, 7, S.tod) * ss(20, 18, S.tod));
  const dark = 1 - ss(4, 8, S.tod) * ss(20.5, 17.5, S.tod); wolf.update(dt, P, S.tod > 19 || S.tod < 5, S.wolf, S.lamp); wolf.view(cam, dt, dark, S.lamp); renderer.toneMappingExposure = 1.02;
  cam.getWorldDirection(D); const na = S.lamp ? aim(5) : null; near += (clamp((na ? na.t : 5) / 3.6, .16, 1) - near) * Math.min(1, dt * 9); lamp.position.set(q.x, q.y + .12, q.z); lamp.target.position.set(q.x + D.x * 5, q.y + D.y * 5, q.z + D.z * 5); if (atv.riding) { const c = Math.cos(atv.h), s = Math.sin(atv.h), y = atv.car.position.y; lamp.position.set(atv.x + c * 1.6, y + .8, atv.z - s * 1.6); lamp.target.position.set(atv.x + c * 8, y + .25 + 6 * Math.tan(atv.car.rotation.z), atv.z - s * 8); near = 1; } lamp.intensity = S.lamp ? 9.5 * S.lampPower * (.06 + .94 * dark) * near : 0;
  let bl = null, bd = 1e9; for (const l of shed.lamps) { const d = l.distanceToSquared(q); if (d < bd) { bd = d; bl = l; } } lantern.position.set(bl.x, bl.y - .02, bl.z + .02); lantern.distance = bl.fire ? 6.5 : 11; lantern.intensity = bd < 900 ? (bl.fire ? 7 : 4.5 + 4 * dark) * (1 + .08 * Math.sin(time * 11) + .06 * Math.sin(time * 17.3)) * ss(30, 14, Math.sqrt(bd)) : 0;
  shared.uDay.value = hemi.intensity; const inv_ = cam.matrixWorld.clone().invert(); vSun.position.copy(sunDir).transformDirection(inv_).multiplyScalar(5); vSun.intensity = sun.intensity * sunVis * .7; const am = under ? .72 : 1; vHemi.intensity = hemi.intensity * am; vHemi.position.set(0, 1, 0).transformDirection(inv_); matTool.envMapIntensity = .5 * am; vLamp.intensity = (S.lamp ? 1.9 * dark * S.lampPower : 0) + .5 * ss(5, 1, Math.sqrt(bd)) + (S.fullbright ? 1 : 0);
  puff.material.uniforms.col.value.setRGB(.62, .57, .50).multiplyScalar(.10 + .75 * Math.max(.1, ss(5, 9, S.tod) * ss(20, 17, S.tod)) + (S.lamp ? .22 * dark : 0));
  sky.position.copy(q); scan(dt);
}
function render() {
  const q = cam.position; if (sun.castShadow && (shadowDirty || lastShadow.distanceToSquared(q) > 4)) { lastShadow.copy(q); cam.getWorldDirection(D); const cx = q.x + D.x * 9, cz = q.z + D.z * 9; sun.target.position.set(cx, q.y, cz); sun.position.set(cx, q.y, cz).addScaledVector(sunDir, 75); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; shadowDirty = false; }
  if (!sun.castShadow) { sun.position.copy(q).addScaledVector(sunDir, 75); sun.target.position.copy(q); }
  renderer.info.reset(); renderer.clear(); renderer.render(scene, cam); forest.shade(false); mill.shade(false); pel.shade(false); atv.shade(false); npc.shade(false); renderer.clearDepth(); renderer.render(vm, vmCam); stats.calls = renderer.info.render.calls; stats.tris = renderer.info.render.triangles;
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
  const area = $('touch'); area.addEventListener('pointerdown', e => { initAudio(); if (e.pointerType === 'mouse') { look.set(e.pointerId, [e.clientX, e.clientY]); if (e.button === 0 && document.pointerLockElement) input.mine = true; return; } if ((upright() ? e.clientX < innerWidth * .5 && e.clientY > innerHeight * .5 : e.clientX < innerWidth * .42) && sid === null) { sid = e.pointerId; sx = e.clientX; sy = e.clientY; stick.style.left = sx + 'px'; stick.style.top = sy + 'px'; stick.classList.add('on'); } else look.set(e.pointerId, [e.clientX, e.clientY]); });
  const pm = e => { if (e.pointerId === sid) { let dx = e.clientX - sx, dy = e.clientY - sy; const l = Math.hypot(dx, dy), m = 52; if (l > m) { dx *= m / l; dy *= m / l; } nub.style.transform = `translate(${dx}px,${dy}px)`; const v = Math.min(1, l / m), k = v < .12 ? 0 : v / (l || 1); input.mx = (e.clientX - sx) * k; input.my = -(e.clientY - sy) * k; return; } const q = look.get(e.pointerId); if (q) { turn(e.clientX - q[0], e.clientY - q[1]); q[0] = e.clientX; q[1] = e.clientY; } };
  const pu = e => { if (e.pointerId === sid) { sid = null; input.mx = input.my = 0; nub.style.transform = ''; stick.classList.remove('on'); stick.style.left = stick.style.top = ''; } look.delete(e.pointerId); if (e.pointerType === 'mouse') input.mine = false; };
  addEventListener('pointermove', pm); addEventListener('pointerup', pu); addEventListener('pointercancel', pu); addEventListener('contextmenu', e => e.preventDefault());
  const hold = (id, on, off) => { const b = $(id), ids = new Set(); b.addEventListener('pointerdown', e => { e.preventDefault(); initAudio(); ids.add(e.pointerId); look.set(e.pointerId, [e.clientX, e.clientY]); b.classList.add('press'); on(); }); const u = e => { if (ids.delete(e.pointerId) && !ids.size) { b.classList.remove('press'); off && off(); } }; addEventListener('pointerup', u); addEventListener('pointercancel', u); };
  hold('mine', () => { input.mine = true; queued = true; }, () => input.mine = false); hold('jump', () => input.jump = true, () => input.jump = false); hold('down', () => input.down = true, () => input.down = false); hold('use', useNow); hold('buy', useTwo); hold('swap', swapTool); hold('lamp', () => { S.lamp = !S.lamp; applySettings(); play('click'); });
  addEventListener('keydown', e => { input.keys[e.code] = true; if (e.code === 'KeyF') { S.lamp = !S.lamp; applySettings(); } if (e.code === 'KeyE') input.mine = true; if (e.code === 'KeyR') useNow(); if (e.code === 'KeyT') useTwo(); if (e.code === 'KeyQ' && inv.saw) swapTool(); }); addEventListener('keyup', e => { input.keys[e.code] = false; if (e.code === 'KeyE') input.mine = false; });
  const stop = () => { input.mx = input.my = 0; input.mine = input.jump = input.down = false; input.keys = {}; }; document.addEventListener('visibilitychange', () => { if (document.hidden) { stop(); save(); suspend(true); } else suspend(false); }); addEventListener('blur', stop);
  window.onAppPause = () => { stop(); save(); paused = true; suspend(true); }; window.onAppResume = () => { paused = false; suspend(false); };
}
function hud() { $('money').textContent = '$' + inv.money; $('logs').textContent = yard.rack.length; const line = mill.own >= ALL && mill.last === PLANK, out = mill.outs[mill.last < ROUGH ? 0 : mill.last < PLANK ? 1 : 2]; $('pal').style.display = mill.own ? '' : 'none'; $('palt').textContent = line ? 'Pallet' : cap(KINDS[mill.last || 1][1]); $('boards').textContent = line ? mill.boards + '/' + PALLET.size : out.list.length + '/' + out.cap; const full = line ? mill.boards >= PALLET.size : !!mill.blocked, o1 = inv.orders[0]; $('ord').style.display = o1 ? '' : 'none'; if (o1) $('order').textContent = Math.min(o1.n, yard.forOrder(o1).length) + '/' + o1.n; $('pal').classList.toggle('full', full); $('felled').textContent = inv.felled; $('axe').textContent = inv.axe; $('swap').style.display = inv.saw ? 'flex' : 'none'; $('swap').textContent = inv.tool === 'saw' ? 'AXE' : 'SAW'; $('mine').textContent = atv && atv.riding ? 'HORN' : inv.saw && inv.tool === 'saw' ? 'CUT' : 'CHOP'; scanT = 0; }
function float(t, k) { const e = document.createElement('div'); e.className = 'float ' + k; e.textContent = t; e.style.marginLeft = rnd(40) + 'px'; $('floats').appendChild(e); setTimeout(() => e.remove(), 1000); }
let sv_ = 0; function saveSoon() { if (!sv_) sv_ = setTimeout(() => { sv_ = 0; save(); }, 4000); }
let noSave = false; function save() { if (!ready || noSave) return false; return store.set('lumber.save', { v: 7, inv, yard: yard.save(), pal: mill.pal ? pack(mill.pal.list) : '', mill: mill.save(), pellets: pel.save(), atv: atv.save(), bags: pel.pal ? pack(pel.pal.list) : '', trees: forest.save(), pos: [P.x, P.y, P.z, P.yaw, P.pitch] }); }

export const api = {
  S, P, inv, logs, stats, native, store, log, save, teleport, applySettings, applyTime, hud, forest: () => forest, mill: () => mill, yard: () => yard, loadLog, toggleMill, swapTool, play, pause: v => paused = v, isPaused: () => paused, renderer: () => renderer,
  version: () => { try { return native ? native.version() : (window.BUILD || 'dev'); } catch { return 'dev'; } },
  addMoney(n) { inv.money = Math.max(0, inv.money + n); hud(); save(); }, clearInv() { inv.money = inv.felled = inv.hits = 0; yard.rack = []; yard.fillRack(); yard.bunk = []; yard.drawBunk(); yard.bpal.list = []; yard.fill(yard.bpal); hud(); save(); }, addLogs(n) { for (let i = 0; i < n; i++) if (!yard.store([LOG_K, anyWood()])) break; shadowDirty = true; hud(); save(); }, fillPallet(n) { if (mill.pal) yard.setN(mill.pal, n); shadowDirty = true; hud(); save(); },
  wolf: () => wolf, wolfCome() { wolf.come(P); }, wolfShow() { wolf.show(P); }, npc: () => npc, npcCome(run) { npc.goTo([{ x: P.x - Math.sin(P.yaw) * 1.6, z: P.z - Math.cos(P.yaw) * 1.6 }], run); }, npcRound(run) { npc.goTo([{ x: 3.6, z: -1.8 }, { x: -1.5, z: -2.2 }, { x: -1.4, z: 3.0 }, { x: .4, z: 8.6 }, { x: 3.4, z: 5.6 }, HOME], run); npc.end = HOME.h; },
  setAtv, callAtv, atvHere() { if (!inv.atv) setAtv(true); if (atv.riding) return; atv.place(P.x + Math.cos(P.yaw) * 1.7, P.z - Math.sin(P.yaw) * 1.7, P.yaw + Math.PI / 2); save(); }, fillWagon(k, n) { if (!inv.atv) setAtv(true); atv.load = Array.from({ length: n }, (_, i) => [k, k === BAG ? 0 : k ? Math.floor(i / 9) % 4 : i % 4]); atv.draw(); hud(); save(); },
  setPlant, togglePlant, plantIn(k) { if (k === DUST_SACK ? pel.tip() : pel.put(k, 0)) saveSoon(); }, fillBark(v) { pel.bark = v; pel.levels(); save(); }, fillBags(n) { if (pel.pal) { pel.pal.list = Array.from({ length: n }, () => [BAG, 0]); yard.fill(pel.pal); } shadowDirty = true; save(); },
  setOwn, fillBarrel(v) { mill.fill(v); save(); }, office: () => office, newOffers() { inv.offers = []; stockOffers(); save(); },
  fillBay() { if (yard.locked) return; while (yard.bunk.length < BUNK_MAX) yard.bunk.push([yard.bunk.length % 3 === 2 ? 1 : 0, anyWood()]); yard.drawBunk(); yard.setN(yard.bpal, 40); shadowDirty = true; hud(); save(); },
  fillOrder() { const o = inv.orders[0]; if (!o || yard.locked) return; for (let n = o.n - yard.forOrder(o).length; n > 0; n--) { const q = [o.k, Math.max(0, o.sp)]; if (onPallet(o.k)) { if (yard.room(yard.bpal, [q])) yard.add(yard.bpal, q); } else if (yard.bunk.length < BUNK_MAX) yard.bunk.push(q); } yard.drawBunk(); shadowDirty = true; hud(); save(); },
  callTruck() { if (yard.truck.busy) return; const g = yard.goods(); if (g.length) callTruck(g); },
  setSaw(v) { inv.saw = v; inv.tool = v ? 'saw' : 'axe'; hud(); save(); }, setAxe(n) { inv.axe = n; hud(); save(); },
  fell(n) { const l = forest.near(P, n); l.forEach((t, i) => setTimeout(() => { forest.fell(t, P); inv.felled++; play('crack'); shadowDirty = true; hud(); }, i * 180)); saveSoon(); },
  regrow() { forest.regrow(); shadowDirty = true; setMarks(); save(); }, resetAll() { noSave = true; store.del('lumber.save'); store.del('lumber.settings'); location.reload(); },
  resetSettings() { Object.assign(S, DEFAULTS); applyTime(true); applySettings(); },
};
init().catch(e => { log('ERROR ' + e.message); $('loadt').textContent = 'Could not start: ' + e.message; console.error(e); });
