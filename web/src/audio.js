// All sounds are synthesised, no audio files needed.
let C = null, out, rev, noise, wind, rain, tune; export const vol = { master: .8, music: .5 };
export function initAudio() {
  if (C) { if (C.state !== 'running') C.resume(); return; }
  const K = window.AudioContext || window.webkitAudioContext; if (!K) return; C = new K(); out = C.createGain(); out.gain.value = vol.master; const cp = C.createDynamicsCompressor(); out.connect(cp).connect(C.destination);
  noise = C.createBuffer(1, C.sampleRate * 2, C.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ir = C.createBuffer(2, C.sampleRate * 1.6, C.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3.2); } const cv = C.createConvolver(); cv.buffer = ir; rev = C.createGain(); rev.gain.value = .1; rev.connect(cv).connect(out);
  const loop = (f, q, g) => { const s = C.createBufferSource(); s.buffer = noise; s.loop = true; const b = C.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; const v = C.createGain(); v.gain.value = g; s.connect(b).connect(v).connect(out); s.start(); return { b, v }; };
  wind = loop(420, .6, .03); rain = loop(2600, .35, 0); tune = C.createGain(); tune.gain.value = vol.music; tune.connect(out);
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
  else if (k === 'thud') { burst(95, .6, 2.6, .55, 'lowpass'); burst(420, .5, .9, .35); burst(3200, .5, .35, .7); }
  else if (k === 'dirt') { burst(300, .7, .8, .10, 'lowpass'); burst(1400, .6, .2, .08); }
  else if (k === 'pick') { ping(330 * r, .25, .08, 'triangle'); ping(495 * r, .2, .12, 'triangle'); }
  else if (k === 'wood') { ping(170 * r, .6, .13, 'triangle'); burst(700, 1.5, .5, .08); }
  else if (k === 'swing') burst(700 * r, 1.2, .14, .16);
  else if (k === 'fire') burst(1800 + 2600 * Math.random(), 1.2, .015 + .05 * Math.random() ** 3, .02 + .05 * Math.random());
  else if (k === 'step') { burst(900 * r, .6, .11, .07); burst(220, .7, .16, .08, 'lowpass'); }
  else if (k === 'thunk') { ping(95 * r, .5, .14, 'triangle'); burst(300, .7, .6, .12, 'lowpass'); }
  else if (k === 'plank') { ping(300 * r, .35, .07, 'triangle'); ping(520 * r, .18, .05, 'triangle'); burst(1500, .8, .35, .05); }
  else if (k === 'cash') { [660, 880, 1320].forEach((f, i) => setTimeout(() => C && ping(f, .3, .22, 'triangle'), i * 80)); }
  else if (k === 'bell') { ping(1320, .4, 1.2); ping(2640, .16, .8); ping(3960, .07, .5); }
  else if (k === 'click') ping(900, .06, .05);
  else if (k === 'till') { burst(420 * r, .6, .9, .13, 'lowpass'); burst(1700, .7, .22, .10); }
  else if (k === 'water') { for (let i = 0; i < 7; i++) setTimeout(() => C && burst(2200 + 1800 * Math.random(), 1.1, .13, .09), i * 45); }
  else if (k === 'splash') { burst(900, .6, .7, .30); burst(2800, .7, .35, .45); }
  else if (k === 'cut') { burst(5200 * r, .8, .30, .11); burst(2600, .7, .25, .16); }
  else if (k === 'smash') { burst(1900 * r, .8, .9, .08); burst(240, .7, 1.2, .2, 'lowpass'); ping(720 * r, .25, .09, 'triangle'); }
  else if (k === 'sow') { for (let i = 0; i < 6; i++) setTimeout(() => C && burst(3000 + 1500 * Math.random(), 2, .10, .03), i * 40); }
  else if (k === 'eat') { for (let i = 0; i < 3; i++) setTimeout(() => C && burst(1300 * r, 1.4, .4, .06), i * 170); }
  else if (k === 'good') { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => C && ping(f, .22, .3, 'triangle'), i * 95)); }
  else if (k === 'no') { ping(220, .22, .12, 'triangle'); setTimeout(() => C && ping(185, .22, .18, 'triangle'), 110); }
  else if (k === 'talk') { for (let i = 0; i < 5; i++) setTimeout(() => C && ping((330 + 150 * Math.random()) * r, .09, .05, 'triangle'), i * 62); }
  else if (k === 'chicken') { for (let i = 0; i < 3; i++) setTimeout(() => C && call(560 * r, 420, .09, .10, 1700), i * 130); }
  else if (k === 'cow') call(128 * r, 104, 1.2, .30, 620); else if (k === 'sheep') call(330 * r, 285, .6, .16, 1500, 9); else if (k === 'dog') { call(430 * r, 240, .10, .24, 1500); setTimeout(() => C && call(430 * r, 230, .10, .22, 1500), 190); }
  else if (k === 'thunder') { burst(70, .5, 2.4, 1.9, 'lowpass'); burst(190, .5, .8, 1.2, 'lowpass'); }
}
// the voice of an animal: a note that slides from f to g
function call(f, g, dur, loud, cut, shake = 0) { const t = C.currentTime, o = C.createOscillator(), b = C.createBiquadFilter(), v = C.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * .8, t); o.frequency.linearRampToValueAtTime(f, t + dur * .2); o.frequency.linearRampToValueAtTime(g, t + dur); b.type = 'lowpass'; b.frequency.value = cut; b.Q.value = 3; v.gain.setValueAtTime(.0001, t); v.gain.linearRampToValueAtTime(loud, t + dur * .15); v.gain.setValueAtTime(loud * .8, t + dur * .7); v.gain.exponentialRampToValueAtTime(.0006, t + dur); if (shake) { const l = C.createOscillator(), a = C.createGain(); l.frequency.value = shake; a.gain.value = f * .05; l.connect(a).connect(o.frequency); l.start(t); l.stop(t + dur); } o.connect(b).connect(v); v.connect(out); v.connect(rev); o.start(t); o.stop(t + dur + .05); }

