// All sound is made in code with WebAudio: no audio files.
let ac = null, master, musicGain, sfxGain;
export const S = { music: true, sfx: true };
try { Object.assign(S, JSON.parse(localStorage.getItem('htb-sound') || '{}')); } catch (e) { /* private mode */ }
const saveS = () => { try { localStorage.setItem('htb-sound', JSON.stringify(S)); } catch (e) {} };

export function unlockAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  master = ac.createGain(); master.gain.value = 0.8; master.connect(ac.destination);
  musicGain = ac.createGain(); musicGain.gain.value = S.music ? 0.22 : 0; musicGain.connect(master);
  sfxGain = ac.createGain(); sfxGain.gain.value = S.sfx ? 0.5 : 0; sfxGain.connect(master);
  startMusic();
}
export function setMusic(on) { S.music = on; saveS(); if (musicGain) musicGain.gain.setTargetAtTime(on ? 0.22 : 0, ac.currentTime, 0.3); }
export function setSfx(on) { S.sfx = on; saveS(); if (sfxGain) sfxGain.gain.value = on ? 0.5 : 0; }

function env(g, t, a, d, peak) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function tone(freq, t, dur, type = 'triangle', peak = 0.3, dest = sfxGain, slide = 0) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
  env(g, t, 0.008, dur, peak); o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
}
let noiseBuf = null;
function noise(t, dur, peak = 0.3, fq = 1200, q = 1, type = 'bandpass') {
  if (!noiseBuf) { noiseBuf = ac.createBuffer(1, ac.sampleRate * 1, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = ac.createBufferSource(); s.buffer = noiseBuf; const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = fq; f.Q.value = q;
  const g = ac.createGain(); env(g, t, 0.005, dur, peak); s.connect(f); f.connect(g); g.connect(sfxGain); s.start(t); s.stop(t + dur + 0.05);
}
const last = {};
export function sfx(name) {
  if (!ac || !S.sfx) return;
  const now = ac.currentTime; if (last[name] && now - last[name] < 0.06) return; last[name] = now;
  const t = now + 0.01;
  switch (name) {
    case 'click': tone(660, t, 0.06, 'square', 0.08); break;
    case 'build': noise(t, 0.12, 0.35, 300, 2); tone(140, t, 0.15, 'sine', 0.3, sfxGain, 0.6); noise(t + 0.13, 0.1, 0.25, 260, 2); break;
    case 'deny': tone(200, t, 0.15, 'sawtooth', 0.12, sfxGain, 0.7); break;
    case 'swing': noise(t, 0.09, 0.12, 2500, 0.8, 'highpass'); break;
    case 'hit': noise(t, 0.07, 0.25, 900, 3); tone(180, t, 0.08, 'square', 0.06); break;
    case 'smash': noise(t, 0.18, 0.35, 220, 1.5); break;
    case 'arrow': noise(t, 0.12, 0.08, 4000, 4); break;
    case 'death': tone(300, t, 0.35, 'triangle', 0.12, sfxGain, 0.4); break;
    case 'coins': [1320, 1660, 1980].forEach((f, i) => tone(f, t + i * 0.05, 0.12, 'triangle', 0.12)); break;
    case 'deliver': tone(880, t, 0.05, 'sine', 0.05); break;
    case 'bell': [0, 1.1, 2.2].forEach(d => { tone(392, t + d, 2.0, 'sine', 0.07); tone(784 * 1.19, t + d, 1.2, 'sine', 0.025); tone(196, t + d, 2.4, 'sine', 0.04); }); break;
    case 'cheer': for (let i = 0; i < 6; i++) noise(t + i * 0.07, 0.5, 0.09, 700 + i * 180, 1.2); tone(523, t, 0.3, 'triangle', 0.06); tone(659, t + 0.15, 0.4, 'triangle', 0.06); break;
    case 'horn': [0, 0.5].forEach(d => { tone(147, t + d, 0.45, 'sawtooth', 0.12); tone(220, t + d, 0.45, 'sawtooth', 0.08); }); tone(110, t + 1.0, 1.1, 'sawtooth', 0.14); break;
    case 'victory': [392, 494, 587, 784].forEach((f, i) => tone(f, t + i * 0.13, 0.4, 'triangle', 0.16)); break;
    case 'lose': [392, 349, 311, 262].forEach((f, i) => tone(f, t + i * 0.25, 0.5, 'triangle', 0.16)); break;
    case 'month': tone(523, t, 0.25, 'sine', 0.06); tone(784, t + 0.08, 0.3, 'sine', 0.04); break;
    case 'recruit': tone(330, t, 0.1, 'square', 0.08); tone(440, t + 0.1, 0.18, 'square', 0.08); break;
    case 'splash': noise(t, 0.3, 0.2, 700, 0.7, 'lowpass'); break;
  }
}

// ---------------------------------------------------------------- music: a gentle modal folk tune on a harp + drone
const DORIAN = [0, 2, 3, 5, 7, 9, 10];
let musicT = 0, bar = 0, mood = 'calm';
export function setMood(m) { mood = m; }
function pluck(f, t, dur, peak) {
  const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter();
  o.type = 'triangle'; o2.type = 'sine'; o.frequency.value = f; o2.frequency.value = f * 2.003;
  lp.type = 'lowpass'; lp.frequency.setValueAtTime(f * 6, t); lp.frequency.exponentialRampToValueAtTime(f * 1.5, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(musicGain); o.start(t); o2.start(t); o.stop(t + dur); o2.stop(t + dur);
}
function startMusic() {
  musicT = ac.currentTime + 0.3;
  const loop = () => {
    if (!ac) return;
    while (musicT < ac.currentTime + 1.5) scheduleBar();
    setTimeout(loop, 400);
  };
  loop();
}
const PHRASES = [[0, 2, 4, 2, 3, 1, 0, -1], [4, 4, 5, 4, 2, 3, 2, 0], [0, 2, 4, 6, 5, 4, 2, 1], [2, 1, 0, -1, 0, 2, 1, 0]];
function scheduleBar() {
  const root = mood === 'battle' ? 50 : 50; // D
  const beat = mood === 'battle' ? 0.24 : 0.36;
  const ph = PHRASES[(bar + (mood === 'battle' ? 2 : 0)) % PHRASES.length];
  const midi = (deg, oct = 0) => { const n = ((deg % 7) + 7) % 7, o = Math.floor(deg / 7); return root + 12 + DORIAN[n] + 12 * (o + oct); };
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  // drone + bass
  pluck(hz(root - 12), musicT, beat * 8, 0.12);
  pluck(hz(root - 5), musicT + beat * 4, beat * 4, 0.07);
  ph.forEach((d, i) => {
    if (mood !== 'battle' && i % 2 === 1 && Math.random() < 0.25) return;
    pluck(hz(midi(d)), musicT + i * beat, beat * 2.5, 0.09);
    if (mood === 'battle' && i % 2 === 0) { const t = musicT + i * beat; const g = ac.createGain(); const o = ac.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.15); env(g, t, 0.003, 0.18, 0.25); o.connect(g); g.connect(musicGain); o.start(t); o.stop(t + 0.25); }
  });
  musicT += beat * 8; bar++;
}

// Go quiet when the game isn't on screen (another tab, another app, phone locked); pick up again on return.
function bgMute() {
  if (!ac) return;
  if (document.hidden) { if (ac.state === 'running') ac.suspend(); }
  else if (ac.state === 'suspended') ac.resume();
}
document.addEventListener('visibilitychange', bgMute);
window.addEventListener('pagehide', () => { if (ac && ac.state === 'running') ac.suspend(); });
window.addEventListener('pageshow', bgMute);
