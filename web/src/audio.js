// All sounds are synthesised, no audio files needed.
let C = null, out, rev, noise, wind, mill, chain, plant, quad; export const vol = { master: .8 };
export function initAudio() {
  if (C) { if (C.state !== 'running') C.resume(); return; }
  const K = window.AudioContext || window.webkitAudioContext; if (!K) return; C = new K(); out = C.createGain(); out.gain.value = vol.master; const cp = C.createDynamicsCompressor(); out.connect(cp).connect(C.destination);
  noise = C.createBuffer(1, C.sampleRate * 2, C.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ir = C.createBuffer(2, C.sampleRate * 1.6, C.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3.2); } const cv = C.createConvolver(); cv.buffer = ir; rev = C.createGain(); rev.gain.value = .1; rev.connect(cv).connect(out);
  const loop = (f, q, g) => { const s = C.createBufferSource(); s.buffer = noise; s.loop = true; const b = C.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; const v = C.createGain(); v.gain.value = g; s.connect(b).connect(v).connect(out); s.start(); return { b, v }; };
  wind = loop(420, .6, .03);
  const tone = (type, f, cut) => { const o = C.createOscillator(), b = C.createBiquadFilter(), v = C.createGain(); o.type = type; o.frequency.value = f; b.type = 'lowpass'; b.frequency.value = cut; v.gain.value = 0; o.connect(b).connect(v).connect(out); o.start(); return { o, v }; };
  chain = { a: tone('sawtooth', 60, 900), b: tone('square', 31, 500), n: loop(2300, .9, 0) };
  plant = { hum: tone('triangle', 98, 420), grind: loop(520, .8, 0), air: loop(1100, .5, 0) };
  quad = { a: tone('sawtooth', 40, 520), b: tone('square', 20, 260), n: loop(900, .7, 0) };
  mill = { hiss: loop(180, .7, 0), rattle: loop(1500, .8, 0), whine: tone('sawtooth', 210, 1500), hum: tone('triangle', 52, 300), cut: loop(2600, 1.1, 0) };
}
export function suspend(p) { if (C) p ? C.suspend() : C.resume(); }
export function setVolume(v) { vol.master = v; if (out) out.gain.value = v; }
let nextBird = 3; export function ambience(t, day) { if (!C || C.state !== 'running') return; wind.v.gain.value = .022 + .014 * Math.sin(t * .35); wind.b.frequency.value = 420 + 160 * Math.sin(t * .23); if (t > nextBird || nextBird > t + 20) { nextBird = t + 2.5 + Math.random() * 7; if (day > .3) { const f = 2300 + Math.random() * 1700, n = 2 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) setTimeout(() => C && chirp(f * (1 + .12 * Math.random())), i * 130); } } }
// the sawmill's running sound: pow is engine speed, cut is how hard a blade is working, near values are loudness by distance
export function sawSound(on, rev, cut) { if (!C || C.state !== 'running') return; const t = C.currentTime, s = (p, v) => p.setTargetAtTime(v, t, .04), w = 1 + .05 * Math.sin(t * 31); s(chain.a.v.gain, on * (.05 + .11 * rev)); s(chain.b.v.gain, on * (.05 + .06 * rev)); s(chain.a.o.frequency, (48 + 150 * rev - 34 * cut) * w); s(chain.b.o.frequency, (24 + 75 * rev - 17 * cut) * w); s(chain.n.v.gain, on * (.01 + .05 * rev + .22 * cut)); }
// the engine of the ATV; rev goes from 0 to 1
export function atvSound(rev, thr) { if (!C || C.state !== 'running') return; const t = C.currentTime, s = (p, v) => p.setTargetAtTime(v, t, .06), on = Math.min(1, rev * 6), w = 1 + .06 * Math.sin(t * 23) * (1 - rev); s(quad.a.v.gain, on * (.05 + .07 * thr)); s(quad.b.v.gain, on * (.09 + .04 * thr)); s(quad.a.o.frequency, (22 + 105 * rev) * w); s(quad.b.o.frequency, (11 + 52 * rev) * w); s(quad.n.v.gain, on * (.008 + .035 * rev)); }
let beat = 0; export function machines(pow, cut, near, engine, turn) {
  if (!C || C.state !== 'running') return; const t = C.currentTime, set = (p, v) => p.setTargetAtTime(v, t, .06), g = near * near;
  set(mill.hum.v.gain, .16 * pow * engine); set(mill.hum.o.frequency, 26 + 26 * pow); set(mill.rattle.v.gain, .035 * pow * g); set(mill.whine.v.gain, (.016 * pow + .05 * cut) * g); set(mill.whine.o.frequency, 60 + 240 * pow - 45 * cut); set(mill.cut.v.gain, .34 * cut * g); set(mill.hiss.v.gain, .05 * pow * engine);
  const b = Math.floor(turn / Math.PI); if (b !== beat) { beat = b; if (pow > .1) burst(170, .9, .5 * engine * engine, .12, 'lowpass'), burst(1900, .5, .10 * engine * engine, .10); }
}
// the pellet line: electric motors, and the grinding of the machine that works hardest
export function plantSound(pow, load, near) { if (!C || C.state !== 'running') return; const t = C.currentTime, g = near * near, set = (p, v) => p.setTargetAtTime(v, t, .08); set(plant.hum.v.gain, .07 * pow * g); set(plant.hum.o.frequency, 40 + 58 * pow); set(plant.air.v.gain, .035 * pow * g); set(plant.grind.v.gain, .26 * load * pow * g); }
function chirp(f) { const t = C.currentTime, o = C.createOscillator(), v = C.createGain(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.25, t + .04); o.frequency.exponentialRampToValueAtTime(f * .9, t + .10); v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(.022, t + .02); v.gain.exponentialRampToValueAtTime(.0002, t + .11); o.connect(v); v.connect(out); v.connect(rev); o.start(t); o.stop(t + .12); }
function burst(f, q, g, dur, type = 'bandpass') { const t = C.currentTime, s = C.createBufferSource(); s.buffer = noise; s.playbackRate.value = .8 + Math.random() * .4; const b = C.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const v = C.createGain(); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(b).connect(v); v.connect(out); v.connect(rev); s.start(t, Math.random()); s.stop(t + dur); }
function ping(f, g, dur, type = 'sine') { const t = C.currentTime, o = C.createOscillator(), v = C.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .97, t + dur); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0006, t + dur); o.connect(v); v.connect(out); v.connect(rev); o.start(t); o.stop(t + dur); }
export function play(k) {
  if (!C || C.state !== 'running') return; const r = .94 + Math.random() * .12;
  if (k === 'chop') { ping(185 * r, .75, .11, 'triangle'); ping(410 * r, .28, .07, 'triangle'); burst(1100 * r, .8, .8, .07); burst(260, .7, .9, .13, 'lowpass'); setTimeout(() => C && burst(3000, .9, .07, .16), 60); }
  else if (k === 'split') { burst(1500, .7, .9, .12); ping(240 * r, .6, .16, 'triangle'); ping(330 * r, .35, .2, 'triangle'); }
  else if (k === 'crack') { for (let i = 0; i < 6; i++) setTimeout(() => C && burst(900 + Math.random() * 1600, 1.2, .5, .05), i * 55 + Math.random() * 40); }
  else if (k === 'creak') { const t = C.currentTime, o = C.createOscillator(), b = C.createBiquadFilter(), v = C.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(62, t); o.frequency.linearRampToValueAtTime(38, t + 1.3); b.type = 'bandpass'; b.frequency.value = 620; b.Q.value = 5; v.gain.setValueAtTime(.0001, t); v.gain.linearRampToValueAtTime(.35, t + .3); v.gain.exponentialRampToValueAtTime(.001, t + 1.4); o.connect(b).connect(v); v.connect(out); v.connect(rev); o.start(t); o.stop(t + 1.4); }
  else if (k === 'thud') { burst(95, .6, 2.6, .55, 'lowpass'); burst(420, .5, .9, .35); burst(3200, .5, .35, .7); }
  else if (k === 'leaf') { burst(3800, .5, .35, .22); burst(5200, .7, .2, .3); }
  else if (k === 'dirt') { burst(300, .7, .8, .10, 'lowpass'); burst(1400, .6, .2, .08); }
  else if (k === 'pick') { ping(330 * r, .25, .08, 'triangle'); ping(495 * r, .2, .12, 'triangle'); }
  else if (k === 'sharpen') { for (let i = 0; i < 3; i++) setTimeout(() => C && (burst(5200, 3, .5, .28), ping(3400, .05, .35)), i * 300); }
  else if (k === 'wood') { ping(170 * r, .6, .13, 'triangle'); burst(700, 1.5, .5, .08); }
  else if (k === 'horn') { ping(392, .30, .5, 'square'); ping(494, .24, .5, 'square'); }
  else if (k === 'swing') burst(700 * r, 1.2, .14, .16);
  else if (k === 'fire') burst(1800 + 2600 * Math.random(), 1.2, .015 + .05 * Math.random() ** 3, .02 + .05 * Math.random());
  else if (k === 'step') { burst(900 * r, .6, .11, .07); burst(220, .7, .16, .08, 'lowpass'); }
  else if (k === 'thunk') { ping(95 * r, .5, .14, 'triangle'); burst(300, .7, .6, .12, 'lowpass'); }
  else if (k === 'plank') { ping(300 * r, .35, .07, 'triangle'); ping(520 * r, .18, .05, 'triangle'); burst(1500, .8, .35, .05); }
  else if (k === 'cash') { [660, 880, 1320].forEach((f, i) => setTimeout(() => C && ping(f, .3, .22, 'triangle'), i * 80)); }
  else if (k === 'alarm') { [0, 1, 2].forEach(i => setTimeout(() => C && ping(740, .3, .22, 'square'), i * 330)); }
  else if (k === 'truck') { const t = C.currentTime, o = C.createOscillator(), b = C.createBiquadFilter(), v = C.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(34, t); o.frequency.linearRampToValueAtTime(74, t + 2.5); o.frequency.linearRampToValueAtTime(60, t + 7); b.type = 'lowpass'; b.frequency.value = 340; v.gain.setValueAtTime(.0001, t); v.gain.linearRampToValueAtTime(.4, t + .5); v.gain.linearRampToValueAtTime(.25, t + 3); v.gain.exponentialRampToValueAtTime(.001, t + 7.5); o.connect(b).connect(v); v.connect(out); o.start(t); o.stop(t + 7.6); }
  else if (k === 'hydro') { const t = C.currentTime, o = C.createOscillator(), b = C.createBiquadFilter(), v = C.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(96, t); o.frequency.linearRampToValueAtTime(128 * r, t + .35); o.frequency.linearRampToValueAtTime(104, t + 1.2); b.type = 'bandpass'; b.frequency.value = 780; b.Q.value = 2; v.gain.setValueAtTime(.0001, t); v.gain.linearRampToValueAtTime(.16, t + .15); v.gain.exponentialRampToValueAtTime(.001, t + 1.3); o.connect(b).connect(v); v.connect(out); o.start(t); o.stop(t + 1.35); burst(2400, .6, .10, 1.0); }
  else if (k === 'bell') { ping(1320, .4, 1.2); ping(2640, .16, .8); ping(3960, .07, .5); }
  else if (k === 'steam') { burst(3200, .4, .5, 1.1); burst(900, .5, .3, .8); }
  else if (k === 'click') ping(900, .06, .05);
}
// the wolf: g is the loudness, side goes from -1 (left) to 1 (right)
function voice(g, side, dur, cut, far) { const t = C.currentTime, v = C.createGain(), b = C.createBiquadFilter(), p = C.createStereoPanner ? C.createStereoPanner() : C.createGain(); b.type = 'lowpass'; b.frequency.value = cut; if (p.pan) p.pan.value = side * .8; v.gain.setValueAtTime(.0001, t); v.gain.linearRampToValueAtTime(g, t + dur * .2); v.gain.setValueAtTime(g, t + dur * .65); v.gain.exponentialRampToValueAtTime(.0004, t + dur); b.connect(v).connect(p); p.connect(out); if (far) { const e = C.createGain(); e.gain.value = 3; p.connect(e).connect(rev); } return b; }
export function howl(g, side) { if (!C || C.state !== 'running') return; const t = C.currentTime, to = voice(.10 * g, side, 4.2, 1100, true); for (const [k, a] of [[1, 1], [2.01, .35], [3.02, .12]]) { const o = C.createOscillator(), v = C.createGain(); v.gain.value = a; o.frequency.setValueAtTime(230 * k, t); o.frequency.exponentialRampToValueAtTime(455 * k, t + .9); o.frequency.linearRampToValueAtTime(430 * k, t + 2.4); o.frequency.exponentialRampToValueAtTime(250 * k, t + 4.2); o.connect(v).connect(to); o.start(t); o.stop(t + 4.3); } }
export function growl(g, side) { if (!C || C.state !== 'running') return; const t = C.currentTime, to = voice(.34 * g, side, 1.9, 420, false), o = C.createOscillator(), trem = C.createOscillator(), tv = C.createGain(), am = C.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(52, t); o.frequency.linearRampToValueAtTime(66, t + .8); o.frequency.linearRampToValueAtTime(44, t + 1.9); trem.frequency.value = 27; tv.gain.value = .5; am.gain.value = .5; trem.connect(tv).connect(am.gain); const n = C.createBufferSource(); n.buffer = noise; const nv = C.createGain(); nv.gain.value = .35; n.connect(nv).connect(am); o.connect(am).connect(to); for (const q of [o, trem, n]) { q.start(t); q.stop(t + 2); } }
