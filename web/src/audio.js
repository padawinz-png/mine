// All sounds are synthesised, no audio files needed.
let C = null, out, rev, noise, wind; export const vol = { master: .8 };
export function initAudio() {
  if (C) { if (C.state !== 'running') C.resume(); return; }
  const K = window.AudioContext || window.webkitAudioContext; if (!K) return; C = new K(); out = C.createGain(); out.gain.value = vol.master; const cp = C.createDynamicsCompressor(); out.connect(cp).connect(C.destination);
  noise = C.createBuffer(1, C.sampleRate * 2, C.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ir = C.createBuffer(2, C.sampleRate * 1.6, C.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3.2); } const cv = C.createConvolver(); cv.buffer = ir; rev = C.createGain(); rev.gain.value = .1; rev.connect(cv).connect(out);
  const loop = (f, q, g) => { const s = C.createBufferSource(); s.buffer = noise; s.loop = true; const b = C.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; const v = C.createGain(); v.gain.value = g; s.connect(b).connect(v).connect(out); s.start(); return { b, v }; };
  wind = loop(420, .6, .03);
}
export function suspend(p) { if (C) p ? C.suspend() : C.resume(); }
export function setVolume(v) { vol.master = v; if (out) out.gain.value = v; }
let nextBird = 3; export function ambience(t, day) { if (!C || C.state !== 'running') return; wind.v.gain.value = .022 + .014 * Math.sin(t * .35); wind.b.frequency.value = 420 + 160 * Math.sin(t * .23); if (t > nextBird || nextBird > t + 20) { nextBird = t + 2.5 + Math.random() * 7; if (day > .3) { const f = 2300 + Math.random() * 1700, n = 2 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) setTimeout(() => C && chirp(f * (1 + .12 * Math.random())), i * 130); } } }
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
  else if (k === 'swing') burst(700 * r, 1.2, .14, .16);
  else if (k === 'step') { burst(900 * r, .6, .11, .07); burst(220, .7, .16, .08, 'lowpass'); }
  else if (k === 'click') ping(900, .06, .05);
}
