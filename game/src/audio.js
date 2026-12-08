// audio.js — WebAudio-synthesized match sounds: whistle, kicks, post clang, crowd cheer (no audio files).
let ctx = null;
function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, type, gain, slideTo) {
  const c = ac(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, c.currentTime);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
  g.gain.setValueAtTime(gain, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
  o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + dur);
}
function noise(dur, gain, filterFreq) {
  const c = ac(); if (!c) return;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = filterFreq; f.Q.value = 0.7;
  const g = c.createGain();
  g.gain.setValueAtTime(gain, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
  src.connect(f).connect(g).connect(c.destination); src.start();
}
export const sfx = {
  whistle(long) {
    const c = ac(); if (!c) return;
    const dur = long ? 0.9 : 0.35;
    for (let i = 0; i < (long ? 3 : 1); i++) {
      setTimeout(() => { tone(2350, dur / (long ? 3 : 1), 'square', 0.05); noise(dur / (long ? 3 : 1), 0.05, 2400); }, i * (dur / 3) * 1000);
    }
  },
  kick(power) { tone(140 - power * 40, 0.09, 'sine', 0.16 + power * 0.12, 60); noise(0.05, 0.06, 500); },
  pass() { tone(180, 0.06, 'sine', 0.09, 90); },
  post() { tone(1150, 0.28, 'triangle', 0.14, 900); tone(1720, 0.18, 'sine', 0.07); },
  tackle() { noise(0.08, 0.09, 300); tone(90, 0.08, 'sine', 0.08, 50); },
  save() { noise(0.1, 0.1, 700); tone(220, 0.1, 'triangle', 0.08, 140); },
  cheer() { noise(1.6, 0.16, 1000); setTimeout(() => noise(1.2, 0.12, 1400), 250); tone(523, 0.3, 'triangle', 0.05); setTimeout(() => tone(659, 0.3, 'triangle', 0.05), 150); setTimeout(() => tone(784, 0.45, 'triangle', 0.06), 300); },
  groan() { noise(0.9, 0.08, 600); tone(196, 0.5, 'sawtooth', 0.03, 147); },
};