export function setMusic(v) { vol.music = v; if (tune) tune.gain.value = v; }
export function weatherSound(k, inside) { if (!C) return; rain.v.gain.setTargetAtTime(k === 'rain' ? inside ? .03 : .085 : k === 'storm' ? inside ? .06 : .15 : 0, C.currentTime, .4); }
// Quiet music: four chords, a bass and a melody that is worked out from the season and the day, so each day has its own.
const KEYS = [[262, [0, 5, 3, 4]], [294, [0, 3, 4, 0]], [220, [0, 5, 1, 4]], [247, [0, 2, 3, 4]]], MAJOR = [0, 2, 4, 5, 7, 9, 11], note = (base, d) => base * 2 ** (Math.floor(d / 7) + MAJOR[((d % 7) + 7) % 7] / 12);
let next = 0, beat = 0, degree = 7;
function pluck(f, at, g, dur, type = 'triangle') { const o = C.createOscillator(), v = C.createGain(); o.type = type; o.frequency.value = f; v.gain.setValueAtTime(.0001, at); v.gain.linearRampToValueAtTime(g, at + .012); v.gain.exponentialRampToValueAtTime(.0004, at + dur); o.connect(v).connect(tune); o.start(at); o.stop(at + dur + .02); }
export function music(season, day, night, on) {
  if (!C || C.state !== 'running' || !on) { next = 0; return; } const t = C.currentTime; if (next < t - .5) { next = t + .1; } const step = [.30, .27, .34, .40][season] * (night ? 1.25 : 1);
  while (next < t + .4) { const [base, chords] = KEYS[season], bar = Math.floor(beat / 8) % 16, c = chords[bar % 4], q = beat % 8, h = Math.sin((bar % 8) * 91.7 + q * 47.3 + day * 13.1 + season * 7) * 43758.5, r = h - Math.floor(h); if (bar < 14) { if (q === 0) pluck(note(base / 4, c), next, .20, step * 7, 'sine'); if (q % 2 === 0) pluck(note(base / 2, c + [0, 2, 4, 2][q / 2]), next, .07, step * 3.5); if (!night || q % 2 === 0) if (r < (q % 2 ? .38 : .72) && bar % 4 !== 3 || bar % 4 === 3 && q === 0) { degree = q === 0 ? c + 7 + (r < .5 ? 2 : 4) : Math.max(5, Math.min(14, degree + [-2, -1, 1, 2, 1][Math.floor(r * 61) % 5])); pluck(note(base, degree - (night ? 7 : 0)), next, .085, step * 3.2); } } beat++; next += step; }
}
