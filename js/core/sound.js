// Short, quiet sounds for the learner's own moves: an arrow lands, a bond breaks, a centre inverts. Made in the browser, so
// there is nothing to download. Off in Settings or with the button in the lesson. A wrong arrow makes no sound.
import { getSettings, saveSettings } from './storage.js';

/** first try: only these lessons have sounds and glowing bonds. To give them to every lesson, let this return true. */
const TRY = new Set(['sn2', 'sn1', 'e2', 'e1', 'benzyne']);
export const hasEffects = id => TRY.has(id);
export const soundOn = () => getSettings().sounds !== false;
export function setSound(on) { saveSettings({ ...getSettings(), sounds: on }); if (!on) sleep(); }

const LOUD = 0.16, SCALE = [523.25, 587.33, 659.25, 783.99, 880];   // C D E G A: any two of them sound well together
let ctx = null, out = null, idle = 0;

function awake() {
  if (!soundOn()) return null;
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
  if (!ctx) {
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return null;     // before the first tap a browser allows no sound
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* older Safari */ }   // plays beside other audio, obeys the mute switch
    try { ctx = new C({ latencyHint: 'interactive' }); } catch { return null; }
    out = ctx.createGain(); out.gain.value = LOUD; out.connect(ctx.destination);
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  clearTimeout(idle); idle = setTimeout(sleep, 5000);          // an open audio channel keeps Bluetooth headphones busy
  return ctx;
}
function sleep() { if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {}); }

function tone(c, f, at, dur, vol = 1, type = 'sine', to = f) {
  const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + 0.01 + at;
  o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02);
}
const vary = () => 1 + (Math.random() - 0.5) * 0.012;           // the same sound twice is never quite the same

/** arrow k of a step: each one a note higher, so a finished step is a small rising tune */
export function landed(k = 0) {
  const c = awake(); if (!c) return;
  const f = SCALE[Math.min(k, SCALE.length - 1)] * vary(); tone(c, f, 0, 0.42, 0.8); tone(c, 3.93 * f, 0, 0.14, 0.16); tone(c, 9.2 * f, 0, 0.06, 0.04);   // the timbre of the videos
}
export function broke(at = 0.12) { const c = awake(); if (c) tone(c, 460 * vary(), at, 0.13, 1, 'sine', 150); }
export function flipped() {
  const c = awake(); if (!c) return;
  const n = Math.round(c.sampleRate * 0.4), b = c.createBuffer(1, n, c.sampleRate), x = b.getChannelData(0);
  for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n) ** 2;
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + 0.01;
  s.buffer = b; f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(1800, t + 0.38); g.gain.value = 0.55;
  s.connect(f).connect(g).connect(out); s.start(t);
  [261.63, 392, 659.25].forEach((q, i) => tone(c, q, 0.3 + i * 0.03, 0.9, 0.38));
}
