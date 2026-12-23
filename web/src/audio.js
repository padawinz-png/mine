// All sounds are synthesised, no audio files needed.
let C = null, out, rev, noise, wind, cave; export const vol = { master: .8 };
export function initAudio() {
  if (C) { if (C.state !== 'running') C.resume(); return; }
  const K = window.AudioContext || window.webkitAudioContext; if (!K) return; C = new K(); out = C.createGain(); out.gain.value = vol.master; const cp = C.createDynamicsCompressor(); out.connect(cp).connect(C.destination);
  noise = C.createBuffer(1, C.sampleRate * 2, C.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ir = C.createBuffer(2, C.sampleRate * 1.6, C.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3.2); } const cv = C.createConvolver(); cv.buffer = ir; rev = C.createGain(); rev.gain.value = .1; rev.connect(cv).connect(out);
  const loop = (f, q, g) => { const s = C.createBufferSource(); s.buffer = noise; s.loop = true; const b = C.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; const v = C.createGain(); v.gain.value = g; s.connect(b).connect(v).connect(out); s.start(); return { b, v }; };
  wind = loop(420, .6, .03); cave = loop(90, .9, 0);
}
export function suspend(p) { if (C) p ? C.suspend() : C.resume(); }
export function setVolume(v) { vol.master = v; if (out) out.gain.value = v; }
export function ambience(open, t) { if (!C) return; wind.v.gain.value = .008 + open * (.025 + .015 * Math.sin(t * .35)); wind.b.frequency.value = 420 + 160 * Math.sin(t * .23); cave.v.gain.value = (1 - open) * .10; rev.gain.value = .06 + (1 - open) * .55; }
function burst(f, q, g, dur, type = 'bandpass') { const t = C.currentTime, s = C.createBufferSource(); s.buffer = noise; s.playbackRate.value = .8 + Math.random() * .4; const b = C.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const v = C.createGain(); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(b).connect(v); v.connect(out); v.connect(rev); s.start(t, Math.random()); s.stop(t + dur); }
function ping(f, g, dur, type = 'sine') { const t = C.currentTime, o = C.createOscillator(), v = C.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .97, t + dur); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0006, t + dur); o.connect(v); v.connect(out); v.connect(rev); o.start(t); o.stop(t + dur); }
export function play(k) {
  if (!C || C.state !== 'running') return; const r = .94 + Math.random() * .12;
  if (k === 'rock' || k === 'coal' || k === 'gold' || k === 'gem') { burst(1500 * r, .7, .9, .10); burst(320 * r, .8, 1.1, .20, 'lowpass'); ping((k === 'coal' ? 1500 : 2350) * r, .10, .26); ping(3710 * r, .05, .18); setTimeout(() => C && burst(2600, .9, .12, .28), 70); if (k === 'gold') { ping(1320, .12, .5); ping(1980, .08, .6); } if (k === 'gem') { ping(1760, .1, .7); ping(2640, .08, .9); } }
  else if (k === 'wood') { ping(170 * r, .6, .13, 'triangle'); burst(700, 1.5, .5, .08); }
  else if (k === 'stone') { ping(2900 * r, .25, .35); ping(4300 * r, .12, .25); burst(2200, .8, .5, .06); }
  else if (k === 'swing') burst(700 * r, 1.2, .14, .16);
  else if (k === 'step') { burst(900 * r, .6, .11, .07); burst(220, .7, .16, .08, 'lowpass'); }
  else if (k === 'boom') { burst(140, .5, 2.2, 1.1, 'lowpass'); burst(900, .5, .8, .5); }
  else if (k === 'click') ping(900, .06, .05);
}
